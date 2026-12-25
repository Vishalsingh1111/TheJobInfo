import express from "express";
import { requireAdmin } from "../Middleware/auth.js";
import {
    approveSupportPayment,
    cancelSupporter,
    listSupportPayments,
    rejectSupportPayment,
} from "../Controller/AdminSupport.controller.js";
import { requireSupportEnabled } from "../Utils/supportPayments.js";

const router = express.Router();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

router.use(requireSupportEnabled, requireAdmin);
router.get("/", asyncRoute(listSupportPayments));
router.post("/:id/approve", asyncRoute(approveSupportPayment));
router.post("/:id/reject", asyncRoute(rejectSupportPayment));
router.post("/user/:id/cancel", asyncRoute(cancelSupporter));

export default router;
