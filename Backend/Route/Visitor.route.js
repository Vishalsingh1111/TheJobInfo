import express from "express";
import { getTotalVisitors, recordVisitor } from "../Controller/Visitor.controller.js";

const router = express.Router();

router.get("/", getTotalVisitors);
router.post("/", recordVisitor);

export default router;
