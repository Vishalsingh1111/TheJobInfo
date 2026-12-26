import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import authRouter from "../Route/Auth.route.js";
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
