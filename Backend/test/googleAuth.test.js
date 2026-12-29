import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import authRouter from "../Route/Auth.route.js";
import User from "../Modal/User.modal.js";
import {
    createGoogleSessionToken,
    getSafeReturnTo,
    isGoogleSignInRequired,
    verifyGoogleSessionToken,
} from "../Utils/googleAuth.js";

test("Google sign-in is required by default and can be made optional", () => {
    const previousSetting = process.env.GOOGLE_SIGN_IN_REQUIRED;
    try {
        delete process.env.GOOGLE_SIGN_IN_REQUIRED;
        assert.equal(isGoogleSignInRequired(), true);
        process.env.GOOGLE_SIGN_IN_REQUIRED = "true";
        assert.equal(isGoogleSignInRequired(), true);
        process.env.GOOGLE_SIGN_IN_REQUIRED = " FALSE ";
        assert.equal(isGoogleSignInRequired(), false);
    } finally {
        if (previousSetting === undefined) delete process.env.GOOGLE_SIGN_IN_REQUIRED;
        else process.env.GOOGLE_SIGN_IN_REQUIRED = previousSetting;
    }
});

test("disabled Google sign-in allows an unauthenticated auth status check", async () => {
    const previousSetting = process.env.GOOGLE_SIGN_IN_REQUIRED;
    process.env.GOOGLE_SIGN_IN_REQUIRED = "false";
    const app = express();
    app.use("/auth", authRouter);
    const server = app.listen(0, "127.0.0.1");

    try {
        await once(server, "listening");
        const { port } = server.address();
        const response = await fetch(`http://127.0.0.1:${port}/auth/me`);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
            googleSignInRequired: false,
            supportEnabled: false,
            supportPopupCloseEnabled: true,
            user: null,
        });
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        if (previousSetting === undefined) delete process.env.GOOGLE_SIGN_IN_REQUIRED;
        else process.env.GOOGLE_SIGN_IN_REQUIRED = previousSetting;
    }
});

test("optional Google sign-in still recognizes a valid session", async () => {
    const previousEnv = Object.fromEntries(
        ["GOOGLE_SIGN_IN_REQUIRED", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "JWT_SECRET", "SUPPORT_ENABLED"]
            .map((key) => [key, process.env[key]])
    );
    const originalFindById = User.findById;
    const jwtSecret = "test-only-secret";
    const userId = "507f1f77bcf86cd799439011";
    const user = {
        _id: userId,
        googleId: "google-account-id",
        email: "reader@example.com",
        name: "Reader",
        picture: "https://example.com/avatar.png",
        emailVerified: true,
        isActive: true,
        isSupporter: false,
        supporterLifetime: false,
        supporterUntil: null,
        supportPopup: {},
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        lastLoginAt: new Date("2026-01-02T00:00:00.000Z"),
    };
    User.findById = () => ({ select: async () => user });
    process.env.GOOGLE_SIGN_IN_REQUIRED = "false";
    process.env.GOOGLE_CLIENT_ID = "test-client";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    process.env.GOOGLE_REDIRECT_URI = "http://localhost:4000/auth/google/callback";
    process.env.JWT_SECRET = jwtSecret;
    process.env.SUPPORT_ENABLED = "true";

    const app = express();
    app.use(cookieParser());
    app.use("/auth", authRouter);
    const server = app.listen(0, "127.0.0.1");

    try {
        await once(server, "listening");
        const { port } = server.address();
        const sessionToken = createGoogleSessionToken({
            sub: userId,
            email: user.email,
            name: user.name,
            picture: user.picture,
        }, jwtSecret);
        const response = await fetch(`http://127.0.0.1:${port}/auth/me`, {
            headers: { Cookie: `tji_user_session=${sessionToken}` },
        });
        const data = await response.json();

        assert.equal(response.status, 200);
        assert.equal(data.googleSignInRequired, false);
        assert.equal(data.user.id, userId);
        assert.equal(data.supportEnabled, false);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        User.findById = originalFindById;
        Object.entries(previousEnv).forEach(([key, value]) => {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        });
    }
});

test("Google sign-in preserves internal return destinations", () => {
    assert.equal(
        getSafeReturnTo("/blogs/interview-tips?sort=newest#comments"),
        "/blogs/interview-tips?sort=newest#comments"
    );
    assert.equal(getSafeReturnTo("/"), "/");
});

test("Google sign-in rejects external and malformed return destinations", () => {
    assert.equal(getSafeReturnTo("https://attacker.example"), "/");
    assert.equal(getSafeReturnTo("//attacker.example/path"), "/");
    assert.equal(getSafeReturnTo("/\\attacker.example"), "/");
    assert.equal(getSafeReturnTo(null), "/");
});

test("Google session tokens carry a verified user identity and expire", () => {
    const token = createGoogleSessionToken({
        sub: "google-account-id",
        email: "reader@example.com",
        name: "Reader",
        picture: "https://example.com/avatar.png",
    }, "test-only-secret");
    const claims = verifyGoogleSessionToken(token, "test-only-secret");

    assert.equal(claims.sub, "google-account-id");
    assert.equal(claims.email, "reader@example.com");
    assert.equal(claims.role, "user");
    assert.throws(() => verifyGoogleSessionToken(token, "different-secret"));
});
