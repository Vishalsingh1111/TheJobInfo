import express from "express";
import rateLimit from "express-rate-limit";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { randomBytes, timingSafeEqual } from "node:crypto";
import User from "../Modal/User.modal.js";
import {
    createGoogleSessionToken,
    getSafeReturnTo,
    isGoogleSignInRequired,
    verifyGoogleSessionToken,
} from "../Utils/googleAuth.js";
import { findUserForSession } from "../Utils/userSession.js";

const router = express.Router();
const stateCookieName = "tji_google_oauth_state";
const sessionCookieName = "tji_user_session";
const stateAudience = "thejobinfo-google-oauth-state";
const getStateCookieOptions = () => ({
    httpOnly: true,
    maxAge: 5 * 60 * 1000,
    path: "/auth/google/callback",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
});
const getSessionCookieOptions = () => ({
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
});
function clearAuthCookie(res, name, options) {
    const cookieOptions = { ...options };
    delete cookieOptions.maxAge;
    res.clearCookie(name, cookieOptions);
}
const googleLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many sign-in attempts. Try again later." },
});

function getAuthConfig() {
    const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, JWT_SECRET } = process.env;
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI || !JWT_SECRET) {
        throw new Error("Google sign-in is not configured");
    }
    return {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        redirectUri: GOOGLE_REDIRECT_URI,
        jwtSecret: JWT_SECRET,
    };
}

function getFrontendUrl() {
    const frontendUrl = process.env.FRONTEND_URL ||
        (process.env.NODE_ENV === "production" ? "https://thejobinfo.in" : "http://localhost:5173");
    const parsedUrl = new URL(frontendUrl);
    if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
        throw new Error("FRONTEND_URL must be a valid HTTP(S) origin");
    }
    return parsedUrl;
}

function redirectToFrontend(res, returnTo, error) {
    const destination = new URL(getSafeReturnTo(returnTo), getFrontendUrl());
    if (error) destination.searchParams.set("authError", "google-sign-in-failed");
    return res.redirect(destination.toString());
}

router.get("/google", googleLoginLimiter, (req, res) => {
    try {
        const config = getAuthConfig();
        const nonce = randomBytes(32).toString("base64url");
        const state = jwt.sign(
            { nonce, returnTo: getSafeReturnTo(req.query.returnTo) },
            config.jwtSecret,
            { expiresIn: "5m", audience: stateAudience }
        );
        const oauthClient = new OAuth2Client(config.clientId, config.clientSecret, config.redirectUri);

        res.cookie(stateCookieName, nonce, getStateCookieOptions());
        return res.redirect(oauthClient.generateAuthUrl({
            access_type: "online",
            prompt: "select_account",
            scope: ["openid", "email", "profile"],
            state,
        }));
    } catch (error) {
        console.error("Could not start Google sign-in:", error.message);
        return res.status(503).json({ error: "Google sign-in is not configured" });
    }
});

router.get("/google/callback", googleLoginLimiter, async (req, res) => {
    let returnTo = "/";
    try {
        const config = getAuthConfig();
        const state = jwt.verify(String(req.query.state || ""), config.jwtSecret, {
            audience: stateAudience,
        });
        returnTo = getSafeReturnTo(state.returnTo);

        const cookieNonce = req.cookies?.[stateCookieName];
        const stateNonce = typeof state.nonce === "string" ? state.nonce : "";
        const cookieBuffer = Buffer.from(typeof cookieNonce === "string" ? cookieNonce : "");
        const stateBuffer = Buffer.from(stateNonce);
        if (!cookieBuffer.length || cookieBuffer.length !== stateBuffer.length || !timingSafeEqual(cookieBuffer, stateBuffer)) {
            throw new Error("OAuth state validation failed");
        }
        clearAuthCookie(res, stateCookieName, getStateCookieOptions());

        if (req.query.error || typeof req.query.code !== "string") {
            throw new Error("Google sign-in was not completed");
        }

        const oauthClient = new OAuth2Client(config.clientId, config.clientSecret, config.redirectUri);
        const { tokens } = await oauthClient.getToken(req.query.code);
        if (!tokens.id_token) throw new Error("Google did not return an ID token");

        const ticket = await oauthClient.verifyIdToken({
            idToken: tokens.id_token,
            audience: config.clientId,
        });
        const profile = ticket.getPayload();
        if (!profile?.sub || !profile.email || profile.email_verified !== true) {
            throw new Error("Google account does not have a verified email");
        }

        const user = await User.findOneAndUpdate(
            { googleId: profile.sub },
            {
                $set: {
                    email: profile.email,
                    name: profile.name || profile.email,
                    picture: profile.picture || "",
                    emailVerified: true,
                    lastLoginAt: new Date(),
                },
                $setOnInsert: { googleId: profile.sub },
            },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );
        if (!user.isActive) throw new Error("User account is deactivated");

        const sessionToken = createGoogleSessionToken({
            sub: String(user._id),
            email: user.email,
            name: user.name,
            picture: user.picture,
        }, config.jwtSecret);
        res.cookie(sessionCookieName, sessionToken, getSessionCookieOptions());
        return redirectToFrontend(res, returnTo);
    } catch (error) {
        console.error("Google sign-in callback failed:", error.message);
        clearAuthCookie(res, stateCookieName, getStateCookieOptions());
        try {
            return redirectToFrontend(res, returnTo, true);
        } catch (redirectError) {
            console.error("Could not return from Google sign-in:", redirectError.message);
            return res.status(503).send("Google sign-in is unavailable. Please try again later.");
        }
    }
});

router.post("/logout", (req, res) => {
    clearAuthCookie(res, sessionCookieName, getSessionCookieOptions());
    clearAuthCookie(res, stateCookieName, getStateCookieOptions());
    return res.status(204).end();
});

router.get("/me", async (req, res) => {
    const googleSignInRequired = isGoogleSignInRequired();
    const sendOptionalSignedOut = () => res.json({
        googleSignInRequired: false,
        supportEnabled: false,
        supportPopupCloseEnabled: process.env.SUPPORT_POPUP_CLOSE_ENABLED?.trim().toLowerCase() !== "false",
        user: null,
    });
    const token = req.cookies?.[sessionCookieName];
    if (!token && !googleSignInRequired) return sendOptionalSignedOut();

    let config;
    try {
        config = getAuthConfig();
    } catch {
        return res.status(503).json({ error: "User authentication is not configured" });
    }

    if (!token) return res.status(401).json({ error: "Authentication required" });
    let claims;
    try {
        claims = verifyGoogleSessionToken(token, config.jwtSecret);
    } catch {
        clearAuthCookie(res, sessionCookieName, getSessionCookieOptions());
        if (!googleSignInRequired) return sendOptionalSignedOut();
        return res.status(401).json({ error: "Invalid or expired authentication session" });
    }
    try {
        const user = await findUserForSession(
            claims.sub,
            "_id googleId email name picture emailVerified isActive isSupporter supporterUntil supporterLifetime supportPopup createdAt lastLoginAt"
        );
        if (!user) {
            clearAuthCookie(res, sessionCookieName, getSessionCookieOptions());
            if (!googleSignInRequired) return sendOptionalSignedOut();
            return res.status(401).json({ error: "User account not found" });
        }
        if (!user.isActive) {
            clearAuthCookie(res, sessionCookieName, getSessionCookieOptions());
            if (!googleSignInRequired) return sendOptionalSignedOut();
            return res.status(403).json({ error: "User account is deactivated" });
        }
        if (typeof user.name !== "string" || !user.name.trim()) {
            user.name = typeof claims.name === "string" && claims.name.trim()
                ? claims.name.trim()
                : user.email;
            await User.updateOne({ _id: user._id }, { $set: { name: user.name } });
        }
        if (String(user._id) !== claims.sub) {
            const upgradedToken = createGoogleSessionToken({
                sub: String(user._id),
                email: user.email,
                name: user.name,
                picture: user.picture,
            }, config.jwtSecret);
            res.cookie(sessionCookieName, upgradedToken, getSessionCookieOptions());
        }
        return res.json({
            googleSignInRequired,
            supportEnabled: googleSignInRequired && process.env.SUPPORT_ENABLED === "true",
            supportPopupCloseEnabled: process.env.SUPPORT_POPUP_CLOSE_ENABLED?.trim().toLowerCase() !== "false",
            user: {
                id: String(user._id),
                email: user.email,
                name: user.name,
                picture: user.picture,
                emailVerified: user.emailVerified,
                isSupporter: Boolean(user.supporterLifetime || (user.isSupporter && user.supporterUntil && user.supporterUntil > new Date())),
                supporterUntil: user.supporterLifetime ? null : user.supporterUntil,
                supporterLifetime: Boolean(user.supporterLifetime),
                supportPopup: {
                    lastShownAt: user.supportPopup?.lastShownAt || null,
                    dismissedUntil: user.supportPopup?.dismissedUntil || null,
                    never: Boolean(user.supportPopup?.never),
                },
                createdAt: user.createdAt,
                lastLoginAt: user.lastLoginAt,
            },
        });
    } catch (error) {
        console.error("Could not load authenticated user:", error.message);
        return res.status(500).json({ error: "Could not load user profile" });
    }
});

export default router;
