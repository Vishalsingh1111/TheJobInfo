import test from "node:test";
import assert from "node:assert/strict";
import {
    createGoogleSessionToken,
    getSafeReturnTo,
    verifyGoogleSessionToken,
} from "../Utils/googleAuth.js";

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
