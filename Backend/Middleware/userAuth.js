import { verifyGoogleSessionToken } from "../Utils/googleAuth.js";
import { findUserForSession } from "../Utils/userSession.js";

export function requireUser(req, res, next) {
    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(503).json({ error: "User authentication is not configured" });

    const token = req.cookies?.tji_user_session;
    if (!token) return res.status(401).json({ error: "Authentication required" });

    let claims;
    try {
        claims = verifyGoogleSessionToken(token, secret);
    } catch {
        return res.status(401).json({ error: "Invalid or expired authentication session" });
    }

    findUserForSession(claims.sub, "_id isActive")
        .then((user) => {
            if (!user) return res.status(401).json({ error: "User account not found" });
            if (!user.isActive) return res.status(403).json({ error: "User account is deactivated" });
            req.user = user;
            return next();
        })
        .catch(next);
}
