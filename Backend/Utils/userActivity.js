const savedJobStatuses = new Set(["Saved", "Applied", "Interviewing", "Offer"]);
const alertLevels = new Set(["Fresher", "Experienced", "Internship"]);
const alertDeliveries = new Set(["Email", "Telegram"]);

export class UserActivityInputError extends Error {}

function boundedString(value, field, maxLength, { required = false } = {}) {
    if (typeof value !== "string") {
        if (required) throw new UserActivityInputError(`${field} is required`);
        return "";
    }
    const result = value.trim();
    if ((required && !result) || result.length > maxLength) {
        throw new UserActivityInputError(`${field} is invalid`);
    }
    return result;
}

export function normalizeSavedJobs(jobs, statuses = {}) {
    if (!Array.isArray(jobs) || jobs.length > 500) {
        throw new UserActivityInputError("Saved jobs must be a list of at most 500 entries");
    }
    if (!statuses || typeof statuses !== "object" || Array.isArray(statuses)) {
        throw new UserActivityInputError("Saved job statuses are invalid");
    }

    const seen = new Set();
    return jobs.map((job) => {
        if (!job || typeof job !== "object" || Array.isArray(job)) {
            throw new UserActivityInputError("Saved job entry is invalid");
        }
        const jobId = boundedString(job.jobId || job._id || job.slug, "Job ID", 180, { required: true });
        if (seen.has(jobId)) throw new UserActivityInputError("Saved jobs cannot contain duplicates");
        seen.add(jobId);

        const status = statuses[jobId] || job.status || "Saved";
        if (!savedJobStatuses.has(status)) throw new UserActivityInputError("Saved job status is invalid");
        return {
            jobId,
            slug: boundedString(job.slug || "", "Job slug", 180),
            title: boundedString(job.title, "Job title", 240, { required: true }),
            company: boundedString(job.company, "Company", 180, { required: true }),
            location: boundedString(job.location || job.city || "", "Location", 180),
            status,
        };
    });
}

export function normalizeAlerts(alerts) {
    if (!Array.isArray(alerts) || alerts.length > 100) {
        throw new UserActivityInputError("Job alerts must be a list of at most 100 entries");
    }
    return alerts.map((alert) => {
        if (!alert || typeof alert !== "object" || Array.isArray(alert)) {
            throw new UserActivityInputError("Job alert entry is invalid");
        }
        const level = boundedString(alert.level, "Alert level", 20, { required: true });
        const delivery = boundedString(alert.delivery, "Alert delivery", 20, { required: true });
        if (!alertLevels.has(level) || !alertDeliveries.has(delivery)) {
            throw new UserActivityInputError("Job alert options are invalid");
        }
        return {
            role: boundedString(alert.role, "Alert role", 120, { required: true }),
            city: boundedString(alert.city, "Alert city", 120, { required: true }),
            level,
            delivery,
        };
    });
}

export function normalizeLearning(completedCheatSheets, roadmapProgress) {
    if (!Array.isArray(completedCheatSheets) || completedCheatSheets.length > 1000) {
        throw new UserActivityInputError("Completed cheat sheets are invalid");
    }
    if (!roadmapProgress || typeof roadmapProgress !== "object" || Array.isArray(roadmapProgress)) {
        throw new UserActivityInputError("Roadmap progress is invalid");
    }
    const completed = [...new Set(completedCheatSheets.map((id) =>
        boundedString(id, "Cheat-sheet ID", 250, { required: true })
    ))];
    if (Object.keys(roadmapProgress).length > 200) {
        throw new UserActivityInputError("Roadmap progress contains too many entries");
    }

    const normalizedRoadmaps = {};
    for (const [slug, checks] of Object.entries(roadmapProgress)) {
        if (!/^[a-z0-9][a-z0-9-]{0,179}$/i.test(slug) || !checks || typeof checks !== "object" || Array.isArray(checks)) {
            throw new UserActivityInputError("Roadmap progress entry is invalid");
        }
        const entries = Object.entries(checks);
        if (entries.length > 2000) throw new UserActivityInputError("Roadmap checklist is too large");
        normalizedRoadmaps[slug] = {};
        for (const [key, checked] of entries) {
            if (!/^\d{1,4}-\d{1,4}$/.test(key) || typeof checked !== "boolean") {
                throw new UserActivityInputError("Roadmap checklist item is invalid");
            }
            normalizedRoadmaps[slug][key] = checked;
        }
    }
    return { completedCheatSheets: completed, roadmapProgress: normalizedRoadmaps };
}

export function serializeUserActivity(activity = {}) {
    const savedJobs = (activity.savedJobs || []).map((job) => {
        const entry = typeof job.toObject === "function" ? job.toObject() : job;
        return {
            _id: entry.jobId,
            slug: entry.slug,
            title: entry.title,
            company: entry.company,
            location: entry.location,
        };
    });
    const savedJobsStatus = Object.fromEntries(
        (activity.savedJobs || []).map((job) => [job.jobId, job.status || "Saved"])
    );
    const alerts = (activity.alerts || []).map((alert) =>
        typeof alert.toObject === "function" ? alert.toObject() : alert
    );
    return {
        savedJobs,
        savedJobsStatus,
        alerts,
        completedCheatSheets: activity.completedCheatSheets || [],
        roadmapProgress: activity.roadmapProgress || {},
        legacyMigrationCompleted: Boolean(activity.legacyMigrationCompleted),
    };
}
