import express from "express";
import User from "../Modal/User.modal.js";
import { requireUser } from "../Middleware/userAuth.js";
import {
    normalizeAlerts,
    normalizeLearning,
    normalizeSavedJobs,
    serializeUserActivity,
    UserActivityInputError,
} from "../Utils/userActivity.js";

const router = express.Router();

function asyncRoute(handler) {
    return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

async function findActiveUser(userId, res) {
    const user = await User.findById(userId);
    if (!user) {
        res.status(401).json({ error: "User account not found" });
        return null;
    }
    if (!user.isActive) {
        res.status(403).json({ error: "User account is deactivated" });
        return null;
    }
    return user;
}

async function respondUserUnavailable(userId, res) {
    const user = await User.findById(userId).select("_id isActive");
    if (!user) return res.status(401).json({ error: "User account not found" });
    return res.status(403).json({ error: "User account is deactivated" });
}

function sendInputError(error, res) {
    if (!(error instanceof UserActivityInputError)) return false;
    res.status(400).json({ error: error.message });
    return true;
}

router.get("/activity", requireUser, asyncRoute(async (req, res) => {
    const user = await findActiveUser(req.user._id, res);
    if (!user) return;
    return res.json(serializeUserActivity(user.activity));
}));

router.post("/activity/migrate", requireUser, asyncRoute(async (req, res) => {
    const user = await findActiveUser(req.user._id, res);
    if (!user) return;
    if (user.activity.legacyMigrationCompleted) {
        return res.json(serializeUserActivity(user.activity));
    }

    try {
        const body = req.body || {};
        const savedJobs = normalizeSavedJobs(body.savedJobs || [], body.savedJobsStatus || {});
        const alerts = normalizeAlerts(body.alerts || []);
        const learning = normalizeLearning(body.completedCheatSheets || [], body.roadmapProgress || {});
        const migratedUser = await User.findOneAndUpdate(
            {
                _id: req.user._id,
                isActive: true,
                "activity.legacyMigrationCompleted": { $ne: true },
            },
            {
                $set: {
                    "activity.savedJobs": savedJobs,
                    "activity.alerts": alerts,
                    "activity.completedCheatSheets": learning.completedCheatSheets,
                    "activity.roadmapProgress": learning.roadmapProgress,
                    "activity.legacyMigrationCompleted": true,
                },
            },
            { new: true, runValidators: true }
        );
        if (migratedUser) return res.json(serializeUserActivity(migratedUser.activity));

        const currentUser = await findActiveUser(req.user._id, res);
        if (!currentUser) return;
        return res.json(serializeUserActivity(currentUser.activity));
    } catch (error) {
        if (sendInputError(error, res)) return undefined;
        throw error;
    }
}));

router.put("/activity/saved-jobs", requireUser, asyncRoute(async (req, res) => {
    try {
        const savedJobs = normalizeSavedJobs(req.body?.savedJobs, req.body?.savedJobsStatus || {});
        const user = await User.findOneAndUpdate(
            { _id: req.user._id, isActive: true },
            { $set: { "activity.savedJobs": savedJobs } },
            { new: true, runValidators: true }
        );
        if (!user) return respondUserUnavailable(req.user._id, res);
        return res.json(serializeUserActivity(user.activity));
    } catch (error) {
        if (sendInputError(error, res)) return undefined;
        throw error;
    }
}));

router.put("/activity/alerts", requireUser, asyncRoute(async (req, res) => {
    try {
        const alerts = normalizeAlerts(req.body?.alerts);
        const user = await User.findOneAndUpdate(
            { _id: req.user._id, isActive: true },
            { $set: { "activity.alerts": alerts } },
            { new: true, runValidators: true }
        );
        if (!user) return respondUserUnavailable(req.user._id, res);
        return res.json(serializeUserActivity(user.activity));
    } catch (error) {
        if (sendInputError(error, res)) return undefined;
        throw error;
    }
}));

router.put("/activity/learning", requireUser, asyncRoute(async (req, res) => {
    try {
        const learning = normalizeLearning(req.body?.completedCheatSheets, req.body?.roadmapProgress);
        const user = await User.findOneAndUpdate(
            { _id: req.user._id, isActive: true },
            {
                $set: {
                    "activity.completedCheatSheets": learning.completedCheatSheets,
                    "activity.roadmapProgress": learning.roadmapProgress,
                },
            },
            { new: true, runValidators: true }
        );
        if (!user) return respondUserUnavailable(req.user._id, res);
        return res.json(serializeUserActivity(user.activity));
    } catch (error) {
        if (sendInputError(error, res)) return undefined;
        throw error;
    }
}));

export default router;
