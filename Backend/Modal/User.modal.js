import mongoose from "mongoose";

const savedJobSchema = new mongoose.Schema({
    jobId: { type: String, required: true, maxlength: 180 },
    slug: { type: String, default: "", maxlength: 180 },
    title: { type: String, required: true, maxlength: 240 },
    company: { type: String, required: true, maxlength: 180 },
    location: { type: String, default: "", maxlength: 180 },
    status: { type: String, enum: ["Saved", "Applied", "Interviewing", "Offer"], default: "Saved" },
    savedAt: { type: Date, default: Date.now },
}, { _id: false });

const alertSchema = new mongoose.Schema({
    role: { type: String, required: true, trim: true, maxlength: 120 },
    city: { type: String, required: true, trim: true, maxlength: 120 },
    level: { type: String, enum: ["Fresher", "Experienced", "Internship"], required: true },
    delivery: { type: String, enum: ["Email", "Telegram"], required: true },
}, { timestamps: true });

const activitySchema = new mongoose.Schema({
    savedJobs: { type: [savedJobSchema], default: [] },
    alerts: { type: [alertSchema], default: [] },
    completedCheatSheets: { type: [String], default: [] },
    roadmapProgress: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    legacyMigrationCompleted: { type: Boolean, default: false },
}, { _id: false });

const supportPopupSchema = new mongoose.Schema({
    lastShownAt: { type: Date, default: null },
    dismissedUntil: { type: Date, default: null },
    never: { type: Boolean, default: false },
}, { _id: false });

const userSchema = new mongoose.Schema({
    googleId: { type: String, required: true, unique: true, immutable: true },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    picture: { type: String, default: "", maxlength: 2048 },
    emailVerified: { type: Boolean, required: true, default: false },
    isActive: { type: Boolean, default: true, index: true },
    isSupporter: { type: Boolean, default: false },
    supporterUntil: { type: Date, default: null },
    supporterLifetime: { type: Boolean, default: false },
    supportPopup: { type: supportPopupSchema, default: () => ({}) },
    supportIntentDay: { type: String, default: "" },
    supportIntentCount: { type: Number, default: 0 },
    applyQuotaDay: { type: String, default: "" },
    applyQuotaCount: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: Date.now },
    activity: { type: activitySchema, default: () => ({}) },
}, { timestamps: true });

userSchema.index({ createdAt: -1 });
userSchema.index({ email: 1 });

const User = mongoose.model("User", userSchema);

export default User;
