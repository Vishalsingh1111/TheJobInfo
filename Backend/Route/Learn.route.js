import express from "express";
import { getCheatSheet, getCheatSheets, getHome, getLanguageTopics, getLearnSitemap, getRoadmap, getTopic } from "../Controller/Learn.controller.js";

const router = express.Router();
router.get("/home", getHome);
router.get("/sitemap", getLearnSitemap);
router.get("/cheat-sheets", getCheatSheets);
router.get("/cheat-sheets/:slug", getCheatSheet);
router.get("/languages/:slug/topics", getLanguageTopics);
router.get("/topics/:topic", getTopic);
router.get("/roadmaps/:slug", getRoadmap);
export default router;
