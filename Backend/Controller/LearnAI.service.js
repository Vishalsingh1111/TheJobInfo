import {
    generateStructuredJson,
    _resetForTests as resetExistingAIForTests,
    _setClientForTests as setExistingAIClientForTests,
    _setGeminiClientFactoryForTests as setExistingAIClientFactoryForTests,
    _setGroqClientForTests as setExistingGroqClientForTests,
} from "./Geminijob.service.js";

let generationDay = "";
let dailyGenerationCount = 0;

const ROADMAP_SCHEMA = {
    type: "OBJECT",
    properties: {
        title: { type: "STRING" },
        summary: { type: "STRING" },
        weeks: { type: "INTEGER" },
        steps: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    title: { type: "STRING" },
                    weekLabel: { type: "STRING" },
                    description: { type: "STRING" },
                    items: { type: "ARRAY", items: { type: "STRING" } },
                    project: { type: "STRING" },
                },
            },
        },
    },
};
const MAX_CUSTOM_PROMPT_LENGTH = 12000;

const CHEAT_SHEET_SCHEMA = {
    type: "OBJECT",
    properties: {
        title: { type: "STRING" },
        summary: { type: "STRING" },
        pages: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    heading: { type: "STRING" },
                    subheading: { type: "STRING" },
                    sections: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                heading: { type: "STRING" },
                                paragraphs: { type: "ARRAY", items: { type: "STRING" } },
                                bullets: { type: "ARRAY", items: { type: "STRING" } },
                                definition: {
                                    type: "OBJECT",
                                    properties: { term: { type: "STRING" }, explanation: { type: "STRING" } },
                                },
                                example: {
                                    type: "OBJECT",
                                    properties: {
                                        title: { type: "STRING" },
                                        code: { type: "STRING" },
                                        explanation: { type: "STRING" },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    },
};

function validateCheatSheet(data, { requestedPages }) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("The AI returned invalid cheat sheet data.");
    const title = String(data.title || "").trim();
    const summary = String(data.summary || "").trim();
    if (!title || title.length > 180 || !summary || summary.length > 500) {
        throw new Error("The AI response is missing a valid title or summary.");
    }
    if (!Array.isArray(data.pages) || data.pages.length !== requestedPages) {
        throw new Error(`The AI response must contain exactly ${requestedPages} content pages.`);
    }
    const pages = data.pages.map((page, pageIndex) => {
        const heading = String(page?.heading || "").trim();
        const subheading = String(page?.subheading || "").trim();
        if (!heading || !Array.isArray(page.sections) || page.sections.length < 2 || page.sections.length > 5) {
            throw new Error(`The AI response contains an incomplete content page (${pageIndex + 1}).`);
        }
        const sections = page.sections.map((section, sectionIndex) => {
            const sectionHeading = String(section?.heading || "").trim();
            const paragraphs = Array.isArray(section?.paragraphs) ? section.paragraphs.map((item) => String(item).trim()).filter(Boolean) : [];
            const bullets = Array.isArray(section?.bullets) ? section.bullets.map((item) => String(item).trim()).filter(Boolean) : [];
            const definition = {
                term: String(section?.definition?.term || "").trim(),
                explanation: String(section?.definition?.explanation || "").trim(),
            };
            const example = {
                title: String(section?.example?.title || "").trim(),
                code: String(section?.example?.code || "").trim(),
                explanation: String(section?.example?.explanation || "").trim(),
            };
            if (!sectionHeading || (!paragraphs.length && !bullets.length && !definition.explanation && !example.code && !example.explanation)) {
                throw new Error(`The AI response contains an empty section (${pageIndex + 1}.${sectionIndex + 1}).`);
            }
            return { heading: sectionHeading, paragraphs, bullets, definition, example };
        });
        return { heading, subheading, sections };
    });
    return { title, summary, pages };
}

function normalizeCustomPrompt(prompt) {
    if (prompt == null) return "";
    if (typeof prompt !== "string") {
        throw Object.assign(new Error("The custom prompt must be text."), { status: 400 });
    }
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length > MAX_CUSTOM_PROMPT_LENGTH) {
        throw Object.assign(new Error(`The custom prompt must be ${MAX_CUSTOM_PROMPT_LENGTH} characters or fewer.`), { status: 400 });
    }
    return cleanPrompt;
}

function makeWeekLabels(weeks, phaseCount) {
    const labels = [];
    let firstWeek = 1;
    for (let index = 0; index < phaseCount; index += 1) {
        const remainingPhases = phaseCount - index;
        const phaseWeeks = Math.ceil((weeks - firstWeek + 1) / remainingPhases);
        const lastWeek = Math.min(weeks, firstWeek + phaseWeeks - 1);
        labels.push(firstWeek === lastWeek ? `Week ${firstWeek}` : `Week ${firstWeek} to ${lastWeek}`);
        firstWeek = lastWeek + 1;
    }
    return labels;
}

function validateRoadmap(data, { weeks, phaseCount }) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("The AI returned invalid roadmap data.");
    const title = String(data.title || "").trim();
    const summary = String(data.summary || "").trim();
    const responseWeeks = Number(data.weeks);
    if (!title || title.length > 180 || !summary || summary.length > 500 || !Number.isInteger(responseWeeks) || responseWeeks !== weeks || responseWeeks < 1 || responseWeeks > 52) {
        throw new Error("The AI response is missing a valid title, summary, or duration.");
    }
    if (!Array.isArray(data.steps) || data.steps.length !== phaseCount) {
        throw new Error(`The AI response must contain exactly ${phaseCount} roadmap phases.`);
    }
    const weekLabels = makeWeekLabels(weeks, phaseCount);
    const steps = data.steps.map((step, index) => {
        const stepTitle = String(step?.title || "").trim();
        const weekLabel = String(step?.weekLabel || "").trim();
        const description = String(step?.description || "").trim();
        const items = Array.isArray(step?.items) ? step.items.map((item) => String(item).trim()).filter(Boolean) : [];
        if (!stepTitle || !weekLabel || !description || items.length < 3 || items.length > 4) {
            throw new Error(`The AI response contains an incomplete roadmap step (${index + 1}).`);
        }
        return { title: stepTitle, weekLabel: weekLabels[index], description, items, cheatSheetSlug: "", project: String(step?.project || "").trim() };
    });
    return { title, summary, weeks, steps };
}

export function _setLearnAIClientForTests(client) {
    setExistingAIClientForTests(client);
}

export function _setLearnAIClientFactoryForTests(factory) {
    setExistingAIClientFactoryForTests(factory);
}

export function _setLearnAIGroqClientForTests(client) {
    setExistingGroqClientForTests(client);
}

export function _resetLearnAIForTests() {
    setExistingAIClientForTests(null);
    setExistingAIClientFactoryForTests(null);
    setExistingGroqClientForTests(null);
    resetExistingAIForTests();
    generationDay = "";
    dailyGenerationCount = 0;
}

export async function generateRoadmapDraft(topic, options = {}) {
    const cleanTopic = String(topic || "").trim().slice(0, 120);
    if (!cleanTopic) throw Object.assign(new Error("Enter a topic before generating a roadmap."), { status: 400 });
    const weeks = Number(options.weeks || 8);
    const phaseCount = Number(options.phaseCount || 5);
    if (!Number.isInteger(weeks) || weeks < 4 || weeks > 52 || !Number.isInteger(phaseCount) || phaseCount < 4 || phaseCount > 6 || phaseCount > weeks) {
        throw Object.assign(new Error("Choose a duration of 4 to 52 weeks and 4 to 6 phases."), { status: 400 });
    }
    const customPrompt = normalizeCustomPrompt(options.prompt);

    const today = new Date().toISOString().slice(0, 10);
    if (generationDay !== today) {
        generationDay = today;
        dailyGenerationCount = 0;
    }
    const dailyLimit = Math.max(1, Number.parseInt(process.env.LEARN_AI_MAX_PER_DAY || "5", 10) || 5);
    if (dailyGenerationCount >= dailyLimit) {
        throw Object.assign(new Error("The daily roadmap generation limit has been reached. Try again tomorrow."), { status: 429 });
    }
    dailyGenerationCount += 1;
    const defaultPrompt = [
        `Create an original, beginner-friendly self-study roadmap for: ${cleanTopic}`,
        `The duration is exactly ${weeks} weeks and it must have exactly ${phaseCount} sequential phases.`,
        `Use these phase week labels in order: ${makeWeekLabels(weeks, phaseCount).join(", ")}.`,
        "Each phase must include a concise title, weekLabel, specific description, exactly 3-4 short topics, and one short mini project.",
        "Make prerequisites and progression sensible. Avoid job guarantees, fabricated credentials, or unsupported claims.",
        `Use general, standard learning content only. Include no salary, hiring promises, or company claims. Notes: ${String(options.notes || "none").slice(0, 500)}`,
        `Return only JSON matching the schema with title, summary, weeks: ${weeks}, and ${phaseCount} steps. Each step must have project and 3-4 items.`,
    ].join("\n");
    const prompt = customPrompt
        ? [
            customPrompt,
            "",
            "Required output constraints:",
            `The roadmap topic is exactly "${cleanTopic}".`,
            `The duration is exactly ${weeks} weeks with exactly ${phaseCount} sequential phases.`,
            `Use these phase week labels in order: ${makeWeekLabels(weeks, phaseCount).join(", ")}.`,
            "Each phase must include a concise title, weekLabel, specific description, 3-4 topics, and one short mini project.",
            "Return only JSON matching the provided schema with title, summary, weeks, and steps. Do not return markdown or extra fields.",
        ].join("\n")
        : defaultPrompt;
    return generateStructuredJson({
        prompt,
        schema: ROADMAP_SCHEMA,
        temperature: 0.4,
        validate: (data) => validateRoadmap(data, { weeks, phaseCount }),
    });
}

export async function generateCheatSheetDraft({ topic, language, level = "Beginner", pageCount = 5, prompt: customPromptInput }) {
    const cleanTopic = String(topic || "").trim().slice(0, 120);
    const cleanLanguage = String(language || "").trim().slice(0, 80);
    const cleanLevel = String(level || "Beginner").trim().slice(0, 40);
    const requestedPages = Number(pageCount || 5);
    if (!cleanTopic || !cleanLanguage) {
        throw Object.assign(new Error("Enter a topic and choose a language before generating a cheat sheet."), { status: 400 });
    }
    if (!Number.isInteger(requestedPages) || requestedPages < 3 || requestedPages > 10) {
        throw Object.assign(new Error("Choose 3 to 10 content pages for the cheat sheet."), { status: 400 });
    }
    const customPrompt = normalizeCustomPrompt(customPromptInput);
    const today = new Date().toISOString().slice(0, 10);
    if (generationDay !== today) {
        generationDay = today;
        dailyGenerationCount = 0;
    }
    const dailyLimit = Math.max(1, Number.parseInt(process.env.LEARN_AI_MAX_PER_DAY || "5", 10) || 5);
    if (dailyGenerationCount >= dailyLimit) {
        throw Object.assign(new Error("The daily learning-resource generation limit has been reached. Try again tomorrow."), { status: 429 });
    }
    dailyGenerationCount += 1;
    const defaultPrompt = [
        `Create a high-quality, original, human-sounding ${cleanLevel.toLowerCase()} cheat sheet about "${cleanTopic}" for ${cleanLanguage}.`,
        `Return exactly ${requestedPages} interior content pages, each with a concise heading, useful subheading, and 2-5 sections.`,
        "Each section must use the supported format: heading, short explanatory paragraphs, practical bullets, and (where relevant) a precise definition and a runnable or clearly illustrative example with an explanation.",
        "Progress from foundations to practical usage and common mistakes. Number steps or concepts where sequence matters.",
        "Keep writing clear, accurate, concise, learner-friendly, and specific. Avoid filler, invented facts, unsupported claims, and repeating the same idea.",
        "The site renders the front cover and back cover automatically; return content pages only.",
        "Return only JSON matching the provided schema with title, summary, and pages.",
    ].join("\n");
    const prompt = customPrompt
        ? [
            customPrompt,
            "",
            "Required output constraints:",
            `Create a ${cleanLevel.toLowerCase()} cheat sheet about "${cleanTopic}" for ${cleanLanguage}.`,
            `Return exactly ${requestedPages} interior content pages, each with a heading and 2-5 useful sections.`,
            "Each section must use the supported format: heading, paragraphs, bullets, definition, and example fields.",
            "The website adds the front and back covers automatically. Return only JSON matching the provided schema with title, summary, and pages. Do not return markdown or extra fields.",
        ].join("\n")
        : defaultPrompt;
    const draft = await generateStructuredJson({
        prompt,
        schema: CHEAT_SHEET_SCHEMA,
        temperature: 0.4,
        validate: (data) => validateCheatSheet(data, { requestedPages }),
    });
    return { ...draft, topic: cleanTopic, language: cleanLanguage, level: cleanLevel, contentPages: draft.pages, aiGenerated: true, generatedForTopic: cleanTopic };
}
