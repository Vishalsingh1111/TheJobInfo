import jwt from "jsonwebtoken";

const SESSION_ISSUER = "thejobinfo";
const SESSION_AUDIENCE = "thejobinfo-web";

export function isGoogleSignInRequired() {
    return process.env.GOOGLE_SIGN_IN_REQUIRED?.trim().toLowerCase() !== "false";
}

export function getSafeReturnTo(value) {
    if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
        return "/";
    }

    try {
        const destination = new URL(value, "https://thejobinfo.invalid");
        return destination.origin === "https://thejobinfo.invalid"
            ? `${destination.pathname}${destination.search}${destination.hash}`
            : "/";
    } catch {
        return "/";
    }
}

export function createGoogleSessionToken(profile, secret) {
    return jwt.sign(
        {
            role: "user",
            email: profile.email,
            name: profile.name || "",
            picture: profile.picture || "",
        },
        secret,
        {
            subject: profile.sub,
            expiresIn: "7d",
            issuer: SESSION_ISSUER,
            audience: SESSION_AUDIENCE,
        }
    );
}

export function verifyGoogleSessionToken(token, secret) {
    const claims = jwt.verify(token, secret, {
        issuer: SESSION_ISSUER,
        audience: SESSION_AUDIENCE,
    });
    if (claims?.role !== "user" || !claims?.sub || !claims?.email) {
        throw new Error("Invalid user session");
    }
    return claims;
}
