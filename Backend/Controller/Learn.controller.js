import Job from "../Modal/Job.modal.js";
import cloudinary from "../config/cloudinary.config.js";
import { PDFDocument } from "pdf-lib";
import { CheatSheet, LearnLanguage, Roadmap } from "../Modal/Learn.modal.js";
import { generateCheatSheetDraft, generateRoadmapDraft } from "./LearnAI.service.js";

export const LEARN_TOPICS = ["java", "python", "sql", "dsa", "react", "hr"];
const published = { status: "published" };
const slugify = (value) => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function isValidTopic(topic) {
    return LEARN_TOPICS.includes(topic);
}

function resourceError(res, error, action) {
    console.error(`Could not ${action}:`, error);
    return res.status(500).json({ error: `Could not ${action}` });
}

function uploadLearnAsset(file) {
    const resourceType = file.mimetype === "application/pdf" ? "raw" : "image";
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: "learn_resources", resource_type: resourceType, unique_filename: true },
            (error, result) => {
                if (error) return reject(error);
                if (!result?.secure_url || !result.public_id) return reject(new Error("Learn resource upload returned no public file."));
                resolve({
                    url: result.secure_url,
                    type: file.mimetype === "application/pdf" ? "application/pdf" : "image",
                    publicId: result.public_id,
                    originalName: String(file.originalname || "").split(/[\\/]/).pop().slice(0, 120),
                });
            },
        );
        stream.end(file.buffer);
    });
}

async function createImagesPdf(files) {
    const pdf = await PDFDocument.create();
    for (const file of files) {
        const image = file.mimetype === "image/png"
            ? await pdf.embedPng(file.buffer)
            : await pdf.embedJpg(file.buffer);
        const scale = Math.min(612 / image.width, 792 / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        const page = pdf.addPage([612, 792]);
        page.drawImage(image, {
            x: (612 - width) / 2,
            y: (792 - height) / 2,
            width,
            height,
        });
    }
    return pdf.save();
}

async function removeLearnAsset(publicId, assetType) {
    if (!publicId) return;
    await cloudinary.uploader.destroy(publicId, {
        resource_type: assetType === "application/pdf" ? "raw" : "image",
    });
}

function languageSlugForSheet(sheet) {
    return sheet.language || sheet.languageSlug || sheet.topic || "";
}

function languageNameFromSlug(slug) {
    return String(slug || "").split("-").map((part) => part ? `${part[0].toUpperCase()}${part.slice(1)}` : "").join(" ");
}

function hasCheatSheetContent(sheet) {
    return Boolean(
        (Array.isArray(sheet.assets) && sheet.assets.length) ||
        (Array.isArray(sheet.pages) && sheet.pages.length) ||
        (Array.isArray(sheet.contentPages) && sheet.contentPages.length) ||
        sheet.assetUrl ||
        sheet.pdfUrl ||
        (Array.isArray(sheet.sections) && sheet.sections.length),
    );
}

function publicCheatSheet(sheet, languages = []) {
    const languageSlug = languageSlugForSheet(sheet);
    const savedAssets = Array.isArray(sheet.assets) ? sheet.assets : [];
    const assets = savedAssets.length ? savedAssets : sheet.assetUrl || sheet.pdfUrl ? [{
        url: sheet.assetUrl || sheet.pdfUrl,
        type: sheet.assetType || (sheet.pdfUrl ? "application/pdf" : "image"),
        publicId: sheet.assetPublicId || "",
        originalName: "",
    }] : [];
    const language = languages.find((item) => item.slug === languageSlug);
    return {
        ...sheet,
        languageSlug,
        language: languageSlug,
        languageName: language?.name || languageNameFromSlug(languageSlug),
        assets,
        pages: sheet.pages?.length ? sheet.pages : assets.filter((asset) => asset.type === "image").map((asset) => asset.url),
        pageCount: sheet.contentPages?.length
            ? sheet.contentPages.length + 2
            : sheet.pageCount || assets.filter((asset) => asset.type === "image").length || assets.length || 0,
        thumbnailUrl: sheet.thumbnailUrl || assets[0]?.url || "",
    };
}

function mergeLanguages(savedLanguages, sheets) {
    const languages = new Map(savedLanguages.map((language) => [language.slug, language]));
    sheets.forEach((sheet) => {
        const slug = languageSlugForSheet(sheet);
        if (slug && !languages.has(slug)) languages.set(slug, { slug, name: languageNameFromSlug(slug) });
    });
    return [...languages.values()].sort((first, second) =>
        (first.order ?? Number.MAX_SAFE_INTEGER) - (second.order ?? Number.MAX_SAFE_INTEGER) ||
        first.name.localeCompare(second.name),
    );
}

function languageSheetFilter(languageSlug) {
    return {
        $or: [
            { languageSlug },
            { language: languageSlug },
            { languageSlug: { $in: ["", null] }, topic: languageSlug },
        ],
    };
}

function languageReferenceFilter(languageSlug) {
    return {
        $or: [
            { language: languageSlug },
            { languageSlug },
            { languageSlug: { $in: ["", null] }, topic: languageSlug },
        ],
    };
}

function currentJobsFilter() {
    return {
        $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: null },
            { expiresAt: { $gt: new Date() } },
        ],
    };
}

function roadmapJobTerms(roadmap = {}) {
    const phases = [
        ...(Array.isArray(roadmap.phases) ? roadmap.phases : []),
        ...(Array.isArray(roadmap.steps) ? roadmap.steps : []),
    ];
    return [
        roadmap.topic,
        roadmap.title,
        ...(Array.isArray(roadmap.skills) ? roadmap.skills : []),
        ...phases.flatMap((phase) => [
            phase.title,
            ...(Array.isArray(phase.topics) ? phase.topics : Array.isArray(phase.items) ? phase.items : []),
        ]),
    ];
}

function cheatSheetJobTerms(sheet = {}) {
    return [
        sheet.topic,
        sheet.language,
        sheet.languageSlug,
        sheet.languageName,
        sheet.title,
        ...(Array.isArray(sheet.skills) ? sheet.skills : []),
        ...(Array.isArray(sheet.tags) ? sheet.tags : []),
        ...(Array.isArray(sheet.sections) ? sheet.sections : []).flatMap((section) => [
            section.title,
            ...(Array.isArray(section.items) ? section.items : []),
        ]),
    ];
}

function uniqueJobTerms(values) {
    return [...new Set(values
        .filter((value) => typeof value === "string")
        .map((value) => value.replace(/\s+/g, " ").trim())
        .filter((value) => (value.length >= 3 || ["ai", "c#", "c++", "go", "hr"].includes(value.toLowerCase())) && value.length <= 80))]
        .slice(0, 24);
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findLearningJobs(values, limit = 8) {
    const terms = uniqueJobTerms(values);
    const fields = ["title", "requiredSkills"];
    const related = terms.length
        ? await Job.find({
            $and: [
                currentJobsFilter(),
                { $or: terms.flatMap((term) => fields.map((field) => ({
                    [field]: { $regex: `(^|[^a-z0-9])${escapeRegex(term)}($|[^a-z0-9])`, $options: "i" },
                }))) },
            ],
        }).sort({ postedAt: -1, createdAt: -1 }).limit(limit)
            .select("title company location city level slug jobType experience requiredSkills")
            .lean()
        : [];
    const matched = related.map((job) => ({ ...job, relevance: "matched" }));
    if (matched.length >= limit) return { jobs: matched, relatedJobCount: matched.length };

    const fallbackFilter = currentJobsFilter();
    const matchedIds = matched.map((job) => job._id).filter(Boolean);
    if (matchedIds.length) fallbackFilter._id = { $nin: matchedIds };
    const additional = await Job.find(fallbackFilter).sort({ postedAt: -1, createdAt: -1 })
        .limit(limit - matched.length)
        .select("title company location city level slug jobType experience requiredSkills")
        .lean();
    return {
        jobs: [...matched, ...additional.map((job) => ({ ...job, relevance: "more-openings" }))],
        relatedJobCount: matched.length,
    };
}

export async function getHome(_req, res) {
    try {
        const [roadmaps, cheatSheets, savedLanguages] = await Promise.all([
            Roadmap.find(published).sort({ weeks: 1 }).lean(),
            CheatSheet.find(published).sort({ publishedAt: -1, updatedAt: -1 }).lean(),
            LearnLanguage.find().sort({ order: 1, name: 1 }).lean(),
        ]);
        const learningJobs = await findLearningJobs([
            ...roadmaps.slice(0, 8).map((roadmap) => roadmap.topic),
            ...cheatSheets.slice(0, 12).map((sheet) => sheet.topic || sheet.languageSlug || sheet.language),
            ...roadmaps.slice(0, 8).map((roadmap) => roadmap.title),
            ...cheatSheets.slice(0, 12).map((sheet) => sheet.title),
            ...roadmaps.slice(0, 8).flatMap(roadmapJobTerms),
            ...cheatSheets.slice(0, 12).flatMap(cheatSheetJobTerms),
        ]);
        const languages = mergeLanguages(savedLanguages, cheatSheets).map((language) => ({
            ...language,
            topicCount: cheatSheets.filter((sheet) => languageSlugForSheet(sheet) === language.slug).length,
        }));
        return res.json({
            languages,
            roadmaps,
            cheatSheets: cheatSheets.slice(0, 12).map((sheet) => publicCheatSheet(sheet, languages)),
            jobs: learningJobs.jobs,
            relatedJobCount: learningJobs.relatedJobCount,
            totals: {
                roadmaps: roadmaps.length,
                cheatSheets: cheatSheets.length,
            },
            adsEnabled: process.env.LEARN_ADS_ENABLED === "true",
        });
    } catch (error) {
        return resourceError(res, error, "load Learn resources");
    }
}

export async function getLanguages(_req, res) {
    try {
        const [savedLanguages, sheets] = await Promise.all([
            LearnLanguage.find().sort({ order: 1, name: 1 }).lean(),
            CheatSheet.find(published).select("language languageSlug topic").lean(),
        ]);
        const languages = mergeLanguages(savedLanguages, sheets).map((language) => ({
            ...language,
            symbol: language.symbol || language.name.slice(0, 2),
            topicCount: sheets.filter((sheet) => languageSlugForSheet(sheet) === language.slug).length,
        }));
        return res.json({ languages });
    } catch (error) {
        return resourceError(res, error, "load Learn languages");
    }
}

export async function getCheatSheets(req, res) {
    const filter = { ...published };
    const languageSlug = String(req.query.language || "").trim().toLowerCase();
    if (languageSlug) Object.assign(filter, languageSheetFilter(languageSlug));
    const topic = String(req.query.topic || "").trim().toLowerCase();
    if (topic && topic !== languageSlug) filter.title = { $regex: topic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = 12;
    try {
        const [cheatSheets, total, savedLanguages] = await Promise.all([
            CheatSheet.find(filter).sort({ order: 1, publishedAt: -1, updatedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
            CheatSheet.countDocuments(filter),
            LearnLanguage.find().lean(),
        ]);
        return res.json({
            cheatSheets: cheatSheets.map((sheet) => publicCheatSheet(sheet, savedLanguages)),
            pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
        });
    } catch (error) {
        return resourceError(res, error, "load cheat sheets");
    }
}

export async function getLanguageTopics(req, res) {
    const languageSlug = String(req.params.slug || "").trim().toLowerCase();
    try {
        const [language, savedLanguages, sheets] = await Promise.all([
            LearnLanguage.findOne({ slug: languageSlug }).lean(),
            LearnLanguage.find().lean(),
            CheatSheet.find({ ...published, ...languageSheetFilter(languageSlug) }).sort({ title: 1 }).lean(),
        ]);
        const languages = mergeLanguages(savedLanguages, sheets);
        const resolvedLanguage = language || languages.find((item) => item.slug === languageSlug);
        if (!resolvedLanguage) return res.status(404).json({ error: "Language not found" });
        const learningJobs = await findLearningJobs([
            languageSlug,
            resolvedLanguage.name,
            ...sheets.flatMap(cheatSheetJobTerms),
        ]);
        return res.json({
            language: resolvedLanguage,
            topics: sheets.map((sheet) => publicCheatSheet(sheet, languages)),
            jobs: learningJobs.jobs,
            relatedJobCount: learningJobs.relatedJobCount,
        });
    } catch (error) {
        return resourceError(res, error, "load language topics");
    }
}

export async function getCheatSheet(req, res) {
    try {
        const filter = { ...published, slug: req.params.slug };
        if (req.params.language) Object.assign(filter, languageSheetFilter(String(req.params.language).toLowerCase()));
        const [cheatSheet, languages] = await Promise.all([
            CheatSheet.findOne(filter).lean(),
            LearnLanguage.find().lean(),
        ]);
        if (!cheatSheet) return res.status(404).json({ error: "Cheat sheet not found" });
        const learningJobs = await findLearningJobs(cheatSheetJobTerms({
            ...cheatSheet,
            languageName: languages.find((item) => item.slug === languageSlugForSheet(cheatSheet))?.name,
        }));
        return res.json({
            ...publicCheatSheet(cheatSheet, languages),
            jobs: learningJobs.jobs,
            relatedJobCount: learningJobs.relatedJobCount,
        });
    } catch (error) {
        return resourceError(res, error, "load cheat sheet");
    }
}

export async function getRoadmaps(_req, res) {
    try {
        const roadmaps = await Roadmap.find(published).sort({ weeks: 1, updatedAt: -1 }).lean();
        return res.json({ roadmaps });
    } catch (error) {
        return resourceError(res, error, "load roadmaps");
    }
}

export async function getTopic(req, res) {
    if (!isValidTopic(req.params.topic)) return res.status(404).json({ error: "Topic not found" });
    try {
        const [cheatSheets, roadmaps] = await Promise.all([
            CheatSheet.find({ ...published, topic: req.params.topic }).sort({ publishedAt: -1 }).lean(),
            Roadmap.find({ ...published, topic: req.params.topic }).sort({ weeks: 1 }).lean(),
        ]);
        const learningJobs = await findLearningJobs([
            req.params.topic,
            ...cheatSheets.flatMap(cheatSheetJobTerms),
            ...roadmaps.flatMap(roadmapJobTerms),
        ]);
        return res.json({
            topic: req.params.topic,
            cheatSheets,
            roadmaps,
            jobs: learningJobs.jobs,
            relatedJobCount: learningJobs.relatedJobCount,
        });
    } catch (error) {
        return resourceError(res, error, "load Learn topic");
    }
}

export async function getRoadmap(req, res) {
    try {
        const roadmap = await Roadmap.findOne({ ...published, slug: req.params.slug }).lean();
        if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
        const learningJobs = await findLearningJobs(roadmapJobTerms(roadmap));
        return res.json({
            ...roadmap,
            jobs: learningJobs.jobs,
            relatedJobCount: learningJobs.relatedJobCount,
        });
    } catch (error) {
        return resourceError(res, error, "load roadmap");
    }
}

export async function getLearnSitemap(_req, res) {
    try {
        const [cheatSheets, roadmaps, savedLanguages] = await Promise.all([
            CheatSheet.find({ ...published, isDemo: false }).select("slug topic languageSlug updatedAt publishedAt").lean(),
            Roadmap.find({ ...published, isDemo: false }).select("slug topic updatedAt").lean(),
            LearnLanguage.find().select("slug name").lean(),
        ]);
        const publishedLanguageSlugs = new Set(cheatSheets.map(languageSlugForSheet));
        const languages = mergeLanguages(savedLanguages, cheatSheets).filter((language) => publishedLanguageSlugs.has(language.slug));
        return res.json({
            cheatSheets,
            roadmaps,
            languages,
            topics: [...new Set([...cheatSheets, ...roadmaps].map((resource) => resource.topic).filter(isValidTopic))],
        });
    } catch (error) {
        return resourceError(res, error, "load Learn sitemap");
    }
}

export async function adminListCheatSheets(_req, res) {
    try {
        return res.json(await CheatSheet.find().sort({ updatedAt: -1 }).lean());
    } catch (error) {
        return resourceError(res, error, "load admin cheat sheets");
    }
}

export async function adminListLanguages(_req, res) {
    try {
        const [languages, existingSheets] = await Promise.all([
            LearnLanguage.find().sort({ name: 1 }).lean(),
            CheatSheet.find().select("topic languageSlug").lean(),
        ]);
        return res.json(mergeLanguages(languages, existingSheets));
    } catch (error) {
        return resourceError(res, error, "load Learn languages");
    }
}

export async function adminCreateLanguage(req, res) {
    const name = String(req.body.name || "").trim();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (!name || name.length > 80 || !slug) return res.status(400).json({ error: "Enter a valid language name (up to 80 characters)." });
    try {
        const existingLanguage = await LearnLanguage.findOne({ slug }).lean();
        const legacyLanguage = await CheatSheet.exists({ topic: slug, languageSlug: { $in: ["", null] } });
        if (existingLanguage || legacyLanguage) return res.status(409).json({ error: "That language already exists." });
        const language = await LearnLanguage.create({
            name,
            slug,
            symbol: String(req.body.symbol || name.slice(0, 2)).trim().slice(0, 8),
            order: Number.isInteger(Number(req.body.order)) ? Number(req.body.order) : 0,
        });
        return res.status(201).json(language);
    } catch (error) {
        return res.status(error.code === 11000 ? 409 : 400).json({ error: error.message });
    }
}

export async function adminUpdateLanguage(req, res) {
    const name = String(req.body.name || "").trim();
    const slug = slugify(name);
    if (!name || name.length > 80 || !slug) return res.status(400).json({ error: "Enter a valid language name (up to 80 characters)." });
    try {
        const language = await LearnLanguage.findById(req.params.id);
        if (!language) return res.status(404).json({ error: "Language not found." });
        const duplicate = await LearnLanguage.exists({ slug, _id: { $ne: language._id } });
        if (duplicate) return res.status(409).json({ error: "That language already exists." });
        const previousSlug = language.slug;
        language.name = name;
        language.slug = slug;
        language.symbol = String(req.body.symbol || name.slice(0, 2)).trim().slice(0, 8);
        language.order = Number.isInteger(Number(req.body.order)) ? Number(req.body.order) : language.order;
        await language.save();
        if (previousSlug !== slug) {
            await CheatSheet.updateMany(languageReferenceFilter(previousSlug), {
                $set: { language: slug, languageSlug: slug, topic: slug },
            });
        }
        return res.json(language);
    } catch (error) {
        return res.status(error.code === 11000 ? 409 : 400).json({ error: error.message });
    }
}

export async function adminDeleteLanguage(req, res) {
    try {
        const language = await LearnLanguage.findById(req.params.id);
        if (!language) return res.status(404).json({ error: "Language not found." });
        const hasSheets = await CheatSheet.exists(languageReferenceFilter(language.slug));
        if (hasSheets) return res.status(409).json({ error: "Delete or move this language's cheat sheets before deleting the language." });
        await language.deleteOne();
        return res.json({ deleted: true });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}

export async function adminSaveCheatSheet(req, res) {
    const uploadedAssets = [];
    try {
        const { id } = req.params;
        const values = { ...req.body };
        const languageSlug = String(values.languageSlug || "").trim().toLowerCase();
        if (!languageSlug) return res.status(400).json({ error: "Choose a language for this topic." });
        const [language, legacyLanguage] = await Promise.all([
            LearnLanguage.findOne({ slug: languageSlug }).lean(),
            CheatSheet.exists({ topic: languageSlug, languageSlug: { $in: ["", null] } }),
        ]);
        if (!language && !legacyLanguage) return res.status(400).json({ error: "Choose a language created in Learn resources." });
        values.languageSlug = languageSlug;
        values.language = languageSlug;
        values.topic = languageSlug;
        if (typeof values.sections === "string") {
            try {
                values.sections = JSON.parse(values.sections);
            } catch {
                return res.status(400).json({ error: "Cheat sheet sections must be valid JSON." });
            }
        }
        if (typeof values.contentPages === "string") {
            try {
                values.contentPages = JSON.parse(values.contentPages);
            } catch {
                return res.status(400).json({ error: "Generated cheat sheet pages must be valid JSON." });
            }
        }
        if (values.contentPages?.length) {
            if (values.aiGenerated !== true && values.aiGenerated !== "true") {
                return res.status(400).json({ error: "Generate cheat sheet pages with AI before saving them." });
            }
            if (!values.generatedForTopic || values.generatedForTopic !== values.aiTopic) {
                return res.status(400).json({ error: "Regenerate cheat sheet content after changing its topic." });
            }
            if (!Array.isArray(values.contentPages) || values.contentPages.length < 3 || values.contentPages.length > 10 ||
                values.contentPages.some((page) => !page.heading || !Array.isArray(page.sections) || page.sections.length < 2)) {
                return res.status(400).json({ error: "Cheat sheet content must contain 3 to 10 pages with at least 2 sections each." });
            }
            values.pageCount = values.contentPages.length + 2;
        }
        let removedAssetIds = [];
        if (typeof values.removedAssetIds === "string") {
            try {
                removedAssetIds = JSON.parse(values.removedAssetIds);
            } catch {
                return res.status(400).json({ error: "Removed asset IDs must be valid JSON." });
            }
        }
        if (!Array.isArray(removedAssetIds)) return res.status(400).json({ error: "Removed asset IDs must be an array." });
        delete values.removedAssetIds;
        const existing = id ? await CheatSheet.findById(id) : null;
        if (id && !existing) return res.status(404).json({ error: "Cheat sheet not found" });
        const currentAssets = existing ? publicCheatSheet(existing.toObject()).assets : [];
        const removedAssets = currentAssets.filter((asset) => removedAssetIds.includes(String(asset._id)));
        const assets = currentAssets.filter((asset) => !removedAssetIds.includes(String(asset._id)));
        const files = req.files || [];
        if (files.length > 10 || files.reduce((total, file) => total + file.size, 0) > 20 * 1024 * 1024) {
            return res.status(400).json({ error: "Upload one PDF or up to 10 images with a 20 MB total size limit." });
        }
        const pdfFiles = files.filter((file) => file.mimetype === "application/pdf");
        const imageFiles = files.filter((file) => file.mimetype.startsWith("image/"));
        if (files.length && (pdfFiles.length && (pdfFiles.length !== 1 || files.length !== 1) || imageFiles.length !== files.length)) {
            return res.status(400).json({ error: "Upload either one PDF or up to 10 JPG/PNG images, not a mixture." });
        }
        if (files.length && assets.length) {
            return res.status(400).json({ error: "Remove the existing files before uploading a replacement set." });
        }
        if (pdfFiles.length) {
            const pdfInfo = await PDFDocument.load(pdfFiles[0].buffer);
            const uploadedPdf = await uploadLearnAsset(pdfFiles[0]);
            uploadedAssets.push(uploadedPdf);
            assets.push(uploadedPdf);
            values.pdfUrl = uploadedPdf.url;
            values.kind = "pdf";
            values.pages = [];
            values.pageCount = pdfInfo.getPageCount();
            values.thumbnailUrl = uploadedPdf.url;
        } else if (imageFiles.length) {
            const imageAssets = [];
            for (const file of imageFiles) {
                const asset = await uploadLearnAsset(file);
                uploadedAssets.push(asset);
                imageAssets.push(asset);
            }
            const mergedPdf = await createImagesPdf(imageFiles);
            const uploadedPdf = await uploadLearnAsset({
                buffer: Buffer.from(mergedPdf),
                mimetype: "application/pdf",
                originalname: "learn-resource.pdf",
            });
            uploadedAssets.push(uploadedPdf);
            assets.push(uploadedPdf, ...imageAssets);
            values.pdfUrl = uploadedPdf.url;
            values.kind = "images";
            values.pages = imageAssets.map((asset) => asset.url);
            values.pageCount = imageAssets.length;
            values.thumbnailUrl = imageAssets[0]?.url || "";
        } else if (assets.length) {
            const imageAssets = assets.filter((asset) => asset.type === "image");
            values.kind = imageAssets.length ? "images" : "pdf";
            values.pages = imageAssets.map((asset) => asset.url);
            values.pageCount = imageAssets.length || Number(values.pageCount) || 0;
            values.thumbnailUrl = imageAssets[0]?.url || assets[0]?.url || "";
            values.pdfUrl = assets.find((asset) => asset.type === "application/pdf")?.url || values.pdfUrl || "";
        }
        values.assets = assets;
        const firstAsset = assets[0];
        values.assetUrl = firstAsset?.url || "";
        values.assetType = firstAsset?.type || "";
        values.assetPublicId = firstAsset?.publicId || "";
        if (files.length === 0 && removedAssets.length && assets.length === 0) {
            values.pdfUrl = "";
            values.pages = [];
            values.pageCount = 0;
            values.thumbnailUrl = "";
            values.kind = "pdf";
        }
        if (values.description === undefined) values.description = values.summary || "";
        if (values.status === "published" && !hasCheatSheetContent(values)) {
            throw new Error("Add a file or text section before publishing this cheat sheet.");
        }
        if (values.status === "published") {
            return res.status(400).json({ error: "Review and publish cheat sheets using the review and publish actions." });
        }
        values.status = "draft";
        values.reviewStatus = "pending";
        values.reviewedAt = null;
        values.publishedAt = null;
        values.scheduledAt = null;
        const cheatSheet = id
            ? await CheatSheet.findByIdAndUpdate(id, values, { new: true, runValidators: true })
            : await CheatSheet.create(values);
        for (const asset of removedAssets) {
            try {
                await removeLearnAsset(asset.publicId, asset.type);
            } catch (cleanupError) {
                console.error("Could not remove a deleted Learn resource file:", cleanupError);
            }
        }
        return cheatSheet ? res.status(id ? 200 : 201).json(cheatSheet) : res.status(404).json({ error: "Cheat sheet not found" });
    } catch (error) {
        for (const asset of uploadedAssets) {
            try {
                await removeLearnAsset(asset.publicId, asset.type);
            } catch (cleanupError) {
                console.error("Could not clean up an unsuccessful Learn resource upload:", cleanupError);
            }
        }
        return res.status(error.code === 11000 ? 409 : 400).json({ error: error.message });
    }
}

export async function adminPublishCheatSheet(req, res) {
    try {
        const cheatSheet = await CheatSheet.findById(req.params.id);
        if (!cheatSheet) return res.status(404).json({ error: "Cheat sheet not found" });
        if (!hasCheatSheetContent(cheatSheet)) {
            return res.status(409).json({ error: "Add a file or text section before publishing this cheat sheet." });
        }
        if (cheatSheet.reviewStatus !== "approved") {
            return res.status(409).json({ error: "Review and approve this cheat sheet before publishing it." });
        }
        const scheduledAt = req.body?.scheduledAt ? new Date(req.body.scheduledAt) : null;
        if (scheduledAt && (!Number.isFinite(scheduledAt.getTime()) || scheduledAt <= new Date())) {
            return res.status(400).json({ error: "Choose a valid future publication date and time." });
        }
        cheatSheet.status = scheduledAt ? "scheduled" : "published";
        cheatSheet.scheduledAt = scheduledAt;
        cheatSheet.publishedAt = scheduledAt ? undefined : new Date();
        await cheatSheet.save();
        return res.json(cheatSheet);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}

export async function adminReviewCheatSheet(req, res) {
    try {
        const checklist = req.body?.checklist || {};
        if (![checklist.content, checklist.claims, checklist.format].every((item) => item === true)) {
            return res.status(400).json({ error: "Complete every publishing check before approving this cheat sheet." });
        }
        const cheatSheet = await CheatSheet.findById(req.params.id);
        if (!cheatSheet) return res.status(404).json({ error: "Cheat sheet not found" });
        if (!hasCheatSheetContent(cheatSheet)) {
            return res.status(409).json({ error: "Add content or an upload before reviewing this cheat sheet." });
        }
        cheatSheet.status = "review";
        cheatSheet.reviewStatus = "approved";
        cheatSheet.reviewedAt = new Date();
        await cheatSheet.save();
        return res.json(cheatSheet);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}

export async function adminDeleteCheatSheet(req, res) {
    try {
        const resource = await CheatSheet.findById(req.params.id);
        if (!resource) return res.status(404).json({ error: "Cheat sheet not found" });
        const assets = publicCheatSheet(resource.toObject()).assets;
        for (const asset of assets) await removeLearnAsset(asset.publicId, asset.type);
        await resource.deleteOne();
        return res.json({ deleted: true });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}

export async function adminListRoadmaps(_req, res) {
    try {
        return res.json(await Roadmap.find().sort({ updatedAt: -1 }).lean());
    } catch (error) {
        return resourceError(res, error, "load admin roadmaps");
    }
}

export async function adminGenerateRoadmap(req, res) {
    const topic = String(req.body.topic || "").trim();
    if (!topic || topic.length > 120) return res.status(400).json({ error: "Enter a topic up to 120 characters." });
    try {
        const draft = await generateRoadmapDraft(topic, {
            weeks: req.body.weeks,
            phaseCount: req.body.phaseCount,
            notes: req.body.notes,
            prompt: req.body.prompt,
        });
        return res.json({
            ...draft,
            phases: draft.steps.map((step) => ({
                title: step.title,
                weekLabel: step.weekLabel,
                topics: step.items,
                cheatSheetSlugs: [],
                project: step.project,
            })),
            slug: slugify(`${topic}-${draft.title}`),
            topic,
            aiGenerated: true,
            generatedForTopic: topic,
            status: "draft",
            reviewStatus: "pending",
        });
    } catch (error) {
        console.error("Could not generate roadmap draft:", error.message);
        return res.status(error.status || 502).json({ error: error.message });
    }
}

export async function adminGenerateCheatSheet(req, res) {
    try {
        const draft = await generateCheatSheetDraft({
            topic: req.body.topic,
            language: req.body.language,
            level: req.body.level,
            pageCount: req.body.pageCount,
            prompt: req.body.prompt,
        });
        return res.json({
            ...draft,
            topic: String(req.body.languageSlug || "").trim().toLowerCase(),
            languageSlug: String(req.body.languageSlug || "").trim().toLowerCase(),
            aiTopic: draft.topic,
            generatedForTopic: draft.topic,
            slug: slugify(`${draft.language}-${draft.title}`),
            status: "draft",
            reviewStatus: "pending",
        });
    } catch (error) {
        console.error("Could not generate cheat sheet draft:", error.message);
        return res.status(error.status || 502).json({ error: error.message });
    }
}

export async function adminSaveRoadmap(req, res) {
    try {
        const { id } = req.params;
        const values = { ...req.body };
        if (typeof values.steps === "string") {
            try {
                values.steps = JSON.parse(values.steps);
            } catch {
                return res.status(400).json({ error: "Roadmap steps must be valid JSON." });
            }
        }
        if (values.aiGenerated !== true && values.aiGenerated !== "true") {
            return res.status(400).json({ error: "Generate this roadmap with AI before saving it." });
        }
        if (String(values.generatedForTopic || "").trim() !== String(values.topic || "").trim()) {
            return res.status(400).json({ error: "Generate a new draft after changing the roadmap topic." });
        }
        if (!Array.isArray(values.steps) || values.steps.length < 4 || values.steps.length > 6 ||
            values.steps.some((step) => !Array.isArray(step.items) || step.items.length < 3 || step.items.length > 4)) {
            return res.status(400).json({ error: "A roadmap must contain 4 to 6 phases with 3 to 4 topics each." });
        }
        const linkedSlugs = [...new Set([
            ...values.steps.flatMap((step) => step.cheatSheetSlug ? [String(step.cheatSheetSlug)] : []),
            ...(Array.isArray(values.phases) ? values.phases.flatMap((phase) => phase.cheatSheetSlugs || []) : []),
        ])];
        if (linkedSlugs.length) {
            const existingSheets = await CheatSheet.find({ slug: { $in: linkedSlugs } }).select("slug").lean();
            if (existingSheets.length !== linkedSlugs.length) return res.status(400).json({ error: "Roadmap links can only reference existing cheat sheets." });
        }
        values.aiGenerated = true;
        values.status = "draft";
        values.reviewStatus = "pending";
        values.reviewedAt = null;
        values.publishedAt = null;
        values.scheduledAt = null;
        const roadmap = id
            ? await Roadmap.findByIdAndUpdate(id, values, { new: true, runValidators: true })
            : await Roadmap.create(values);
        return roadmap ? res.status(id ? 200 : 201).json(roadmap) : res.status(404).json({ error: "Roadmap not found" });
    } catch (error) {
        return res.status(error.code === 11000 ? 409 : 400).json({ error: error.message });
    }
}

export async function adminReviewRoadmap(req, res) {
    try {
        const checklist = req.body?.checklist || {};
        if (![checklist.content, checklist.claims, checklist.links].every((item) => item === true)) {
            return res.status(400).json({ error: "Complete every publishing check before marking this roadmap reviewed." });
        }
        const roadmap = await Roadmap.findById(req.params.id);
        if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
        if (!roadmap.aiGenerated || roadmap.generatedForTopic !== roadmap.topic) {
            return res.status(409).json({ error: "Generate an AI draft for this topic before reviewing it." });
        }
        roadmap.status = "review";
        roadmap.reviewStatus = "approved";
        roadmap.reviewedAt = new Date();
        roadmap.reviewedBy = String(req.admin?.id || "");
        await roadmap.save();
        return res.json(roadmap);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}

export async function adminPublishRoadmap(req, res) {
    try {
        const roadmap = await Roadmap.findById(req.params.id);
        if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
        if (roadmap.reviewStatus !== "approved") return res.status(409).json({ error: "Review this roadmap before publishing it." });
        const scheduledAt = req.body?.scheduledAt ? new Date(req.body.scheduledAt) : null;
        if (scheduledAt && (!Number.isFinite(scheduledAt.getTime()) || scheduledAt <= new Date())) {
            return res.status(400).json({ error: "Choose a valid future publication date and time." });
        }
        roadmap.status = scheduledAt ? "scheduled" : "published";
        roadmap.scheduledAt = scheduledAt;
        roadmap.publishedAt = scheduledAt ? undefined : new Date();
        await roadmap.save();
        return res.json(roadmap);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}

export async function publishScheduledLearnResources(now = new Date()) {
    const filter = { status: "scheduled", scheduledAt: { $lte: now } };
    const update = { $set: { status: "published", publishedAt: now }, $unset: { scheduledAt: 1 } };
    const [cheatSheets, roadmaps] = await Promise.all([
        CheatSheet.updateMany(filter, update),
        Roadmap.updateMany(filter, update),
    ]);
    return (cheatSheets.modifiedCount || 0) + (roadmaps.modifiedCount || 0);
}

export async function adminDeleteRoadmap(req, res) {
    try {
        const deleted = await Roadmap.findByIdAndDelete(req.params.id);
        return deleted ? res.json({ deleted: true }) : res.status(404).json({ error: "Roadmap not found" });
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }
}
