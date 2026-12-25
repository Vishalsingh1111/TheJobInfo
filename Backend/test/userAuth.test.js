import test from "node:test";
import assert from "node:assert/strict";
import User from "../Modal/User.modal.js";
import { requireUser } from "../Middleware/userAuth.js";
import { createGoogleSessionToken } from "../Utils/googleAuth.js";

const createResponse = () => ({
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
});

test("user middleware requires a session and blocks deactivated accounts", async () => {
    const priorSecret = process.env.JWT_SECRET;
    const priorFindById = User.findById;
    const secret = "test-user-session-secret";
    process.env.JWT_SECRET = secret;
    const token = createGoogleSessionToken({ sub: "64f123456789abcdef012345", email: "reader@example.com" }, secret);

    try {
        const missingResponse = createResponse();
        requireUser({ cookies: {} }, missingResponse, () => assert.fail("must not authenticate without a cookie"));
        assert.equal(missingResponse.statusCode, 401);

        User.findById = () => ({ select: async () => ({ _id: "64f123456789abcdef012345", isActive: false }) });
        const inactiveResponse = createResponse();
        let inactiveNextCalled = false;
        await new Promise((resolve) => {
            requireUser({ cookies: { tji_user_session: token } }, inactiveResponse, () => {
                inactiveNextCalled = true;
                resolve();
            });
            setTimeout(resolve, 0);
        });
        assert.equal(inactiveNextCalled, false);
        assert.equal(inactiveResponse.statusCode, 403);

        User.findById = () => ({ select: async () => ({ _id: "64f123456789abcdef012345", isActive: true }) });
        const activeResponse = createResponse();
        const activeResult = await new Promise((resolve) => {
            requireUser({ cookies: { tji_user_session: token } }, activeResponse, () => resolve("next"));
            setTimeout(() => resolve("response"), 0);
        });
        assert.equal(activeResult, "next");
        assert.equal(activeResponse.statusCode, 200);
    } finally {
        User.findById = priorFindById;
        if (priorSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = priorSecret;
    }
});

test("user middleware upgrades legacy Google-ID sessions by resolving the stored Google ID", async () => {
    const priorSecret = process.env.JWT_SECRET;
    const priorFindById = User.findById;
    const priorFindOne = User.findOne;
    const secret = "test-user-session-secret";
    process.env.JWT_SECRET = secret;
    const googleId = "105129474024905366515";
    const token = createGoogleSessionToken({ sub: googleId, email: "reader@example.com" }, secret);

    try {
        User.findById = () => assert.fail("legacy Google IDs must not be cast as MongoDB IDs");
        User.findOne = (filter) => {
            assert.deepEqual(filter, { googleId });
            return { select: async () => ({ _id: "64f123456789abcdef012345", isActive: true }) };
        };
        const response = createResponse();
        const user = await new Promise((resolve) => {
            const req = { cookies: { tji_user_session: token } };
            requireUser(req, response, () => resolve(req.user));
            setTimeout(() => resolve(null), 0);
        });

        assert.equal(user?._id, "64f123456789abcdef012345");
    } finally {
        User.findById = priorFindById;
        User.findOne = priorFindOne;
        if (priorSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = priorSecret;
    }
});
