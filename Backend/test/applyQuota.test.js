import test from "node:test";
import assert from "node:assert/strict";
import Job from "../Modal/Job.modal.js";
import User from "../Modal/User.modal.js";
import { getApplyLink } from "../Controller/Support.controller.js";
import { serializePublicJob } from "../Controller/Job.controller.js";

function createResponse() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test("apply-link quota fields are stored per user", () => {
    assert.equal(User.schema.path("applyQuotaDay").instance, "String");
    assert.equal(User.schema.path("applyQuotaCount").defaultValue, 0);
});

test("public job data hides apply links only when paid access is enabled", () => {
    const previousSetting = process.env.SUPPORT_ENABLED;
    try {
        process.env.SUPPORT_ENABLED = "true";
        const serialized = serializePublicJob({
            title: "Engineer",
            applyLink: "https://example.com/apply",
        });
        assert.equal(serialized.applyLink, undefined);
        assert.equal(serialized.hasApplyLink, true);

        process.env.SUPPORT_ENABLED = "false";
        assert.equal(serializePublicJob({
            title: "Engineer",
            applyLink: "https://example.com/apply",
        }).applyLink, "https://example.com/apply");
    } finally {
        if (previousSetting === undefined) delete process.env.SUPPORT_ENABLED;
        else process.env.SUPPORT_ENABLED = previousSetting;
    }
});

test("first daily apply request returns the link and atomically consumes the user's quota", async () => {
    const previousFindOne = Job.findOne;
    const previousFindOneAndUpdate = User.findOneAndUpdate;
    const job = { applyLink: "https://example.com/apply", expiresAt: null };
    let updateFilter;
    let updatePipeline;
    Job.findOne = () => ({ select: async () => job });
    User.findOneAndUpdate = async (filter, pipeline) => {
        updateFilter = filter;
        updatePipeline = pipeline;
        return { isSupporter: false, supporterLifetime: false };
    };

    try {
        const response = createResponse();
        await getApplyLink({
            params: { identifier: "engineer-role" },
            user: { _id: "user-id" },
        }, response);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.applyLink, job.applyLink);
        const quotaDay = updateFilter.$or[2].applyQuotaDay.$ne;
        assert.match(quotaDay, /^\d{4}-\d{2}-\d{2}$/);
        assert.deepEqual(updateFilter.$or[3], { applyQuotaCount: { $lt: 1 } });
        assert.equal(updatePipeline[0].$set.applyQuotaCount.$cond[2].$cond[0].$eq[1], quotaDay);
        assert.equal(updatePipeline[0].$set.applyQuotaDay.$cond[2], quotaDay);
        assert.equal(updatePipeline[0].$set.applyQuotaCount.$cond[2].$cond[2], 1);
    } finally {
        Job.findOne = previousFindOne;
        User.findOneAndUpdate = previousFindOneAndUpdate;
    }
});

test("a second apply request after today's quota returns the paywall message", async () => {
    const previousFindOne = Job.findOne;
    const previousFindOneAndUpdate = User.findOneAndUpdate;
    Job.findOne = () => ({ select: async () => ({ applyLink: "https://example.com/apply", expiresAt: null }) });
    User.findOneAndUpdate = async () => null;

    try {
        const response = createResponse();
        await getApplyLink({
            params: { identifier: "engineer-role" },
            user: { _id: "user-id" },
        }, response);

        assert.equal(response.statusCode, 429);
        assert.equal(response.body.quotaExceeded, true);
        assert.match(response.body.error, /today's free apply quota has been used/i);
        assert.match(response.body.error, /unlimited apply access/i);
    } finally {
        Job.findOne = previousFindOne;
        User.findOneAndUpdate = previousFindOneAndUpdate;
    }
});
