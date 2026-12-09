import express from "express";
import { requireAdmin } from "../Middleware/auth.js";
import {
    adminDeleteCheatSheet,
    adminDeleteLanguage,
    adminDeleteRoadmap,
    adminCreateLanguage,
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
import { uploadCheatSheetAssets } from "./AdminLearn.route.js";

const router = express.Router();
router.use(requireAdmin);
router.get("/languages", adminListLanguages);
router.post("/languages", adminCreateLanguage);
router.put("/languages/:id", adminUpdateLanguage);
router.delete("/languages/:id", adminDeleteLanguage);
router.get("/cheatsheets", adminListCheatSheets);
router.post("/cheatsheets", uploadCheatSheetAssets, adminSaveCheatSheet);
router.put("/cheatsheets/:id", uploadCheatSheetAssets, adminSaveCheatSheet);
router.post("/cheatsheets/generate", adminGenerateCheatSheet);
router.patch("/cheatsheets/:id/review", adminReviewCheatSheet);
router.patch("/cheatsheets/:id/publish", adminPublishCheatSheet);
router.delete("/cheatsheets/:id", adminDeleteCheatSheet);
router.get("/roadmaps", adminListRoadmaps);
router.post("/roadmaps/generate", adminGenerateRoadmap);
router.post("/roadmaps", adminSaveRoadmap);
router.put("/roadmaps/:id", adminSaveRoadmap);
router.patch("/roadmaps/:id/review", adminReviewRoadmap);
router.patch("/roadmaps/:id/publish", adminPublishRoadmap);
router.delete("/roadmaps/:id", adminDeleteRoadmap);

export default router;
