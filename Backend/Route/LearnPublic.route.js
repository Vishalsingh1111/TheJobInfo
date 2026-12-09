import express from "express";
import {
    getCheatSheet,
    getCheatSheets,
    getLanguages,
    getRoadmap,
    getRoadmaps,
} from "../Controller/Learn.controller.js";

const router = express.Router();

router.get("/cheatsheets/languages", getLanguages);
router.get("/cheatsheets", getCheatSheets);
router.get("/cheatsheets/:language/:slug", getCheatSheet);
router.get("/roadmaps", getRoadmaps);
router.get("/roadmaps/:slug", getRoadmap);

export default router;
