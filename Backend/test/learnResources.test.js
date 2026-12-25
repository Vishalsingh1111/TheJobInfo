import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import learnRouter from "../Route/Learn.route.js";
import adminLearnRouter from "../Route/AdminLearn.route.js";
import adminLearnPublicRouter from "../Route/AdminLearnPublic.route.js";
import { uploadCheatSheetAssets } from "../Route/AdminLearn.route.js";
import { adminGenerateCheatSheet, adminGenerateRoadmap, adminPublishCheatSheet, adminPublishRoadmap, adminReviewCheatSheet, adminReviewRoadmap, adminSaveRoadmap, getCheatSheet, getCheatSheets, getHome, getLanguageTopics, getRoadmap, getTopic, publishScheduledLearnResources } from "../Controller/Learn.controller.js";
import { CheatSheet, LearnLanguage, Roadmap } from "../Modal/Learn.modal.js";
import Job from "../Modal/Job.modal.js";
import {
    _resetLearnAIForTests,
    _setLearnAIClientFactoryForTests,
    _setLearnAIGroqClientForTests,
    _setLearnAIClientForTests,
    generateCheatSheetDraft,
    generateRoadmapDraft,
} from "../Controller/LearnAI.service.js";

const routePaths = (router) => router.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
const response = () => ({
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
});

test("public Learn routes expose dynamic languages, roadmaps, topics, and cheat sheets", () => {
    const paths = routePaths(learnRouter);
    assert.deepEqual(paths, [
        "/home",
        "/sitemap",
        "/cheat-sheets",
        "/cheat-sheets/:slug",
        "/languages/:slug/topics",
        "/topics/:topic",
        "/roadmaps/:slug",
    ]);
    assert.equal(paths.some((path) => path.includes("article")), false);
});

test("admin Learn routes manage languages, cheat sheets, and reviewed roadmaps", () => {
    const paths = routePaths(adminLearnRouter);
    assert.equal(paths.some((path) => path.includes("articles") || path.includes("rewrite")), false);
    assert.equal(paths.includes("/languages"), true);
    assert.equal(paths.includes("/roadmaps/generate"), true);
    assert.equal(paths.includes("/roadmaps/:id/review"), true);
    assert.equal(paths.includes("/roadmaps/:id/publish"), true);
    assert.equal(paths.includes("/cheat-sheets"), true);
    assert.equal(paths.includes("/cheat-sheets/:id/publish"), true);
    assert.equal(paths.includes("/cheat-sheets/generate"), true);
    assert.equal(paths.includes("/cheat-sheets/:id/review"), true);
    assert.equal(paths.includes("/roadmaps"), true);
    const cheatSheetCreateRoute = adminLearnRouter.stack.find((layer) => layer.route?.path === "/cheat-sheets" && layer.route.methods.post);
    assert.equal(cheatSheetCreateRoute.route.stack.length, 2);
});

test("admin public aliases expose the requested cheatsheets and roadmaps endpoints", () => {
    const paths = routePaths(adminLearnPublicRouter);
    assert.equal(paths.includes("/cheatsheets"), true);
    assert.equal(paths.includes("/cheatsheets/:id"), true);
    assert.equal(paths.includes("/roadmaps/generate"), true);
});

test("admin upload middleware accepts 20 files and rejects unsupported, excess, or over-50-MB files", async () => {
    const app = express();
    app.post("/upload", uploadCheatSheetAssets, (_req, res) => res.sendStatus(204));
    const server = await new Promise((resolve) => {
        const listeningServer = app.listen(0, () => resolve(listeningServer));
    });
    const { port } = server.address();
    try {
        const unsupported = new FormData();
        unsupported.append("assets", new Blob(["not an image"], { type: "text/plain" }), "notes.txt");
        const unsupportedResponse = await fetch(`http://127.0.0.1:${port}/upload`, { method: "POST", body: unsupported });
        assert.equal(unsupportedResponse.status, 400);
        assert.match((await unsupportedResponse.json()).error, /PDF, JPG, or PNG/);

        const maximumFiles = new FormData();
        for (let index = 0; index < 20; index += 1) {
            maximumFiles.append("assets", new Blob(["page"], { type: "image/png" }), `page-${index}.png`);
        }
        const maximumFilesResponse = await fetch(`http://127.0.0.1:${port}/upload`, { method: "POST", body: maximumFiles });
        assert.equal(maximumFilesResponse.status, 204);

        const excessFiles = new FormData();
        for (let index = 0; index < 21; index += 1) {
            excessFiles.append("assets", new Blob(["page"], { type: "image/png" }), `page-${index}.png`);
        }
        const excessFilesResponse = await fetch(`http://127.0.0.1:${port}/upload`, { method: "POST", body: excessFiles });
        assert.equal(excessFilesResponse.status, 400);
        assert.match((await excessFilesResponse.json()).error, /Too many files/);

        const oversized = new FormData();
        oversized.append("assets", new Blob([Buffer.alloc(50 * 1024 * 1024 + 1)], { type: "image/png" }), "large.png");
        const oversizedResponse = await fetch(`http://127.0.0.1:${port}/upload`, { method: "POST", body: oversized });
        assert.equal(oversizedResponse.status, 400);
        assert.match((await oversizedResponse.json()).error, /50 MB or smaller/);
    } finally {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
});

test("resource schemas support dynamic languages, multiple assets, and reviewed AI roadmaps", () => {
    assert.equal(CheatSheet.schema.path("sections").instance, "Array");
    assert.equal(CheatSheet.schema.path("assets").instance, "Array");
    assert.equal(LearnLanguage.schema.path("slug").options.unique, true);
    assert.equal(CheatSheet.schema.path("assetUrl").instance, "String");
    assert.deepEqual(CheatSheet.schema.path("assetType").enumValues, ["", "image", "application/pdf"]);
    assert.equal(CheatSheet.schema.path("status").enumValues.includes("published"), true);
    assert.equal(CheatSheet.schema.path("status").enumValues.includes("scheduled"), true);
    assert.equal(CheatSheet.schema.path("contentPages").instance, "Array");
    assert.equal(Roadmap.schema.path("steps").instance, "Array");
    assert.equal(Roadmap.schema.path("topic").isRequired, true);
    assert.equal(Roadmap.schema.path("reviewStatus").enumValues.includes("approved"), true);
    assert.equal(Roadmap.schema.path("aiGenerated").instance, "Boolean");
});

test("unsupported Learn topics return 404 without querying models", async () => {
    const res = response();
    await getTopic({ params: { topic: "not-a-topic" } }, res);
    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.body, { error: "Topic not found" });
});

test("language topic endpoint returns published topics for the selected language", async () => {
    const originalLanguageFindOne = LearnLanguage.findOne;
    const originalLanguageFind = LearnLanguage.find;
    const originalCheatSheetFind = CheatSheet.find;
    const originalJobFind = Job.find;
    const language = { slug: "go", name: "Go" };
    const sheet = { slug: "go-basics", title: "Go Basics", topic: "go", languageSlug: "go", assets: [] };
    LearnLanguage.findOne = () => ({ lean: async () => language });
    LearnLanguage.find = () => ({ lean: async () => [language] });
    CheatSheet.find = (filter) => {
        assert.deepEqual(filter, {
            status: "published",
            $or: [
                { languageSlug: "go" },
                { language: "go" },
                { languageSlug: { $in: ["", null] }, topic: "go" },
            ],
        });
        return { sort() { return this; }, lean: async () => [sheet] };
    };
    Job.find = () => ({
        sort() { return this; },
        limit() { return this; },
        select() { return this; },
        lean: async () => Array.from({ length: 8 }, (_, index) => ({ _id: `go-job-${index}`, title: "Go Developer" })),
    });
    const res = response();
    try {
        await getLanguageTopics({ params: { slug: "go" } }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.language.name, "Go");
        assert.equal(res.body.topics[0].title, "Go Basics");
        assert.equal(res.body.topics[0].languageName, "Go");
    } finally {
        LearnLanguage.findOne = originalLanguageFindOne;
        LearnLanguage.find = originalLanguageFind;
        CheatSheet.find = originalCheatSheetFind;
        Job.find = originalJobFind;
    }
});

test("public cheat-sheet listing applies language and topic filters independently", async () => {
    const originalFind = CheatSheet.find;
    const originalCountDocuments = CheatSheet.countDocuments;
    const originalLanguageFind = LearnLanguage.find;
    const expectedFilter = {
        status: "published",
        $or: [
            { languageSlug: "java" },
            { language: "java" },
            { languageSlug: { $in: ["", null] }, topic: "java" },
        ],
        title: { $regex: "collections", $options: "i" },
    };
    CheatSheet.find = (filter) => {
        assert.deepEqual(filter, expectedFilter);
        return {
            sort() { return this; },
            skip() { return this; },
            limit() { return this; },
            lean: async () => [],
        };
    };
    CheatSheet.countDocuments = async (filter) => {
        assert.deepEqual(filter, expectedFilter);
        return 0;
    };
    LearnLanguage.find = () => ({ lean: async () => [] });
    const res = response();
    try {
        await getCheatSheets({ query: { language: "java", topic: "collections", page: "1" } }, res);
        assert.equal(res.statusCode, 200);
        assert.deepEqual(res.body.pagination, { page: 1, pageSize: 12, total: 0, pages: 0 });
    } finally {
        CheatSheet.find = originalFind;
        CheatSheet.countDocuments = originalCountDocuments;
        LearnLanguage.find = originalLanguageFind;
    }
});

test("Learn home returns learning resources and current job opportunities", async () => {
    const originalRoadmapFind = Roadmap.find;
    const originalCheatSheetFind = CheatSheet.find;
    const originalLanguageFind = LearnLanguage.find;
    const originalJobFind = Job.find;
    const mockQuery = (result) => ({
        sort() { return this; },
        limit() { return this; },
        select() { return this; },
        lean() { return Promise.resolve(result); },
    });
    Roadmap.find = () => mockQuery([{ slug: "java-roadmap", topic: "java" }]);
    CheatSheet.find = (filter) => {
        assert.deepEqual(filter, { status: "published" });
        return mockQuery([{ slug: "java-cheats", topic: "java", status: "published" }]);
    };
    LearnLanguage.find = () => mockQuery([{ slug: "java", name: "Java" }]);
    Job.find = (filter) => {
        const [activeFilter, relatedFilter] = filter.$and;
        assert.ok(Array.isArray(activeFilter.$or));
        assert.equal(activeFilter.$or.some((condition) => condition.expiresAt?.$gt instanceof Date), true);
        assert.ok(relatedFilter.$or.some((condition) => condition.title?.$regex.includes("java")));
        return mockQuery(Array.from({ length: 8 }, (_, index) => ({
            _id: `job-${index}`,
            slug: `java-developer-${index}`,
            title: "Java Developer",
        })));
    };
    const res = response();
    try {
        await getHome({}, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.roadmaps.length, 1);
        assert.equal(res.body.cheatSheets.length, 1);
        assert.equal(res.body.jobs.length, 8);
        assert.equal(res.body.jobs[0].relevance, "matched");
        assert.equal(res.body.relatedJobCount, 8);
        assert.equal(res.body.languages.find((item) => item.slug === "java").topicCount, 1);
        assert.equal("articles" in res.body, false);
        assert.equal("articleOfTheDay" in res.body, false);
    } finally {
        Roadmap.find = originalRoadmapFind;
        CheatSheet.find = originalCheatSheetFind;
        LearnLanguage.find = originalLanguageFind;
        Job.find = originalJobFind;
    }
});

test("roadmap detail recommends matched jobs and fills the eight-card row", async () => {
    const originalRoadmapFindOne = Roadmap.findOne;
    const originalJobFind = Job.find;
    const roadmap = {
        slug: "python-roadmap",
        title: "Python Developer Roadmap",
        topic: "python",
        phases: [{ title: "Build APIs", topics: ["Flask", "Django"] }],
    };
    const queriedFilters = [];
    Roadmap.findOne = () => ({ lean: async () => roadmap });
    Job.find = (filter) => {
        queriedFilters.push(filter);
        const matchedQuery = queriedFilters.length === 1;
        return {
            sort() { return this; },
            limit() { return this; },
            select() { return this; },
            lean: async () => matchedQuery
                ? Array.from({ length: 6 }, (_, index) => ({ _id: `matched-${index}`, title: "Python role" }))
                : Array.from({ length: 2 }, (_, index) => ({ _id: `more-${index}`, title: "Open role" })),
        };
    };
    const res = response();
    try {
        await getRoadmap({ params: { slug: roadmap.slug } }, res);
        const relatedTerms = queriedFilters[0].$and[1].$or;
        assert.equal(relatedTerms.some((condition) => condition.title?.$regex.includes("python")), true);
        assert.equal(relatedTerms.some((condition) => condition.requiredSkills?.$regex.includes("Django")), true);
        assert.equal(queriedFilters[1]._id.$nin.length, 6);
        assert.equal(res.body.jobs.length, 8);
        assert.equal(res.body.relatedJobCount, 6);
        assert.equal(res.body.jobs[0].relevance, "matched");
        assert.equal(res.body.jobs[7].relevance, "more-openings");
    } finally {
        Roadmap.findOne = originalRoadmapFindOne;
        Job.find = originalJobFind;
    }
});

test("cheat-sheet detail finds jobs from the sheet topic and section skills", async () => {
    const originalCheatSheetFindOne = CheatSheet.findOne;
    const originalLanguageFind = LearnLanguage.find;
    const originalJobFind = Job.find;
    const sheet = {
        slug: "sql-joins",
        title: "SQL Joins",
        topic: "sql",
        languageSlug: "sql",
        status: "published",
        sections: [{ title: "Query patterns", items: ["Window functions"] }],
        assets: [],
    };
    CheatSheet.findOne = () => ({ lean: async () => sheet });
    LearnLanguage.find = () => ({ lean: async () => [] });
    Job.find = (filter) => {
        const terms = filter.$and[1].$or;
        assert.equal(terms.some((condition) => condition.title?.$regex.includes("sql")), true);
        assert.equal(terms.some((condition) => condition.requiredSkills?.$regex.includes("Window functions")), true);
        return {
            sort() { return this; },
            limit() { return this; },
            select() { return this; },
            lean: async () => Array.from({ length: 8 }, (_, index) => ({ _id: `sql-${index}`, title: "SQL role" })),
        };
    };
    const res = response();
    try {
        await getCheatSheet({ params: { slug: sheet.slug, language: "sql" } }, res);
        assert.equal(res.body.jobs.length, 8);
        assert.equal(res.body.relatedJobCount, 8);
    } finally {
        CheatSheet.findOne = originalCheatSheetFindOne;
        LearnLanguage.find = originalLanguageFind;
        Job.find = originalJobFind;
    }
});

test("admin can schedule an approved cheat sheet for future publication", async () => {
    const originalFindById = CheatSheet.findById;
    const cheatSheet = {
        _id: "sheet-id",
        title: "Java Basics",
        slug: "java-basics",
        status: "draft",
        reviewStatus: "approved",
        assets: [{ url: "https://example.test/java.pdf" }],
        sections: [],
        async save() { return this; },
    };
    CheatSheet.findById = async (id) => {
        assert.equal(id, "sheet-id");
        return cheatSheet;
    };
    const res = response();
    try {
        const scheduledAt = new Date(Date.now() + 60_000);
        await adminPublishCheatSheet({ params: { id: "sheet-id" }, body: { scheduledAt: scheduledAt.toISOString() } }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.status, "scheduled");
        assert.equal(res.body.scheduledAt.getTime(), scheduledAt.getTime());
    } finally {
        CheatSheet.findById = originalFindById;
    }
});

test("admin must approve a cheat sheet before it can be published", async () => {
    const originalFindById = CheatSheet.findById;
    const cheatSheet = {
        status: "draft",
        reviewStatus: "pending",
        assets: [{ url: "https://example.test/java.pdf" }],
        async save() { return this; },
    };
    CheatSheet.findById = async () => cheatSheet;
    try {
        const blocked = response();
        await adminPublishCheatSheet({ params: { id: "sheet-id" }, body: {} }, blocked);
        assert.equal(blocked.statusCode, 409);

        const approved = response();
        await adminReviewCheatSheet({
            params: { id: "sheet-id" },
            body: { checklist: { content: true, claims: true, format: true } },
        }, approved);
        assert.equal(approved.statusCode, 200);
        assert.equal(approved.body.status, "review");
        assert.equal(approved.body.reviewStatus, "approved");
    } finally {
        CheatSheet.findById = originalFindById;
    }
});

test("admin can schedule an approved roadmap for future publication", async () => {
    const originalFindById = Roadmap.findById;
    const roadmap = {
        title: "Java roadmap",
        reviewStatus: "approved",
        async save() { return this; },
    };
    Roadmap.findById = async () => roadmap;
    const res = response();
    const scheduledAt = new Date(Date.now() + 60_000);
    try {
        await adminPublishRoadmap({ params: { id: "roadmap-id" }, body: { scheduledAt: scheduledAt.toISOString() } }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.status, "scheduled");
        assert.equal(res.body.scheduledAt.getTime(), scheduledAt.getTime());
    } finally {
        Roadmap.findById = originalFindById;
    }
});

test("admin cannot save a roadmap unless it came from topic-specific AI generation", async () => {
    const res = response();
    await adminSaveRoadmap({
        params: {},
        body: { title: "Test", slug: "test", topic: "Java", summary: "Summary", weeks: 4, steps: [] },
    }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error, "Generate this roadmap with AI before saving it.");
});

test("admin review requires every checklist item and marks the roadmap for review", async () => {
    const originalFindById = Roadmap.findById;
    const roadmap = {
        aiGenerated: true,
        generatedForTopic: "Java",
        topic: "Java",
        status: "draft",
        reviewStatus: "pending",
        async save() { return this; },
    };
    let lookups = 0;
    Roadmap.findById = async () => {
        lookups += 1;
        return roadmap;
    };
    try {
        const incomplete = response();
        await adminReviewRoadmap({ params: { id: "roadmap-id" }, body: { checklist: { content: true } } }, incomplete);
        assert.equal(incomplete.statusCode, 400);
        assert.equal(lookups, 0);

        const approved = response();
        await adminReviewRoadmap({
            params: { id: "roadmap-id" },
            body: { checklist: { content: true, claims: true, links: true } },
            admin: { id: "admin-id" },
        }, approved);
        assert.equal(approved.statusCode, 200);
        assert.equal(approved.body.status, "review");
        assert.equal(approved.body.reviewStatus, "approved");
        assert.equal(approved.body.reviewedBy, "admin-id");
    } finally {
        Roadmap.findById = originalFindById;
    }
});

test("scheduled Learn resources are published when their time arrives", async () => {
    const originalSheetUpdate = CheatSheet.updateMany;
    const originalRoadmapUpdate = Roadmap.updateMany;
    const now = new Date("2030-01-02T03:04:00.000Z");
    const expectedFilter = { status: "scheduled", scheduledAt: { $lte: now } };
    const expectedUpdate = { $set: { status: "published", publishedAt: now }, $unset: { scheduledAt: 1 } };
    CheatSheet.updateMany = async (filter, update) => {
        assert.deepEqual(filter, expectedFilter);
        assert.deepEqual(update, expectedUpdate);
        return { modifiedCount: 2 };
    };
    Roadmap.updateMany = async (filter, update) => {
        assert.deepEqual(filter, expectedFilter);
        assert.deepEqual(update, expectedUpdate);
        return { modifiedCount: 1 };
    };
    try {
        assert.equal(await publishScheduledLearnResources(now), 3);
    } finally {
        CheatSheet.updateMany = originalSheetUpdate;
        Roadmap.updateMany = originalRoadmapUpdate;
    }
});

test("AI roadmap generation returns validated content using the requested topic", async () => {
    const originalApiKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    const generated = {
        title: "Go Foundations",
        summary: "Build practical Go programming skills.",
        weeks: 8,
        steps: [1, 2, 3, 4, 5].map((number) => ({
            title: `Step ${number}`,
            weekLabel: `Week ${number}`,
            description: `Learn Go concept ${number}.`,
            items: [`Practice concept ${number}`, `Review concept ${number}`, `Apply concept ${number}`],
            project: `Build a small Go exercise ${number}.`,
        })),
    };
    let request;
    _setLearnAIClientForTests({
        models: {
            generateContent: async (options) => {
                request = options;
                return { text: JSON.stringify(generated) };
            },
        },
    });
    try {
        const draft = await generateRoadmapDraft("Go");
        assert.equal(draft.title, generated.title);
        assert.equal(draft.steps.length, 5);
        assert.equal(draft.steps[0].cheatSheetSlug, "");
        assert.match(request.contents, /Go/);
        assert.equal(request.config.responseMimeType, "application/json");
    } finally {
        _resetLearnAIForTests();
        if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = originalApiKey;
    }
});

test("AI roadmap generation makes one Gemini request before the Groq fallback", async () => {
    const envKeys = ["GEMINI_API_KEY", "GEMINI_API_KEYS", "GEMINI_BACKUP_API_KEY", "GEMINI_MODEL", "GEMINI_FALLBACK_MODELS", "GROQ_API_KEY"];
    const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_BACKUP_API_KEY;
    process.env.GEMINI_MODEL = "primary-test-model";
    process.env.GROQ_API_KEY = "groq-test-key";
    const generated = {
        title: "Go Foundations",
        summary: "Build practical Go programming skills.",
        weeks: 8,
        steps: [1, 2, 3, 4, 5].map((number) => ({
            title: `Step ${number}`,
            weekLabel: `Week ${number}`,
            description: `Learn Go concept ${number}.`,
            items: [`Practice concept ${number}`, `Review concept ${number}`, `Apply concept ${number}`],
            project: `Build a small Go exercise ${number}.`,
        })),
    };
    const requests = [];
    _setLearnAIClientFactoryForTests(() => ({
        models: {
            generateContent: async (options) => {
                requests.push(options);
                return { text: JSON.stringify({ title: "Incomplete draft" }) };
            },
        },
    }));
    let groqAttempts = 0;
    _setLearnAIGroqClientForTests({
        chat: {
            completions: {
                create: async () => {
                    groqAttempts += 1;
                    return { choices: [{ message: { content: JSON.stringify(generated) } }] };
                },
            },
        },
    });

    try {
        const draft = await generateRoadmapDraft("Go");
        assert.equal(draft.title, generated.title);
        assert.equal(requests.length, 1);
        assert.match(requests[0].contents, /Go/);
        assert.equal(groqAttempts, 1);
    } finally {
        _resetLearnAIForTests();
        for (const key of envKeys) {
            if (previousEnv[key] === undefined) delete process.env[key];
            else process.env[key] = previousEnv[key];
        }
    }
});

test("AI roadmap generation uses Groq when the Gemini provider fails", async () => {
    const envKeys = ["GEMINI_API_KEY", "GEMINI_API_KEYS", "GEMINI_BACKUP_API_KEY", "GEMINI_MODEL", "GROQ_API_KEY"];
    const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_BACKUP_API_KEY;
    process.env.GEMINI_MODEL = "primary-test-model";
    process.env.GROQ_API_KEY = "groq-test-key";
    const generated = {
        title: "Go Foundations",
        summary: "Build practical Go programming skills.",
        weeks: 8,
        steps: [1, 2, 3, 4, 5].map((number) => ({
            title: `Step ${number}`,
            weekLabel: `Week ${number}`,
            description: `Learn Go concept ${number}.`,
            items: [`Practice concept ${number}`, `Review concept ${number}`, `Apply concept ${number}`],
            project: `Build a small Go exercise ${number}.`,
        })),
    };
    let geminiRequests = 0;
    _setLearnAIClientFactoryForTests(() => ({
        models: {
            generateContent: async () => {
                geminiRequests += 1;
                throw Object.assign(new Error("model unavailable"), { status: 404 });
            },
        },
    }));
    let groqAttempts = 0;
    _setLearnAIGroqClientForTests({
        chat: {
            completions: {
                create: async () => {
                    groqAttempts += 1;
                    return { choices: [{ message: { content: JSON.stringify(generated) } }] };
                },
            },
        },
    });

    try {
        const draft = await generateRoadmapDraft("Go");
        assert.equal(draft.title, generated.title);
        assert.equal(geminiRequests, 1);
        assert.equal(groqAttempts, 1);
    } finally {
        _resetLearnAIForTests();
        for (const key of envKeys) {
            if (previousEnv[key] === undefined) delete process.env[key];
            else process.env[key] = previousEnv[key];
        }
    }
});

test("roadmap generation preserves the requested duration and enforces the daily cap", async () => {
    const envKeys = ["GEMINI_API_KEY", "GEMINI_API_KEYS", "GEMINI_BACKUP_API_KEY", "GROQ_API_KEY", "LEARN_AI_MAX_PER_DAY"];
    const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_BACKUP_API_KEY;
    delete process.env.GROQ_API_KEY;
    process.env.LEARN_AI_MAX_PER_DAY = "1";
    const generated = {
        title: "Java Foundations",
        summary: "Build Java fundamentals with practice.",
        weeks: 12,
        steps: Array.from({ length: 6 }, (_, index) => ({
            title: `Phase ${index + 1}`,
            weekLabel: `Week ${index + 1}`,
            description: `Practice Java phase ${index + 1}.`,
            items: ["Read concepts", "Write code", "Review results"],
            project: `Create a small Java project ${index + 1}.`,
        })),
    };
    let requests = 0;
    _setLearnAIClientForTests({
        models: {
            generateContent: async () => {
                requests += 1;
                return { text: JSON.stringify(generated) };
            },
        },
    });

    try {
        const draft = await generateRoadmapDraft("Java", { weeks: 12, phaseCount: 6 });
        assert.deepEqual(draft.steps.map((step) => step.weekLabel), [
            "Week 1 to 2",
            "Week 3 to 4",
            "Week 5 to 6",
            "Week 7 to 8",
            "Week 9 to 10",
            "Week 11 to 12",
        ]);
        await assert.rejects(generateRoadmapDraft("Java", { weeks: 12, phaseCount: 6 }), { status: 429 });
        assert.equal(requests, 1);
    } finally {
        _resetLearnAIForTests();
        for (const key of envKeys) {
            if (previousEnv[key] === undefined) delete process.env[key];
            else process.env[key] = previousEnv[key];
        }
    }
});

test("admin Generate returns a draft without publishing it", async () => {
    const envKeys = ["GEMINI_API_KEY", "GEMINI_API_KEYS", "GEMINI_BACKUP_API_KEY", "GROQ_API_KEY"];
    const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_BACKUP_API_KEY;
    delete process.env.GROQ_API_KEY;
    const generated = {
        title: "SQL Foundations",
        summary: "Build core SQL skills with focused practice.",
        weeks: 8,
        steps: Array.from({ length: 5 }, (_, index) => ({
            title: `Phase ${index + 1}`,
            weekLabel: `Week ${index + 1}`,
            description: `Practice SQL phase ${index + 1}.`,
            items: ["Read concepts", "Write queries", "Review results"],
            project: `Create a small SQL exercise ${index + 1}.`,
        })),
    };
    let receivedPrompt = "";
    _setLearnAIClientForTests({
        models: { generateContent: async (request) => { receivedPrompt = request.contents; return { text: JSON.stringify(generated) }; } },
    });
    const res = response();
    try {
        await adminGenerateRoadmap({ body: { topic: "SQL", prompt: "Focus on hands-on projects for beginners." } }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.status, "draft");
        assert.equal(res.body.aiGenerated, true);
        assert.equal("publishedAt" in res.body, false);
        assert.equal(res.body.phases.length, 5);
        assert.match(receivedPrompt, /Focus on hands-on projects for beginners/);
        assert.match(receivedPrompt, /exactly 5 sequential phases/);
    } finally {
        _resetLearnAIForTests();
        for (const key of envKeys) {
            if (previousEnv[key] === undefined) delete process.env[key];
            else process.env[key] = previousEnv[key];
        }
    }
});

test("AI cheat-sheet generation returns validated content pages as a private draft", async () => {
    const envKeys = ["GEMINI_API_KEY", "GEMINI_API_KEYS", "GEMINI_BACKUP_API_KEY", "GROQ_API_KEY"];
    const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    process.env.GEMINI_API_KEY = "test-key";
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_BACKUP_API_KEY;
    delete process.env.GROQ_API_KEY;
    const generated = {
        title: "Java Basics",
        summary: "A focused guide to Java fundamentals.",
        pages: Array.from({ length: 3 }, (_, pageIndex) => ({
            heading: `Java concept ${pageIndex + 1}`,
            subheading: "Build a practical understanding",
            sections: [
                { heading: "Definition", paragraphs: ["A clear explanation."], bullets: [], definition: { term: "Concept", explanation: "A precise definition." }, example: {} },
                { heading: "Practice", paragraphs: [], bullets: ["Try the idea in a small program."], definition: {}, example: { title: "Simple example", code: "int value = 1;", explanation: "This initializes a value." } },
            ],
        })),
    };
    const receivedPrompts = [];
    _setLearnAIClientForTests({
        models: { generateContent: async (request) => { receivedPrompts.push(request.contents); return { text: JSON.stringify(generated) }; } },
    });
    const res = response();
    try {
        const draft = await generateCheatSheetDraft({ topic: "Java basics", language: "Java", pageCount: 3, prompt: "Explain interfaces with short examples." });
        assert.equal(draft.contentPages.length, 3);
        assert.equal(draft.contentPages[0].sections[0].definition.term, "Concept");
        assert.match(receivedPrompts[0], /Explain interfaces with short examples/);
        assert.match(receivedPrompts[0], /exactly 3 interior content pages/);
        await adminGenerateCheatSheet({ body: { topic: "Java basics", language: "Java", languageSlug: "java", pageCount: 3, prompt: "Focus on useful practice tasks." } }, res);
        assert.equal(res.body.status, "draft");
        assert.equal(res.body.aiGenerated, true);
        assert.equal(res.body.topic, "java");
        assert.equal(res.body.generatedForTopic, "Java basics");
        assert.equal(res.body.contentPages.length, 3);
        assert.match(receivedPrompts[1], /Focus on useful practice tasks/);
    } finally {
        _resetLearnAIForTests();
        for (const key of envKeys) {
            if (previousEnv[key] === undefined) delete process.env[key];
            else process.env[key] = previousEnv[key];
        }
    }
});
