import mongoose from "mongoose";
import Job from "../Modal/Job.modal.js";
import User from "../Modal/User.modal.js";
import { serializeUserActivity } from "../Utils/userActivity.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const jobDetailsProjection = [
    "id", "slug", "title", "company", "location", "salary", "salaryNote", "jobType", "experience",
    "category", "website", "applyLink", "lastDate", "aboutCompany", "description", "responsibilities",
    "eligibility", "requiredSkills", "applyIf", "selectionProcess", "benefits", "applySteps", "imageUrl",
    "source", "postedAt", "city", "workMode", "level", "summary", "specialNote", "prepTips",
    "prepGuide", "faqs", "customSections", "sectionOrder", "createdAt", "updatedAt",
].join(" ");

export async function listUsers(req, res) {
    try {
        const query = String(req.query.q || "").trim().slice(0, 100);
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
        const filter = query
            ? { $or: ["name", "email"].map((field) => ({ [field]: { $regex: escapeRegex(query), $options: "i" } })) }
            : {};
        const [total, users] = await Promise.all([
            User.countDocuments(filter),
            User.find(filter)
                .select("name email picture emailVerified isActive createdAt lastLoginAt activity.savedJobs activity.alerts")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
        ]);
        return res.json({
            users: users.map((user) => ({
                id: String(user._id),
                name: user.name,
                email: user.email,
                picture: user.picture,
                emailVerified: user.emailVerified,
                isActive: user.isActive,
                createdAt: user.createdAt,
                lastLoginAt: user.lastLoginAt,
                savedJobCount: user.activity?.savedJobs?.length || 0,
                alertCount: user.activity?.alerts?.length || 0,
            })),
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
        });
    } catch (error) {
        console.error("Could not list users:", error.message);
        return res.status(500).json({ error: "Could not load users" });
    }
}

export async function getUserDetails(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid user ID" });
    try {
        const user = await User.findById(id)
            .select("googleId name email picture emailVerified isActive createdAt updatedAt lastLoginAt activity.savedJobs activity.alerts activity.completedCheatSheets activity.roadmapProgress activity.legacyMigrationCompleted");
        if (!user) return res.status(404).json({ error: "User not found" });
        const activity = serializeUserActivity(user.activity);
        const rawSavedJobs = (user.activity?.savedJobs || []).map((savedJob) =>
            typeof savedJob.toObject === "function" ? savedJob.toObject() : savedJob
        );
        const objectIds = rawSavedJobs
            .map((savedJob) => String(savedJob.jobId || ""))
            .filter((jobId) => mongoose.isObjectIdOrHexString(jobId));
        const slugs = [...new Set(rawSavedJobs.flatMap((savedJob) => {
            const slug = savedJob.slug || (!mongoose.isObjectIdOrHexString(String(savedJob.jobId || "")) ? savedJob.jobId : "");
            return typeof slug === "string" && slug ? [slug] : [];
        }))];
        const jobConditions = [];
        if (objectIds.length) jobConditions.push({ _id: { $in: objectIds } });
        if (slugs.length) jobConditions.push({ slug: { $in: slugs } });
        const jobs = jobConditions.length
            ? await Job.find({ $or: jobConditions }).select(jobDetailsProjection).lean()
            : [];
        const jobsById = new Map();
        const jobsBySlug = new Map();
        for (const job of jobs) {
            jobsById.set(String(job._id), job);
            if (job.slug) jobsBySlug.set(job.slug, job);
        }
        activity.savedJobs = rawSavedJobs.map((savedJob) => {
            const jobId = String(savedJob.jobId || "");
            return {
                _id: jobId,
                slug: savedJob.slug || "",
                title: savedJob.title,
                company: savedJob.company,
                location: savedJob.location,
                status: savedJob.status || "Saved",
                savedAt: savedJob.savedAt,
                listing: jobsById.get(jobId) || jobsBySlug.get(savedJob.slug || jobId) || null,
            };
        });
        return res.json({
            user: {
                id: String(user._id),
                googleId: user.googleId,
                name: user.name,
                email: user.email,
                picture: user.picture,
                emailVerified: user.emailVerified,
                isActive: user.isActive,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
                lastLoginAt: user.lastLoginAt,
            },
            activity,
        });
    } catch (error) {
        console.error("Could not load user details:", error.message);
        return res.status(500).json({ error: "Could not load user details" });
    }
}

export async function setUserStatus(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid user ID" });
    if (typeof req.body?.isActive !== "boolean") {
        return res.status(400).json({ error: "isActive must be a boolean" });
    }
    try {
        const user = await User.findByIdAndUpdate(
            id,
            { $set: { isActive: req.body.isActive } },
            { new: true, runValidators: true }
        ).select("_id isActive");
        if (!user) return res.status(404).json({ error: "User not found" });
        return res.json({ id: String(user._id), isActive: user.isActive });
    } catch (error) {
        console.error("Could not update user status:", error.message);
        return res.status(500).json({ error: "Could not update user status" });
    }
}

export async function deleteUser(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid user ID" });
    try {
        const user = await User.findByIdAndDelete(id).select("_id");
        if (!user) return res.status(404).json({ error: "User not found" });
        return res.json({ message: "User and associated activity were permanently deleted" });
    } catch (error) {
        console.error("Could not delete user:", error.message);
        return res.status(500).json({ error: "Could not delete user" });
    }
}
