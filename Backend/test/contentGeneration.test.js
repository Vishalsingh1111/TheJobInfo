import test from "node:test";
import assert from "node:assert/strict";
import {
    _setClientForTests,
    _setGeminiClientFactoryForTests,
    _setGroqClientForTests,
    _resetForTests,
    createFactBasedFaqs,
    generateJobContent,
    normalizeContent,
} from "../Controller/Geminijob.service.js";
import { buildAiUserPrompt } from "../aiPrompt.js";
import Job from "../Modal/Job.modal.js";
import { createCandidateSearchPlans, selectPreferredJobLevel, validateImportedJob } from "../Utils/jobMetadata.js";
import { buildMessage, shouldPostToTelegram } from "../Controller/Telegram.service.js";
import { mapJob } from "../Controller/Freehiresync.service.js";

const generatedContent = {
    seoTitle: "Software Engineer at Example in Bengaluru",
    metaDescription: "Software engineering role at Example, with work in application development and testing.",
    summary: "This software engineering role involves building and maintaining application features, reviewing code, testing changes, and resolving defects with a team. The listing names Example and identifies Bengaluru with a hybrid work arrangement. JavaScript and React are listed skills, and the role requests two years of experience. It may suit candidates whose experience and skills match these stated requirements. Applicants can use the provided application link to review the role and submit their details.",
    whatYouWillDo: [
        "Develop application features based on the stated product requirements.",
        "Review existing code and contribute improvements to maintainability.",
        "Test changes and investigate defects found during development.",
        "Coordinate implementation details with relevant team members.",
    ],
    skillsRequired: ["JavaScript", "React"],
    eligibility: {
        education: "A bachelor's degree is listed as a requirement.",
        experience: "The listing asks for two years of experience.",
        batch: "",
        other: "",
    },
    selectionProcess: [],
    whoShouldApply: "This role may suit candidates who can demonstrate the listed programming skills and experience. Applicants should be comfortable developing, testing, and maintaining application features.",
    specialNote: "The listing describes a hybrid work arrangement.",
    prepGuide: {
        overview: "General guidance: review the stated technologies and practise explaining relevant work or projects. This advice is not an employer-confirmed interview plan.",
        topicsToRevise: ["JavaScript", "React", "HTTP", "Testing"],
        commonQuestions: ["Explaining a component design", "Debugging an application defect"],
        projectIdeas: ["Build a small interface using the listed framework"],
        commonMistakes: ["Overlooking error states"],
    },
    faqs: [
        { question: "Which employer posted this role?", answer: "The listing names Example as the employer for this software engineering role. Use the linked application page to review the current posting and confirm that it remains open before submitting an application." },
        { question: "Where is the position based?", answer: "The role is listed in Bengaluru, and the posting describes a hybrid work arrangement. Candidates should consider whether that location and work arrangement fit their circumstances before applying through the employer's linked page." },
        { question: "What experience does the listing request?", answer: "The source listing asks for two years of relevant experience. Review the employer's application page for the full requirements, and use examples from your own work to show how your experience relates to the role." },
        { question: "Which skills are named for this role?", answer: "The supplied job data lists JavaScript and React as relevant skills. The complete employer posting may describe additional role requirements, so use the application link on this page to review its current details." },
    ],
};

test("the 80/20 mix counts internships with freshers", () => {
    assert.equal(selectPreferredJobLevel([]), "fresher");
    assert.equal(selectPreferredJobLevel(
        [...Array(30).fill({ level: "fresher" }), ...Array(6).fill({ level: "internship" }), ...Array(14).fill({ level: "experienced" })],
    ), "fresher");
    assert.equal(selectPreferredJobLevel(
        [...Array(36).fill({ level: "fresher" }), ...Array(4).fill({ level: "internship" }), ...Array(10).fill({ level: "experienced" })],
    ), "experienced");
});

test("the rolling mix simulation stays near 80% fresher and internship over 100 runs", () => {
    const history = [];
    for (let run = 0; run < 100; run += 1) {
        const target = selectPreferredJobLevel(history.slice(-50));
        history.push(target === "fresher" && history.filter((level) => level === "fresher").length % 4 === 0
            ? "internship"
            : target);
    }

    const fresherShare = history.filter((level) => level === "fresher" || level === "internship").length / history.length;
    assert.ok(fresherShare >= 0.79 && fresherShare <= 0.81, `expected about 80% fresher and internship, got ${fresherShare * 100}%`);
});

test("popular-only mode falls back to non-popular companies before changing levels", () => {
    const plans = createCandidateSearchPlans("fresher", "popular_only", true);
    assert.equal(plans[0].popular, true);
    assert.equal(plans[0].targetLevel, "fresher");
    assert.equal(plans[1].popular, false);
    assert.equal(plans[1].targetLevel, "fresher");
    assert.equal(plans[2].popular, true);
    assert.equal(plans[2].targetLevel, "experienced");
    assert.equal(plans[3].popular, false);
});

test("Telegram posts popular freshers, remote freshers, internships, or explicitly forced jobs", () => {
    assert.equal(shouldPostToTelegram({ company: "Google", level: "fresher" }), true);
    assert.equal(shouldPostToTelegram({ company: "Google", level: "internship" }), true);
    assert.equal(shouldPostToTelegram({ company: "Google", level: "experienced" }), false);
    assert.equal(shouldPostToTelegram({ company: "Unknown Startup", level: "internship" }), true);
    assert.equal(shouldPostToTelegram({ company: "Unknown Startup", level: "fresher" }), false);
    assert.equal(shouldPostToTelegram({ company: "Unknown Startup", level: "fresher", workMode: "Remote" }), true);
    assert.equal(shouldPostToTelegram({ company: "Unknown Startup", level: "fresher", location: "Work from home" }), true);
    assert.equal(shouldPostToTelegram({ company: "Unknown Startup", level: "internship" }), true);
    assert.equal(shouldPostToTelegram({ company: "Unknown Startup", level: "experienced", forceTelegram: true }), true);
});

test("Telegram details omit the hiring headline and posting dates", () => {
    const message = buildMessage({
        _id: "job-id",
        slug: "software-engineer-example",
        company: "Example",
        title: "Software Engineer",
        salary: "10 LPA",
        location: "Remote",
        jobType: "Freshers",
        experience: "Fresher",
        lastDate: "31 Dec 2026",
        createdAt: new Date("2026-11-07T00:00:00.000Z"),
        applyLink: "https://jobs.example.com/apply/software-engineer",
    });

    assert.match(message, /Company: Example/);
    assert.match(message, /Role : Software Engineer/);
    assert.match(message, /Apply Link: https:\/\/thejobinfo\.in\/jobdetail\/software-engineer-example/);
    assert.doesNotMatch(message, /https:\/\/jobs\.example\.com\/apply\/software-engineer/);
    assert.doesNotMatch(message, /View Job Details:/);
    assert.doesNotMatch(message, /Apply directly:/);
    assert.doesNotMatch(message, /is Hiring|Last Date|Posted On|2026/);
});

test("the prompt's generated fields map into persisted job fields", () => {
    const normalized = normalizeContent(generatedContent, {
        company: "Example",
        role: "Software Engineer",
        jobType: "Experienced",
        experience: "2 years",
        category: "Software Engineering",
        description: "The source describes developing application features, reviewing code, testing changes, and working with a team. ".repeat(5),
        salary: "Not disclosed",
    });

    assert.equal(normalized.title, "Software Engineer");
    assert.match(normalized.responsibilities, /Develop application features/);
    assert.match(normalized.requiredSkills, /JavaScript/);
    assert.match(normalized.eligibility, /education: A bachelor's degree/);
    assert.match(normalized.applyIf, /This role may suit candidates/);
    assert.equal(normalized.specialNote, "");
    assert.equal(normalized.prepGuide.commonQuestions.length, 2);
    assert.equal(normalized.faqs.length, 4);
    assert.equal(normalized.applySteps.split("\n\n").length, 4);
    assert.equal(Job.schema.path("specialNote").instance, "String");
    assert.equal(Job.schema.path("seoTitle").instance, "String");

    const savedShape = new Job(mapJob({
        public_slug: "example-engineer",
        title: "Software Engineer",
        company: "Example",
        location: "Bengaluru, India",
        url: "https://example.com/careers/engineer",
        posted_at: new Date().toISOString(),
        is_tech: "tech",
        enrichment: { experience_years_min: 2, experience_years_max: 3 },
    }, 123, {
        ...normalized,
        contentProvider: "gemini",
        aiStatus: "ok",
        aiModelUsed: "gemini-test",
        aiAttempts: 1,
        aiGeneratedAt: new Date(),
    }));
    assert.match(savedShape.responsibilities, /Develop application features/);
    assert.match(savedShape.requiredSkills, /JavaScript/);
    assert.equal(savedShape.faqs.length, 4);
    assert.equal(savedShape.prepGuide.commonQuestions.length, 2);
    assert.equal(savedShape.specialNote, "");
    assert.equal(savedShape.salary, "");
    assert.equal(savedShape.aiStatus, "ok");
    assert.equal(savedShape.aiModelUsed, "gemini-test");
    assert.equal(savedShape.seoTitle, generatedContent.seoTitle);
    assert.equal(validateImportedJob({ ...savedShape.toObject(), is_tech: "tech" }), null);

    assert.throws(() => normalizeContent({ ...generatedContent, summary: "A short summary." }, {
        company: "Example",
        role: "Software Engineer",
        jobType: "Experienced",
        experience: "2 years",
        category: "Software Engineering",
    }), /summary \(25-120 words\)/);
    const withFactFaqs = normalizeContent({ ...generatedContent, faqs: [] }, {
        company: "Example",
        role: "Software Engineer",
        jobType: "Experienced",
        experience: "2 years",
        category: "Software Engineering",
        title: "Software Engineer",
        location: "Bengaluru",
        applyLink: "https://example.com/jobs/123",
    });
    assert.ok(withFactFaqs.faqs.length > 0);
});

test("source-based FAQs only include facts available on the posting", () => {
    const faqs = createFactBasedFaqs({
        title: "Software Engineer",
        company: "Example",
        location: "Bengaluru",
        applyLink: "https://example.com/jobs/123",
    });
    assert.equal(faqs.length, 4);
    assert.ok(faqs.some(({ question }) => question.includes("How do I apply")));
    assert.ok(faqs.every(({ question, answer }) => question && answer));
    assert.ok(!faqs.some(({ question }) => question.toLowerCase().includes("salary")));
});

test("Gemini failure returns marked failed content for importer rejection", async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    _setClientForTests({
        interactions: {
            create: async () => {
                throw Object.assign(new Error("provider unavailable"), { status: 400 });
            },
        },
    });

    try {
        const content = await generateJobContent({
            title: "Software Engineer",
            company: "Example",
            location: "Bengaluru",
            applyLink: "https://example.com/jobs/123",
            description_text: "Build and maintain software features using the technologies listed in the source posting.",
            skills: ["JavaScript", "React"],
        }, {
            jobType: "Freshers",
            experience: "Fresher",
            category: "Software Engineering",
        });
        assert.equal(content.contentProvider, "basic");
        assert.equal(content.aiStatus, "failed");
        assert.equal(content.aiModelUsed, "gemini-2.5-flash");
        assert.equal(content.aiAttempts, 1);
        assert.equal(content.title, "Software Engineer");
        assert.ok(content.faqs.length > 0);
        assert.deepEqual(content.prepGuide.topicsToRevise, []);
    } finally {
        _setClientForTests(null);
        _resetForTests();
        if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = previousKey;
    }
});

test("Gemini structured request includes system instructions and maps returned content", async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    const previousGroqKey = process.env.GROQ_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GROQ_API_KEY;
    let request;
    _setClientForTests({
        models: {
            generateContent: async (options) => {
                request = options;
                return { text: `Here is the JSON:\n${JSON.stringify(generatedContent)}\nEnd of response.` };
            },
        },
    });

    try {
        const content = await generateJobContent({
            title: "Software Engineer",
            company: "Example",
            location: "Bengaluru",
            description_text: "Develop application features, review code, test changes, and troubleshoot defects with the team. ".repeat(5),
            skills: ["JavaScript", "React"],
        }, {
            jobType: "Experienced",
            experience: "2 years",
            category: "Software Engineering",
        });

        assert.equal(content.aiStatus, "ok");
        assert.equal(content.contentProvider, "gemini");
        assert.match(request.config.systemInstruction, /Use only stated facts/);
        assert.equal(request.config.responseMimeType, "application/json");
        assert.ok(request.config.responseSchema.properties.prepGuide);
        assert.equal(request.config.temperature, 0.3);
        assert.equal(content.faqs.length, 4);
    } finally {
        _setClientForTests(null);
        _setGroqClientForTests(null);
        if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = previousKey;
        if (previousGroqKey === undefined) delete process.env.GROQ_API_KEY;
        else process.env.GROQ_API_KEY = previousGroqKey;
    }
});

test("Groq is called only after Gemini failure and returns the same mapped content", async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    const previousGroqKey = process.env.GROQ_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GROQ_API_KEY = "test-key";
    let groqRequest;
    let groqAttempts = 0;
    let geminiAttempts = 0;
    _setClientForTests({
        models: {
            generateContent: async () => {
                geminiAttempts += 1;
                throw Object.assign(new Error("quota exceeded"), { status: 429 });
            },
        },
    });
    _setGroqClientForTests({
        chat: {
            completions: {
                create: async (options) => {
                    groqRequest = options;
                    groqAttempts += 1;
                    if (groqAttempts === 1) {
                        throw Object.assign(new Error("400 Failed to generate JSON. Please adjust your prompt."), { status: 400 });
                    }
                    return { choices: [{ message: { content: JSON.stringify(generatedContent) } }] };
                },
            },
        },
    });

    try {
        const content = await generateJobContent({
            title: "Software Engineer",
            company: "Example",
            location: "Bengaluru",
            description_text: "Develop application features, review code, test changes, and troubleshoot defects with the team. ".repeat(5),
            skills: ["JavaScript", "React"],
        }, {
            jobType: "Experienced",
            experience: "2 years",
            category: "Software Engineering",
        });

        assert.equal(content.aiStatus, "ok");
        assert.equal(content.contentProvider, "groq");
        assert.equal(content.aiAttempts, 3);
        assert.equal(geminiAttempts, 1);
        assert.equal(groqAttempts, 2);
        assert.equal(content.responsibilities.split("\n\n").length, 4);
        assert.equal(groqRequest.response_format.type, "json_object");
        assert.equal(groqRequest.temperature, 0.3);
        assert.equal(groqRequest.messages[1].content.includes("Full source description"), true);
        assert.equal(groqRequest.messages[1].content.includes("Validation feedback"), true);
    } finally {
        _setClientForTests(null);
        _setGroqClientForTests(null);
        _resetForTests();
        if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = previousKey;
        if (previousGroqKey === undefined) delete process.env.GROQ_API_KEY;
        else process.env.GROQ_API_KEY = previousGroqKey;
    }
});

test("Gemini quota cooldown rotates to the next configured key before Groq", async () => {
    const previousKeys = process.env.GEMINI_API_KEYS;
    const previousKey = process.env.GEMINI_API_KEY;
    const previousBackupKey = process.env.GEMINI_BACKUP_API_KEY;
    const previousGroqKey = process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEYS;
    process.env.GEMINI_API_KEY = "first-test-key";
    process.env.GEMINI_BACKUP_API_KEY = "second-test-key";
    delete process.env.GROQ_API_KEY;
    const attemptedKeys = [];
    _setGeminiClientFactoryForTests((apiKey) => ({
        models: {
            generateContent: async () => {
                attemptedKeys.push(apiKey);
                if (apiKey === "first-test-key") {
                    throw Object.assign(new Error("quota exceeded; retry in 1h"), { status: 429 });
                }
                return { text: JSON.stringify(generatedContent) };
            },
        },
    }));

    try {
        const content = await generateJobContent({
            title: "Software Engineer",
            company: "Example",
            location: "Bengaluru",
            description_text: "Develop application features, review code, test changes, and troubleshoot defects with the team. ".repeat(5),
            skills: ["JavaScript", "React"],
        }, {
            jobType: "Experienced",
            experience: "2 years",
            category: "Software Engineering",
        });

        assert.deepEqual(attemptedKeys, ["first-test-key", "second-test-key"]);
        assert.equal(content.contentProvider, "gemini");
        assert.equal(content.aiStatus, "ok");
        assert.equal(content.aiAttempts, 2);
    } finally {
        _setGeminiClientFactoryForTests(null);
        _resetForTests();
        if (previousKeys === undefined) delete process.env.GEMINI_API_KEYS;
        else process.env.GEMINI_API_KEYS = previousKeys;
        if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = previousKey;
        if (previousBackupKey === undefined) delete process.env.GEMINI_BACKUP_API_KEY;
        else process.env.GEMINI_BACKUP_API_KEY = previousBackupKey;
        if (previousGroqKey === undefined) delete process.env.GROQ_API_KEY;
        else process.env.GROQ_API_KEY = previousGroqKey;
    }
});

test("compact prompt preserves all source facts and generated sections without a special note", () => {
    const prompt = buildAiUserPrompt({
        title: "Software Engineer",
        company: "Example",
        skills: ["JavaScript", "React"],
        description_text: "Requirements: JavaScript, React, and accessible UI testing.",
    });
    assert.match(prompt, /include every one/i);
    assert.match(prompt, /JavaScript, React/);
    assert.match(prompt, /accessible UI testing/);
    assert.match(prompt, /"benefits"/);
    assert.match(prompt, /"expectedRounds"/);
    assert.match(prompt, /"plan30Days"/);
    assert.doesNotMatch(prompt, /"specialNote"/);
});

test("explicit skills from job data are retained even if the model omits them", () => {
    const normalized = normalizeContent(generatedContent, {
        company: "Example",
        role: "Software Engineer",
        jobType: "Experienced",
        experience: "2 years",
        category: "Software Engineering",
        skills: ["Node.js", "TypeScript"],
    });
    assert.match(normalized.requiredSkills, /Node\.js/);
    assert.match(normalized.requiredSkills, /TypeScript/);
    assert.equal(normalized.specialNote, "");
});
