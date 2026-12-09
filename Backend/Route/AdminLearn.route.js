import express from "express";
import multer from "multer";
import { requireAdmin } from "../Middleware/auth.js";
import {
    adminDeleteCheatSheet,
    adminDeleteRoadmap,
    adminCreateLanguage,
    adminDeleteLanguage,
    adminListCheatSheets,
    adminListLanguages,
    adminListRoadmaps,
    adminPublishRoadmap,
    adminReviewRoadmap,
    adminReviewCheatSheet,
    adminGenerateRoadmap,
    adminGenerateCheatSheet,
    adminPublishCheatSheet,
    adminSaveCheatSheet,
    adminSaveRoadmap,
    adminUpdateLanguage,
} from "../Controller/Learn.controller.js";

const router = express.Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, callback) => {
        const supportedTypes = ["application/pdf", "image/jpeg", "image/png"];
        if (supportedTypes.includes(file.mimetype)) callback(null, true);
        else callback(new Error("Upload a PDF, JPG, or PNG file."));
    },
});
const uploadCheatSheetAssets = (req, res, next) => upload.array("assets", 10)(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.code === "LIMIT_FILE_SIZE" ? "Each file must be 20 MB or smaller." : error.message });
    next();
});
export { uploadCheatSheetAssets };
router.use(requireAdmin);
router.get("/languages", adminListLanguages);
router.post("/languages", adminCreateLanguage);
router.put("/languages/:id", adminUpdateLanguage);
router.delete("/languages/:id", adminDeleteLanguage);
router.get("/cheat-sheets", adminListCheatSheets);
router.post("/cheat-sheets", uploadCheatSheetAssets, adminSaveCheatSheet);
router.put("/cheat-sheets/:id", uploadCheatSheetAssets, adminSaveCheatSheet);
router.post("/cheat-sheets/generate", adminGenerateCheatSheet);
router.patch("/cheat-sheets/:id/review", adminReviewCheatSheet);
router.patch("/cheat-sheets/:id/publish", adminPublishCheatSheet);
router.delete("/cheat-sheets/:id", adminDeleteCheatSheet);
router.get("/roadmaps", adminListRoadmaps);
router.post("/roadmaps/generate", adminGenerateRoadmap);
router.post("/roadmaps", adminSaveRoadmap);
router.put("/roadmaps/:id", adminSaveRoadmap);
router.patch("/roadmaps/:id/review", adminReviewRoadmap);
router.patch("/roadmaps/:id/publish", adminPublishRoadmap);
router.delete("/roadmaps/:id", adminDeleteRoadmap);
export default router;
