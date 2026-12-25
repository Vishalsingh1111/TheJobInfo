import test from "node:test";
import assert from "node:assert/strict";
import Job from "../Modal/Job.modal.js";
import User from "../Modal/User.modal.js";
import { getUserDetails } from "../Controller/AdminUser.controller.js";

const createResponse = () => ({
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
});

test("admin user details returns profile and all stored activity fields", async () => {
    const priorFindById = User.findById;
    const priorJobFind = Job.find;
    const userId = "64f123456789abcdef012345";
    const jobId = "64f123456789abcdef012346";
    User.findById = () => ({
        select: async (projection) => {
            assert.match(projection, /activity\.completedCheatSheets/);
            assert.match(projection, /activity\.roadmapProgress/);
            return {
                _id: userId,
                googleId: "google-account-id",
                name: "Reader",
                email: "reader@example.com",
                isActive: true,
                activity: {
                    savedJobs: [{ jobId, slug: "engineer", title: "Engineer", company: "Example", location: "Pune", status: "Applied", savedAt: new Date("2026-01-01T00:00:00.000Z") }],
                    alerts: [{ _id: "alert-id", role: "Engineer", city: "Pune", level: "Fresher", delivery: "Email" }],
                    completedCheatSheets: ["javascript-basics"],
                    roadmapProgress: { "frontend-roadmap": { "0-1": true, "0-2": false } },
                    legacyMigrationCompleted: true,
                },
            };
        },
    });
    Job.find = (filter) => {
        assert.deepEqual(filter, { $or: [{ _id: { $in: [jobId] } }, { slug: { $in: ["engineer"] } }] });
        return {
            select: (projection) => {
                assert.match(projection, /description/);
                return {
                    lean: async () => [{
                        _id: jobId,
                        id: 501,
                        slug: "engineer",
                        title: "Engineer",
                        company: "Example",
                        description: "Full job description",
                    }],
                };
            },
        };
    };

    try {
        const response = createResponse();
        await getUserDetails({ params: { id: userId } }, response);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.user.id, userId);
        assert.equal(response.body.user.googleId, "google-account-id");
        assert.equal(response.body.activity.savedJobs[0]._id, jobId);
        assert.equal(response.body.activity.savedJobs[0].status, "Applied");
        assert.equal(response.body.activity.savedJobs[0].listing.description, "Full job description");
        assert.equal(response.body.activity.savedJobsStatus[jobId], "Applied");
        assert.equal(response.body.activity.alerts[0].role, "Engineer");
        assert.deepEqual(response.body.activity.completedCheatSheets, ["javascript-basics"]);
        assert.deepEqual(response.body.activity.roadmapProgress["frontend-roadmap"], { "0-1": true, "0-2": false });
    } finally {
        User.findById = priorFindById;
        Job.find = priorJobFind;
    }
});

test("admin user details rejects invalid IDs without querying the database", async () => {
    const priorFindById = User.findById;
    const priorJobFind = Job.find;
    User.findById = () => assert.fail("invalid IDs must not reach the user query");
    Job.find = () => assert.fail("invalid IDs must not reach the job query");
    try {
        const response = createResponse();
        await getUserDetails({ params: { id: "not-an-object-id" } }, response);
        assert.equal(response.statusCode, 400);
        assert.deepEqual(response.body, { error: "Invalid user ID" });
    } finally {
        User.findById = priorFindById;
        Job.find = priorJobFind;
    }
});
