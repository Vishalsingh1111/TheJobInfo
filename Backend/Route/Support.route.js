import express from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { requireUser } from "../Middleware/userAuth.js";
import {
    claimSupportPayment,
    createSupportIntent,
    getApplyLink,
    getMySupportStatus,
    getSupportConfig,
    getSupportHistory,
    updateSupportPopup,
} from "../Controller/Support.controller.js";
import { requireSupportEnabled } from "../Utils/supportPayments.js";

const router = express.Router();
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many support requests. Try again later." },
});
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) return callback(null, true);
        const error = new Error("Upload a JPG, PNG, or WebP screenshot.");
        error.status = 400;
        return callback(error);
    },
});

function asyncRoute(handler) {
    return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function parseScreenshot(req, res, next) {
    upload.single("screenshot")(req, res, (error) => {
        if (!error) return next();
        const message = error.code === "LIMIT_FILE_SIZE"
            ? "Screenshot must be 2 MB or smaller."
            : error.message || "Screenshot upload is invalid.";
        return res.status(error.status || 400).json({ error: message });
    });
}

router.use(limiter);
router.get("/config", getSupportConfig);
router.use(requireSupportEnabled, requireUser);
router.get("/me", asyncRoute(getMySupportStatus));
router.get("/history", asyncRoute(getSupportHistory));
router.post("/apply/:identifier", asyncRoute(getApplyLink));
router.post("/intent", asyncRoute(createSupportIntent));
router.post("/:id/claim", parseScreenshot, asyncRoute(claimSupportPayment));
router.post("/popup", asyncRoute(updateSupportPopup));

export default router;
