import mongoose from "mongoose";

const learnAssetSchema = new mongoose.Schema({
    url: { type: String, required: true },
    type: { type: String, enum: ["image", "application/pdf"], required: true },
    publicId: { type: String, default: "" },
    originalName: { type: String, default: "" },
});

const languageSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    symbol: { type: String, default: "" },
    order: { type: Number, default: 0 },
}, { timestamps: true });

const cheatSheetSchema = new mongoose.Schema({
    language: { type: String, default: "", trim: true, lowercase: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    level: { type: String, default: "Beginner", trim: true },
    order: { type: Number, default: 0 },
    description: { type: String, default: "", maxlength: 500 },
    kind: { type: String, enum: ["pdf", "images"], default: "pdf" },
    topic: { type: String, default: "", trim: true, index: true },
    languageSlug: { type: String, default: "", trim: true, lowercase: true, index: true },
    summary: { type: String, default: "", maxlength: 500 },
    assets: { type: [learnAssetSchema], default: [] },
    sections: [{
        title: { type: String, required: true, trim: true },
        items: { type: [String], default: [] },
    }],
    assetUrl: { type: String, default: "" },
    assetType: { type: String, enum: ["", "image", "application/pdf"], default: "" },
    assetPublicId: { type: String, default: "" },
    pdfUrl: { type: String, default: "" },
    pages: { type: [String], default: [] },
    contentPages: [{
        heading: { type: String, required: true, trim: true, maxlength: 120 },
        subheading: { type: String, default: "", trim: true, maxlength: 180 },
        sections: [{
            heading: { type: String, required: true, trim: true, maxlength: 120 },
            paragraphs: { type: [String], default: [] },
            bullets: { type: [String], default: [] },
            definition: {
                term: { type: String, default: "" },
                explanation: { type: String, default: "" },
            },
            example: {
                title: { type: String, default: "" },
                code: { type: String, default: "" },
                explanation: { type: String, default: "" },
            },
        }],
    }],
    pageCount: { type: Number, default: 0 },
    thumbnailUrl: { type: String, default: "" },
    status: { type: String, enum: ["draft", "review", "scheduled", "published"], default: "draft", index: true },
    reviewStatus: { type: String, enum: ["pending", "approved"], default: "pending", index: true },
    reviewedAt: { type: Date },
    scheduledAt: { type: Date },
    aiGenerated: { type: Boolean, default: false },
    generatedForTopic: { type: String, default: "" },
    aiTopic: { type: String, default: "" },
    isDemo: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date },
}, { timestamps: true });

const roadmapSchema = new mongoose.Schema({
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    topic: { type: String, required: true, trim: true, index: true },
    type: { type: String, default: "Languages", trim: true },
    level: { type: String, default: "Beginner", trim: true },
    summary: { type: String, default: "", maxlength: 500 },
    weeks: { type: Number, required: true, min: 1 },
    phases: [{
        title: { type: String, required: true },
        weekLabel: { type: String, required: true },
        topics: { type: [String], default: [] },
        cheatSheetSlugs: { type: [String], default: [] },
        project: { type: String, default: "" },
    }],
    steps: [{
        title: { type: String, required: true },
        weekLabel: { type: String, required: true },
        description: { type: String, default: "" },
        items: { type: [String], default: [] },
        cheatSheetSlug: { type: String, default: "" },
    }],
    status: { type: String, enum: ["draft", "review", "scheduled", "published"], default: "draft", index: true },
    reviewStatus: { type: String, enum: ["pending", "approved"], default: "pending", index: true },
    reviewedAt: { type: Date },
    reviewedBy: { type: String, default: "" },
    aiGenerated: { type: Boolean, default: false },
    generatedForTopic: { type: String, default: "" },
    isDemo: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date },
    scheduledAt: { type: Date },
}, { timestamps: true });

export const CheatSheet = mongoose.models.LearnCheatSheet || mongoose.model("LearnCheatSheet", cheatSheetSchema);
export const Roadmap = mongoose.models.LearnRoadmap || mongoose.model("LearnRoadmap", roadmapSchema);
export const LearnLanguage = mongoose.models.LearnLanguage || mongoose.model("LearnLanguage", languageSchema);
