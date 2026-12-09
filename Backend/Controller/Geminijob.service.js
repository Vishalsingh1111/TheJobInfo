import { GoogleGenAI } from "@google/genai";
import { JOB_CONTENT_SCHEMA, SYSTEM_INSTRUCTION, buildAiUserPrompt } from "../aiPrompt.js";

const MODEL = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";

// ── Fixed options (⚠️ edit to match your admin form / frontend filters) ──────
// jobType is the dropdown from your admin form. "experience" is NOT a dropdown: it is years ("0-2 years").
export const JOB_TYPES = ["Freshers/ Experienced", "Freshers", "Experienced", "Internship", "Part-Time"];
export const CATEGORIES = ["Software Engineering", "IT", "Analyst"];

const MAX_TRANSIENT_ATTEMPTS = 2;
const MAX_OUTPUT_REPAIRS = 1;
const GROQ_MODEL = () => process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const AI_FAILURE_PAUSE_MS = 60 * 60 * 1000;

// Clients are created on first use so dotenv has already loaded the environment.
const clients = new Map();
let testClient = null;
let testClientFactory = null;
function getClient(apiKey) {
    if (testClientFactory) return testClientFactory(apiKey);
    if (testClient) return testClient;
    if (!clients.has(apiKey)) clients.set(apiKey, new GoogleGenAI({ apiKey }));
    return clients.get(apiKey);
}
export function _setClientForTests(fake) { testClient = fake; }
export function _setGeminiClientFactoryForTests(factory) { testClientFactory = factory; }
let groqClient = null;
async function getGroqClient() {
    if (groqClient) return groqClient;
    if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is missing in .env");
    const { default: OpenAI } = await import("openai");
    groqClient = new OpenAI({ apiKey: process.env.GROQ_API_KEY, baseURL: "https://api.groq.com/openai/v1" });
    return groqClient;
}
export function _setGroqClientForTests(fake) { groqClient = fake; }
export const _setGrokClientForTests = _setGroqClientForTests;
export function _resetForTests() {
    geminiBlockedUntil.clear();
    groqBlockedUntil = 0;
    clients.clear();
}

// A quota cooldown belongs to a key, not to the whole Gemini provider.
const geminiBlockedUntil = new Map();
let groqBlockedUntil = 0;
function getGeminiApiKeys() {
    return [...new Set([
        ...(process.env.GEMINI_API_KEYS || "").split(","),
        process.env.GEMINI_API_KEY || "",
        process.env.GEMINI_BACKUP_API_KEY || "",
    ].map((key) => key.trim()).filter(Boolean))];
}
function parseRetryMs(msg) {
    const m = String(msg).match(/(?:retry|try again) (?:in|after)\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?/i);
    if (!m || (!m[1] && !m[2] && !m[3])) return null;
    return ((+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 1000;
}
const isRateLimit = (err) =>
    err?.status === 429 || err?.code === 429 || /\b429\b|rate limit|quota|RESOURCE_EXHAUSTED/i.test(String(err?.message));
const isInvalidModelOutput = (err) =>
    err instanceof SyntaxError ||
    /The AI (?:returned|response)|AI response is missing|Failed to generate JSON/i.test(String(err?.message));
function shouldRetry(err, attempt) {
    if (isRateLimit(err)) return false;
    const status = err?.status ?? err?.code;
    return attempt < MAX_TRANSIENT_ATTEMPTS &&
        (isInvalidModelOutput(err) || !status || Number(status) >= 500);
}
const blockFor = (err) =>
    Date.now() + Math.min(Math.max(parseRetryMs(err?.message) ?? (/per day|daily/i.test(String(err?.message)) ? 3600e3 : 60e3), 30e3), 24 * 3600e3);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ── Build the facts we send (only job data, no secrets) ──────────────────────
function buildPrompt(facts, validationError = "") {
    return buildAiUserPrompt(facts, validationError);
}

// ── Response cleaning helpers ────────────────────────────────────────────────
function extractJson(text) {
    if (!text) throw new Error("The AI returned an empty response");
    const t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    const start = t.indexOf("{");
    if (start === -1) throw new Error("The AI response has no JSON object");
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < t.length; index += 1) {
        const character = t[index];
        if (inString) {
            if (escaped) escaped = false;
            else if (character === "\\") escaped = true;
            else if (character === "\"") inString = false;
            continue;
        }
        if (character === "\"") inString = true;
        else if (character === "{") depth += 1;
        else if (character === "}") {
            depth -= 1;
            if (depth === 0) return JSON.parse(t.slice(start, index + 1));
        }
    }
    throw new Error("The AI response has an incomplete JSON object");
}

const stripTags = (s) => String(s).replace(/<[^>]*>/g, " ").replace(/[*_`#]{1,3}(?=\S)/g, "");
const cleanLine = (s) => stripTags(s).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim();

// Sentences that say "this is missing / check the official page" are removed, whatever the model wrote.
const MISSING_INFO = new RegExp(
    [
        String.raw`\bnot\s+(?:been\s+)?(?:explicitly\s+|clearly\s+|specifically\s+|publicly\s+|yet\s+|always\s+)*(?:mentioned|provided|available|stated|specified|disclosed|confirmed|listed|included|shared|given|indicated|detailed|defined|known)\b`,
        String.raw`\b(?:does|do|did)\s+not\s+(?:specify|mention|state|list|provide|include|disclose|say)\b`,
        String.raw`\bno\s+(?:specific\s+|further\s+|additional\s+)?(?:details|information)\s+(?:is|are|was|were)\s+(?:available|provided|given)\b`,
        String.raw`\b(?:unavailable|not applicable)\b`,
        String.raw`\b(?:check|verify|confirm|refer\s+to)\b[^.!?]{0,80}\b(?:official|job\s+(?:page|listing|posting|description)|company\s+(?:website|page))\b`,
    ].join("|"),
    "i"
);
const scrubSentences = (text) =>
    String(text).split(/(?<=[.!?])\s+/).filter((s) => s.trim() && !MISSING_INFO.test(s)).join(" ").trim();

function toParagraphs(v) {
    if (v == null) return "";
    const arr = Array.isArray(v) ? v : String(v).split(/\n{2,}/);
    return arr
        .map((p) => scrubSentences(stripTags(p).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim()))
        .filter(Boolean)
        .join("\n\n");
}

// list fields -> items separated by a blank line
function toList(v) {
    if (v == null) return "";
    const arr = Array.isArray(v) ? v : String(v).split(/\n+/);
    return arr
        .map((x) => scrubSentences(cleanLine(String(x).replace(/^\s*(?:[-•*]|\d+[.)])\s*/, ""))))
        .filter(Boolean)
        .join("\n\n");
}

function toArray(v) {
    const values = Array.isArray(v) ? v : [];
    return values.map((value) => cleanLine(value)).filter(Boolean);
}

function toFaqs(v) {
    if (!Array.isArray(v)) return [];
    return v.map((item) => ({
        question: cleanLine(item?.question || ""),
        answer: cleanLine(item?.answer || ""),
    })).filter((item) => item.question && item.answer &&
        !MISSING_INFO.test(item.question) && !MISSING_INFO.test(item.answer));
}

function toPrepGuide(v) {
    const guide = v && typeof v === "object" ? v : {};
    return {
        overview: toParagraphs(guide.overview),
        topicsToRevise: toArray(guide.topicsToRevise),
        commonQuestions: toArray(guide.commonQuestions),
        expectedRounds: toArray(guide.expectedRounds),
        projectIdeas: toArray(guide.projectIdeas),
        commonMistakes: toArray(guide.commonMistakes),
        plan30Days: toArray(guide.plan30Days),
    };
}

function toEligibility(value) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
        return Object.entries(value)
            .map(([label, detail]) => `${label}: ${cleanLine(detail || "")}`)
            .filter((entry) => entry.split(":").slice(1).join(":").trim())
            .join("\n\n");
    }
    return toList(value);
}

function wordCount(value) {
    return String(value || "").trim().split(/\s+/).filter(Boolean).length;
}

function normalizeForSimilarity(value) {
    return String(value || "").toLowerCase().replace(/[\W_]+/g, " ").trim();
}

function summaryCopiesSource(summary, source) {
    const sourcePrefix = normalizeForSimilarity(String(source || "").slice(0, 200));
    if (sourcePrefix.length < 80) return false;
    return normalizeForSimilarity(summary).includes(sourcePrefix);
}

function pickOption(value, options, fallback) {
    const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, "");
    const hit = options.find((o) => norm(o) === norm(value ?? ""));
    return hit || fallback;
}

function cleanWebsite(v) {
    if (!v) return "";
    const host = String(v).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#\s]/)[0];
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : "";
}

// Title = the job role only ("Software Architect – Android IVI"), never "Company Recruitment 2026 | Role | Candidates".
export function cleanTitle(raw, company = "", original = "") {
    let s = cleanLine(raw || "");
    if (s.includes("|")) {
        const parts = s.split("|").map((p) => p.trim()).filter(Boolean);
        s = parts.find((p) => !/recruitment|hiring|candidates?|freshers?|experienced|off campus|drive|\b20\d\d\b/i.test(p)) || parts[0] || "";
    }
    if (company) {
        s = s.replace(new RegExp(`^${escapeRegex(company)}\\s+(?:recruitment|hiring)\\s*(?:20\\d\\d)?\\s*[|\\-–—:]*\\s*`, "i"), "");
    }
    s = s
        .replace(/\b(?:recruitment|hiring)\s*20\d\d\b/gi, "")
        .replace(/\s*\((?:[mfwdx][\s/]*){2,4}\)\s*/gi, " ")   // (m/f/d), (f/m/x) ...
        .replace(/\s{2,}/g, " ")
        .replace(/^[\s|–—:-]+|[\s|–—:-]+$/g, "")
        .trim();
    return s || cleanLine(original);
}

// experience = years only: "Fresher", "1 year", "0-2 years", "3-5 years", "5+ years"
export function normalizeExperience(v, fallback) {
    const s = String(v ?? "").toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
    if (/^(fresher|freshers|0 years?|no experience)$/.test(s)) return "Fresher";
    let m = s.match(/^(\d{1,2})\s*-\s*(\d{1,2})\s*years?$/);
    if (m && Number(m[2]) > Number(m[1])) return `${m[1]}-${m[2]} years`;
    m = s.match(/^(\d{1,2})\s*\+\s*years?$/);
    if (m) return `${Number(m[1])}+ years`;
    m = s.match(/^(\d{1,2})\s*years?$/);
    if (m) return `${Number(m[1])} ${Number(m[1]) === 1 ? "year" : "years"}`;
    return fallback;
}

// Validate + normalise what Gemini returned. `fb` holds values computed from the API data (used when the model's value is invalid or empty).
export function normalizeContent(raw, fb) {
    const experience = normalizeExperience(raw.experience, fb.experience);
    const lastDate = cleanLine(raw.lastDate || "");
    const rawResponsibilities = raw.whatYouWillDo ?? raw.responsibilities;
    const rawSkills = raw.skillsRequired ?? raw.requiredSkills;
    const rawEligibility = raw.eligibility;
    const sourceDescription = String(fb.description || fb.description_text || "");
    const skillItems = [
        ...toArray(fb.skills),
        ...toList(rawSkills).split(/\n+/).map((skill) => skill.trim()).filter(Boolean),
    ];
    const seenSkills = new Set();
    const requiredSkills = skillItems.filter((skill) => {
        const key = normalizeForSimilarity(skill);
        if (!key || seenSkills.has(key)) return false;
        seenSkills.add(key);
        return true;
    });
    const out = {
        seoTitle: cleanLine(raw.seoTitle || "").slice(0, 60),
        metaDescription: cleanLine(raw.metaDescription || "").slice(0, 155),
        title: cleanTitle(raw.title, fb.company, fb.role),
        jobType: pickOption(raw.jobType, JOB_TYPES, fb.jobType),
        experience,
        category: pickOption(raw.category, CATEGORIES, fb.category),
        website: cleanWebsite(raw.website),
        lastDate: !lastDate || MISSING_INFO.test(lastDate) ? "" : lastDate,
        summary: toParagraphs(raw.summary),
        prepGuide: toPrepGuide(raw.prepGuide),
        specialNote: "",
        salaryNote: toParagraphs(raw.salaryNote),
        aboutCompany: toParagraphs(raw.aboutCompany),
        description: toParagraphs(raw.description),
        responsibilities: toList(rawResponsibilities),
        eligibility: toEligibility(rawEligibility),
        requiredSkills: requiredSkills.join("\n\n"),
        applyIf: toList(raw.whoShouldApply ?? raw.applyIf),
        selectionProcess: toList(raw.selectionProcess),
        benefits: toList(raw.benefits),
        applySteps: toList(raw.applySteps || [
            "Review the role details and requirements on this page.",
            "Select Apply Now to open the application link.",
            "Complete the requested information on the employer's application page.",
            "Submit your application through that page.",
        ]),
        prepTips: toArray(raw.prepTips),
        faqs: toFaqs(raw.faqs),
    };

    if (!out.salaryNote && fb.salary && fb.salary !== "Not disclosed") out.salaryNote = `The source posting lists the salary as ${fb.salary}.`;

    const required = ["title", "summary", "applyIf"];
    const missing = required.filter((k) => !out[k]);
    const listItems = (value) => String(value || "").split(/\n+/).map((part) => part.trim()).filter(Boolean);
    const uniqueItems = (items) => new Set(items.map((item) => item.toLowerCase())).size === items.length;
    const hasPlaceholder = (value) => /\b(?:not available|not specified|not disclosed|to be updated|lorem(?: ipsum)?|n\/a)\b/i.test(String(value || ""));
    if (wordCount(out.summary) < 25 || wordCount(out.summary) > 120) {
        missing.push("summary (25-120 words)");
    }
    if (summaryCopiesSource(out.summary, sourceDescription)) {
        missing.push("summary must not copy the opening of the source description");
    }
    if (/\b(?:P-\s*\d{3,}|Req(?:uisition)?\s*(?:ID\b|#\s*[\w-]+|:\s*[\w-]+)|Req\s+\d{3,})/i.test(JSON.stringify(out))) {
        missing.push("internal requisition code");
    }
    if (sourceDescription.trim().length >= 600 && listItems(out.responsibilities).length < 3) {
        missing.push("at least 3 responsibilities for a sufficiently detailed source");
    }
    if (!out.prepGuide.overview) {
        out.prepGuide.overview = `General preparation guidance for the ${fb.role || "listed"} role.`;
    }
    if (out.prepGuide.topicsToRevise.length < 2) {
        out.prepGuide.topicsToRevise = [
            ...out.prepGuide.topicsToRevise,
            ...toArray(fb.skills),
            "Role-relevant problem solving",
            "Explaining relevant project experience",
        ].filter((topic, index, topics) => topics.indexOf(topic) === index).slice(0, 4);
    }
    if (!out.faqs.length) out.faqs = createFactBasedFaqs(fb);
    if (out.faqs.length > 6) missing.push("no more than 6 FAQs");
    if (out.faqs.some((faq) => faq.question.length < 5 || wordCount(faq.answer) > 100)) {
        missing.push("valid FAQ questions and answers");
    }
    if (!uniqueItems(out.faqs.map((faq) => faq.question))) missing.push("duplicate FAQ questions");
    const arrays = [
        out.prepTips,
        out.prepGuide.topicsToRevise,
        out.prepGuide.commonQuestions,
        out.prepGuide.expectedRounds,
        out.prepGuide.projectIdeas,
        out.prepGuide.commonMistakes,
        out.prepGuide.plan30Days,
        ...[out.responsibilities, out.eligibility, out.requiredSkills, out.selectionProcess, out.benefits, out.applySteps].map(listItems),
    ];
    if (arrays.some((items) => !uniqueItems(items))) missing.push("duplicate list items");
    if (hasPlaceholder(JSON.stringify(out))) missing.push("placeholder text");
    if (missing.length) throw new Error(`The AI response is missing: ${missing.join(", ")}`);
    out.aboutCompany = out.aboutCompany || "";
    return out;
}

export function createFactBasedFaqs(facts = {}) {
    const faqs = [];
    if (facts.title) faqs.push({ question: "What role is this listing for?", answer: `The listed role is ${facts.title}.` });
    if (facts.company) faqs.push({ question: "Which company posted this role?", answer: `The listing names ${facts.company}.` });
    if (facts.location) faqs.push({ question: "Where is the role located?", answer: `The listed location is ${facts.location}.` });
    if (facts.employment_type) faqs.push({ question: "What type of job is this?", answer: `The posting identifies this as ${String(facts.employment_type).replace(/_/g, " ")}.` });
    if (facts.experience_years_min != null || facts.experience_years_max != null) {
        faqs.push({ question: "What experience does the posting require?", answer: `The posting lists ${facts.experience_years_min ?? 0} to ${facts.experience_years_max ?? facts.experience_years_min} years of experience.` });
    }
    if (facts.salary_text && facts.salary_text !== "Not disclosed") {
        faqs.push({ question: "What salary does the posting list?", answer: `The listed salary is ${facts.salary_text}.` });
    }
    if (facts.applyLink) {
        faqs.push({ question: "How do I apply for this role?", answer: "Use the Apply Now button to open the application link provided with this listing." });
    }
    return toFaqs(faqs).slice(0, 6);
}

function buildBasicContent(facts, fallbacks) {
    const title = cleanTitle(facts.title, facts.company, facts.title);
    const company = cleanLine(facts.company || "");
    const location = cleanLine(facts.location || "");
    const sourceDescription = toParagraphs(facts.description_text);
    const description = sourceDescription || `This listing is for ${title}${company ? ` at ${company}` : ""}${location ? ` in ${location}` : ""}. Review the employer's application page for the complete role details.`;
    const summary = `This listing is for ${title}${company ? ` at ${company}` : ""}${location ? ` in ${location}` : ""}. ${sourceDescription || "The source provides the role details and an application link for candidates to review."}`;
    const skills = toArray(facts.skills);

    return {
        title,
        jobType: fallbacks.jobType,
        experience: fallbacks.experience,
        category: fallbacks.category,
        website: "",
        lastDate: "",
        salaryNote: facts.salary_text && facts.salary_text !== "Not disclosed" ? `The source posting lists the salary as ${facts.salary_text}.` : "",
        summary,
        prepGuide: toPrepGuide(null),
        prepTips: [],
        faqs: createFactBasedFaqs(facts),
        aboutCompany: "",
        description,
        responsibilities: "",
        eligibility: "",
        requiredSkills: skills.join("\n\n"),
        applyIf: "",
        selectionProcess: "",
        benefits: "",
        applySteps: [
            "Review the role details and requirements in the listing.",
            "Select Apply Now to open the application link.",
            "Complete the requested information on the application page.",
            "Submit your application through that page.",
        ].join("\n\n"),
        contentProvider: "basic",
    };
}

// ── Gemini writes the core listing; Groq is the fallback for enrichment only ────
function extractGeminiText(result) {
    if (!result) return "";
    if (typeof result === "string") return result;
    if (typeof result?.output_text === "string") return result.output_text;
    if (Array.isArray(result?.candidates)) {
        return result.candidates
            .map((candidate) => candidate?.content?.parts || [])
            .flat()
            .map((part) => part?.text || "")
            .join("\n")
            .trim();
    }
    if (typeof result?.text === "string") return result.text;
    return JSON.stringify(result);
}

async function askGemini(facts, validationError, apiKey) {
    const prompt = buildPrompt(facts, validationError);
    const geminiClient = getClient(apiKey);

    if (geminiClient?.models?.generateContent) {
        const response = await geminiClient.models.generateContent({
            model: MODEL(),
            contents: prompt,
            config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                responseMimeType: "application/json",
                responseSchema: JOB_CONTENT_SCHEMA,
                temperature: 0.3,
            },
        });
        return extractGeminiText(response);
    }

    const interaction = await geminiClient.interactions.create({
        model: MODEL(),
        system_instruction: SYSTEM_INSTRUCTION,
        input: prompt,
        config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: JOB_CONTENT_SCHEMA,
            temperature: 0.3,
        },
    });
    return extractGeminiText(interaction);
}

async function askGroqJobContent(facts, validationError = "") {
    const completion = await (await getGroqClient()).chat.completions.create({
        model: GROQ_MODEL(),
        messages: [
            { role: "system", content: SYSTEM_INSTRUCTION },
            { role: "user", content: buildPrompt(facts, validationError) },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 5000,
        temperature: 0.3,
    });
    const choice = completion.choices?.[0];
    const text = choice?.message?.content;
    if (!text || !String(text).trim()) {
        throw new Error(`Groq returned an empty response (finish_reason: ${choice?.finish_reason ?? "none"})`);
    }
    return text;
}

export async function generateStructuredJson({ prompt, schema, temperature = 0.4, validate = (value) => value }) {
    let lastError = new Error("No AI provider is configured");
    const geminiKeys = getGeminiApiKeys();
    const activeKey = geminiKeys.find((key) => Date.now() >= (geminiBlockedUntil.get(key) || 0));
    if (activeKey) {
        try {
            const response = await getClient(activeKey).models.generateContent({
                model: MODEL(),
                contents: prompt,
                config: { responseMimeType: "application/json", responseSchema: schema, temperature },
            });
            return validate(extractJson(extractGeminiText(response)));
        } catch (error) {
            lastError = error;
            if (isRateLimit(error)) geminiBlockedUntil.set(activeKey, blockFor(error));
            else if (!isInvalidModelOutput(error)) geminiBlockedUntil.set(activeKey, Date.now() + 60_000);
            console.warn(`[ai] structured Gemini request failed: ${error.message}`);
        }
    }

    if (process.env.GROQ_API_KEY && Date.now() >= groqBlockedUntil) {
        try {
            const completion = await (await getGroqClient()).chat.completions.create({
                model: GROQ_MODEL(),
                messages: [
                    { role: "system", content: "Return only a JSON object matching the requested schema." },
                    { role: "user", content: prompt },
                ],
                response_format: { type: "json_object" },
                temperature,
            });
            return validate(extractJson(completion.choices?.[0]?.message?.content || ""));
        } catch (error) {
            lastError = error;
            if (isRateLimit(error)) groqBlockedUntil = blockFor(error);
            else if (!isInvalidModelOutput(error)) groqBlockedUntil = Date.now() + 60_000;
            console.warn(`[ai] structured Groq fallback failed: ${error.message}`);
        }
    } else if (process.env.GROQ_API_KEY) {
        lastError = new Error("Groq fallback is cooling down");
    }

    if (!geminiKeys.length && !process.env.GROQ_API_KEY) {
        throw Object.assign(new Error("Roadmap AI is not configured. Add a Gemini or Groq API key to the backend environment."), { status: 503 });
    }
    if (geminiKeys.length && !activeKey && !process.env.GROQ_API_KEY) {
        throw Object.assign(new Error("All Gemini keys are cooling down. Try again later."), { status: 503 });
    }
    throw Object.assign(new Error(`Structured AI generation failed: ${lastError.message}`), { status: 502 });
}

export async function generateJobContent(facts, fallbacks) {
    const fb = {
        ...fallbacks,
        title: facts.title,
        company: facts.company,
        role: facts.title,
        location: facts.location,
        salary: facts.salary_text,
        skills: facts.skills,
        description: facts.description_text,
        applyLink: facts.applyLink,
    };

    let validationFeedback = "";
    let lastErr = new Error("Gemini did not return valid job content");
    let totalAttempts = 0;
    let lastModelUsed = "";
    const geminiKeys = getGeminiApiKeys();
    if (!geminiKeys.length) {
        lastErr = new Error("No Gemini API key is configured");
        console.warn("[ai] Gemini unavailable: configure GEMINI_API_KEY or GEMINI_API_KEYS");
    } else {
        const activeKeys = geminiKeys.filter((key) => Date.now() >= (geminiBlockedUntil.get(key) || 0));
        for (const [keyIndex, apiKey] of activeKeys.entries()) {
            let validationRepairs = 0;
            for (let attempt = 1; attempt <= MAX_TRANSIENT_ATTEMPTS; attempt += 1) {
                try {
                    totalAttempts += 1;
                    lastModelUsed = MODEL();
                    const content = normalizeContent(extractJson(await askGemini(facts, validationFeedback, apiKey)), fb);
                    content.contentProvider = "gemini";
                    content.aiStatus = "ok";
                    content.aiModelUsed = MODEL();
                    content.aiAttempts = totalAttempts;
                    content.aiGeneratedAt = new Date();
                    console.log(`[ai] core job content written by Gemini (${MODEL()})`);
                    return content;
                } catch (err) {
                    lastErr = err;
                    console.warn(`[gemini] key ${keyIndex + 1}/${activeKeys.length}, attempt ${attempt}/${MAX_TRANSIENT_ATTEMPTS} failed: ${err.message}`);
                    if (isRateLimit(err)) {
                        geminiBlockedUntil.set(apiKey, blockFor(err));
                        break;
                    }
                    if (isInvalidModelOutput(err)) {
                        if (validationRepairs >= MAX_OUTPUT_REPAIRS) break;
                        validationRepairs += 1;
                        validationFeedback = `Your previous JSON failed validation: ${err.message}. Return corrected JSON with the required fields.`;
                        continue;
                    }
                    if (!shouldRetry(err, attempt)) break;
                    if (attempt === MAX_TRANSIENT_ATTEMPTS) {
                        geminiBlockedUntil.set(apiKey, Date.now() + 60_000);
                        break;
                    }
                    await sleep(1000 * (2 ** (attempt - 1)));
                }
            }
            if (Date.now() < (geminiBlockedUntil.get(apiKey) || 0)) continue;
            if (isInvalidModelOutput(lastErr)) break;
        }
        if (activeKeys.length === 0) {
            lastErr = new Error("All Gemini API keys are cooling down");
            const earliest = Math.min(...geminiKeys.map((key) => geminiBlockedUntil.get(key) || Date.now()));
            console.warn(`[ai] all Gemini keys are cooling down until ${new Date(earliest).toISOString()}`);
        }
    }
    if (process.env.GROQ_API_KEY && Date.now() >= groqBlockedUntil) {
        let groqFeedback = "";
        let groqRepairs = 0;
        for (let attempt = 1; attempt <= MAX_TRANSIENT_ATTEMPTS; attempt += 1) {
            try {
                totalAttempts += 1;
                lastModelUsed = GROQ_MODEL();
                const content = normalizeContent(extractJson(await askGroqJobContent(facts, groqFeedback)), fb);
                content.contentProvider = "groq";
                content.aiStatus = "ok";
                content.aiModelUsed = GROQ_MODEL();
                content.aiAttempts = totalAttempts;
                content.aiGeneratedAt = new Date();
                console.warn(`[ai] Gemini failed; used Groq fallback for ${facts.title}`);
                return content;
            } catch (err) {
                lastErr = err;
                console.warn(`[groq] attempt ${attempt}/${MAX_TRANSIENT_ATTEMPTS} failed: ${err.message}`);
                if (isRateLimit(err)) {
                    groqBlockedUntil = blockFor(err);
                    break;
                }
                if (isInvalidModelOutput(err)) {
                    if (groqRepairs >= MAX_OUTPUT_REPAIRS) break;
                    groqRepairs += 1;
                    groqFeedback = `Your previous JSON failed validation: ${err.message}. Return corrected JSON with the required fields.`;
                    continue;
                }
                if (!shouldRetry(err, attempt)) break;
                if (attempt === MAX_TRANSIENT_ATTEMPTS) {
                    groqBlockedUntil = Date.now() + 60_000;
                    break;
                }
                await sleep(1000 * (2 ** (attempt - 1)));
            }
        }
    } else if (!process.env.GROQ_API_KEY) {
        console.warn("[ai] Groq fallback unavailable: GROQ_API_KEY is missing");
    } else {
        console.warn(`[ai] Groq fallback is cooling down until ${new Date(groqBlockedUntil).toISOString()}`);
    }

    console.warn(`[ai] all configured providers failed; source-only fallback will not be published: ${lastErr.message}`);
    const fallback = buildBasicContent(facts, fb);
    fallback.aiStatus = "failed";
    fallback.aiModelUsed = lastModelUsed;
    fallback.aiAttempts = totalAttempts;
    fallback.aiError = lastErr.message;
    fallback.aiGeneratedAt = new Date();
    const defaultRetryAt = Date.now() + AI_FAILURE_PAUSE_MS;
    const providerRetryTimes = [
        ...geminiKeys.map((key) => Math.max(defaultRetryAt, geminiBlockedUntil.get(key) || 0)),
        process.env.GROQ_API_KEY ? Math.max(defaultRetryAt, groqBlockedUntil) : null,
    ].filter(Number.isFinite);
    fallback.aiRetryAfter = new Date(
        providerRetryTimes.length ? Math.min(...providerRetryTimes) : defaultRetryAt
    );
    return fallback;
}