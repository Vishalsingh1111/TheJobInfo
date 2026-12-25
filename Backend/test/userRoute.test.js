import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import User from "../Modal/User.modal.js";
import userRouter from "../Route/User.route.js";
import { createGoogleSessionToken } from "../Utils/googleAuth.js";

test("activity route returns 401 if the account is removed after session validation", async () => {
    const priorSecret = process.env.JWT_SECRET;
    const priorFindById = User.findById;
    const secret = "test-user-session-secret";
    const userId = "64f123456789abcdef012345";
    process.env.JWT_SECRET = secret;
    let lookups = 0;
    User.findById = () => {
        lookups += 1;
        if (lookups === 1) {
            return { select: async () => ({ _id: userId, isActive: true }) };
        }
        return Promise.resolve(null);
    };

    const app = express();
    app.use(cookieParser());
    app.use("/user", userRouter);
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once("listening", resolve));
        const { port } = server.address();
        const token = createGoogleSessionToken({ sub: userId, email: "reader@example.com" }, secret);
        const response = await fetch(`http://127.0.0.1:${port}/user/activity`, {
            headers: { Cookie: `tji_user_session=${token}` },
        });

        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), { error: "User account not found" });
    } finally {
        await new Promise((resolve) => server.close(resolve));
        User.findById = priorFindById;
        if (priorSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = priorSecret;
    }
});

test("legacy activity migration updates only activity fields on incomplete user records", async () => {
    const priorSecret = process.env.JWT_SECRET;
    const priorFindById = User.findById;
    const priorFindOneAndUpdate = User.findOneAndUpdate;
    const secret = "test-user-session-secret";
    const userId = "64f123456789abcdef012345";
    process.env.JWT_SECRET = secret;
    let lookups = 0;
    let saveCalled = false;
    const legacyUser = {
        _id: userId,
        isActive: true,
        activity: { legacyMigrationCompleted: false },
        save: async () => { saveCalled = true; throw new Error("name is required"); },
    };
    User.findById = () => {
        lookups += 1;
        if (lookups === 1) return { select: async () => ({ _id: userId, isActive: true }) };
        return Promise.resolve(legacyUser);
    };
    User.findOneAndUpdate = async (filter, update) => {
        assert.equal(filter["activity.legacyMigrationCompleted"].$ne, true);
        assert.equal(update.$set["activity.legacyMigrationCompleted"], true);
        return {
            activity: {
                ...update.$set["activity"],
                savedJobs: [],
                alerts: [],
                completedCheatSheets: [],
                roadmapProgress: {},
                legacyMigrationCompleted: true,
            },
        };
    };

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use("/user", userRouter);
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once("listening", resolve));
        const { port } = server.address();
        const token = createGoogleSessionToken({ sub: userId, email: "reader@example.com" }, secret);
        const response = await fetch(`http://127.0.0.1:${port}/user/activity/migrate`, {
            method: "POST",
            headers: {
                Cookie: `tji_user_session=${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
        });

        assert.equal(response.status, 200);
        assert.equal((await response.json()).legacyMigrationCompleted, true);
        assert.equal(saveCalled, false);
    } finally {
        await new Promise((resolve) => server.close(resolve));
        User.findById = priorFindById;
        User.findOneAndUpdate = priorFindOneAndUpdate;
        if (priorSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = priorSecret;
    }
});
