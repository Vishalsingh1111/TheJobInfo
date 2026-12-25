import test from "node:test";
import assert from "node:assert/strict";
import {
    normalizeAlerts,
    normalizeLearning,
    normalizeSavedJobs,
    serializeUserActivity,
    UserActivityInputError,
} from "../Utils/userActivity.js";

test("saved job normalization preserves identifiers and application status", () => {
    const jobs = normalizeSavedJobs(
        [{ _id: "job-id", slug: "engineer", title: "Engineer", company: "Example", location: "Pune" }],
        { "job-id": "Applied" }
    );
    assert.deepEqual(jobs, [{
        jobId: "job-id",
        slug: "engineer",
        title: "Engineer",
        company: "Example",
        location: "Pune",
        status: "Applied",
    }]);
});

test("saved job normalization rejects invalid statuses and duplicate IDs", () => {
    const job = { _id: "job-id", title: "Engineer", company: "Example" };
    assert.throws(() => normalizeSavedJobs([job], { "job-id": "Unknown" }), UserActivityInputError);
    assert.throws(() => normalizeSavedJobs([job, job]), UserActivityInputError);
});

test("job alert normalization accepts only supported preference values", () => {
    assert.deepEqual(normalizeAlerts([
        { role: "Developer", city: "Pune", level: "Fresher", delivery: "Email" },
    ]), [{ role: "Developer", city: "Pune", level: "Fresher", delivery: "Email" }]);
    assert.throws(() => normalizeAlerts([
        { role: "Developer", city: "Pune", level: "Fresher", delivery: "SMS" },
    ]), UserActivityInputError);
});

test("learning progress validates and retains completion and roadmap state", () => {
    const progress = normalizeLearning(["java/oop"], { "frontend-roadmap": { "0-1": true, "2-3": false } });
    assert.deepEqual(progress, {
        completedCheatSheets: ["java/oop"],
        roadmapProgress: { "frontend-roadmap": { "0-1": true, "2-3": false } },
    });
    assert.throws(() => normalizeLearning([], { "../external": { "0-1": true } }), UserActivityInputError);
});

test("activity serialization provides the shapes consumed by the frontend", () => {
    const activity = serializeUserActivity({
        savedJobs: [{ jobId: "job-id", slug: "engineer", title: "Engineer", company: "Example", location: "Pune", status: "Offer" }],
        alerts: [{ _id: "alert-id", role: "Developer" }],
        completedCheatSheets: ["java/oop"],
        roadmapProgress: { "frontend-roadmap": { "0-1": true } },
        legacyMigrationCompleted: true,
    });
    assert.equal(activity.savedJobs[0]._id, "job-id");
    assert.equal(activity.savedJobsStatus["job-id"], "Offer");
    assert.equal(activity.alerts[0]._id, "alert-id");
    assert.equal(activity.legacyMigrationCompleted, true);
});
