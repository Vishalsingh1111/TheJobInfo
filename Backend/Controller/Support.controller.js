import { randomUUID } from "node:crypto";
import cloudinary from "../config/cloudinary.config.js";
import Job from "../Modal/Job.modal.js";
import User from "../Modal/User.modal.js";
import SupportPayment from "../Modal/SupportPayment.modal.js";
import { notifySupportClaim } from "./Telegram.service.js";
import {
    buildUpiLink,
    createPaymentReference,
    formatPaise,
    getSupportPaymentConfig,
    getSupportTier,
    hasValidImageSignature,
    isDuplicateKeyError,
} from "../Utils/supportPayments.js";

const ACTIVE_INTENT_RETRIES = 20;
let legacyAmountIndexMigration;

function sendPayment(payment, config) {
    const amount = formatPaise(payment.amountPaise);
    return {
        id: String(payment._id),
        amount,
        baseAmount: payment.baseAmount,
        reference: payment.reference,
        createdAt: payment.createdAt,
        upiId: config.upiId,
        upiLink: buildUpiLink({ ...config, amount, reference: payment.reference }),
        expiresAt: payment.expiresAt,
        status: payment.status,
        payerName: payment.payerName || "",
        payerContact: payment.payerContact || "",
        paymentDate: payment.paymentDate || null,
        utr: payment.utr || "",
        rejectReason: payment.rejectReason || "",
        claimedAt: payment.claimedAt,
    };
}

function getIntegerEnv(name, defaultValue, maximum) {
    const raw = process.env[name];
    const value = raw === undefined || raw === "" ? defaultValue : Number(raw);
    if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
        throw new Error(`${name} must be an integer between 1 and ${maximum}`);
    }
    return value;
}

function getPopupStatus(user) {
    return {
        lastShownAt: user.supportPopup?.lastShownAt || null,
        dismissedUntil: user.supportPopup?.dismissedUntil || null,
        never: Boolean(user.supportPopup?.never),
    };
}

async function uploadScreenshot(file) {
    if (!file) return null;
    if (!hasValidImageSignature(file.buffer, file.mimetype)) {
        const error = new Error("Upload a valid JPG, PNG, or WebP image.");
        error.status = 400;
        throw error;
    }
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
        const error = new Error("Screenshot uploads are not configured. Remove the screenshot and submit again.");
        error.status = 503;
        throw error;
    }

    const publicId = `support/${randomUUID()}`;
    const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "support/payment-screenshots",
                public_id: publicId,
                resource_type: "image",
                type: "authenticated",
                overwrite: false,
            },
            (error, uploaded) => error ? reject(error) : resolve(uploaded)
        );
        stream.end(file.buffer);
    });
    return {
        publicId: result.public_id,
        url: cloudinary.url(result.public_id, {
            type: "authenticated",
            sign_url: true,
            secure: true,
            resource_type: "image",
        }),
    };
}

async function removeLegacyAmountIndex() {
    let indexes;
    try {
        indexes = await SupportPayment.collection.indexes();
    } catch (error) {
        if (error.code === 26) return;
        throw error;
    }
    const legacyIndex = indexes.find((index) => {
        const statuses = index.partialFilterExpression?.status?.$in;
        return index.unique === true &&
            index.key?.amountPaise === 1 &&
            Array.isArray(statuses) &&
            statuses.includes("pending") &&
            statuses.includes("claimed");
    });
    if (!legacyIndex) return;
    try {
        await SupportPayment.collection.dropIndex(legacyIndex.name);
    } catch (error) {
        if (error.code !== 27) throw error;
    }
}

function ensureLegacyAmountIndexRemoved() {
    if (!legacyAmountIndexMigration) {
        legacyAmountIndexMigration = removeLegacyAmountIndex();
    }
    return legacyAmountIndexMigration.catch((error) => {
        legacyAmountIndexMigration = null;
        throw error;
    });
}

export function getSupportConfig(_req, res) {
    if (process.env.SUPPORT_ENABLED !== "true") {
        return res.json({ enabled: false, amounts: [] });
    }
    try {
        const config = getSupportPaymentConfig();
        return res.json({
            enabled: true,
            amounts: config.amounts,
            upiId: config.upiId,
            payeeName: config.payeeName,
        });
    } catch (error) {
        return res.status(503).json({ enabled: true, error: error.message });
    }
}

export async function createSupportIntent(req, res) {
    let config;
    let maxIntents;
    let pendingHours;
    try {
        config = getSupportPaymentConfig();
        maxIntents = getIntegerEnv("SUPPORT_MAX_INTENTS_PER_DAY", 5, 100);
        pendingHours = getIntegerEnv("SUPPORT_PENDING_HOURS", 24, 168);
    } catch (error) {
        return res.status(503).json({ error: error.message });
    }

    const amount = req.body?.amount;
    if (typeof amount !== "number" || !Number.isSafeInteger(amount) || !config.amounts.includes(amount)) {
        return res.status(400).json({ error: "Choose one of the available support amounts." });
    }

    try {
        await ensureLegacyAmountIndexRemoved();
    } catch (error) {
        console.error("[support] Could not remove the legacy unique amount index:", error.name);
        return res.status(503).json({ error: "Support payment amounts are temporarily unavailable. Please try again shortly." });
    }

    const now = new Date();
    const existing = await SupportPayment.findOne({
        userId: req.user._id,
        status: "pending",
        expiresAt: { $gt: now },
    }).sort({ createdAt: -1 });
    if (existing) {
        const existingTier = getSupportTier(existing.baseAmount, existing.supportMonths);
        const configuredTier = config.tiers[0];
        if (
            existing.baseAmount === amount &&
            existing.amountPaise === amount * 100 &&
            existingTier?.days === configuredTier?.days
        ) {
            return res.json(sendPayment(existing, config));
        }
        await SupportPayment.updateOne(
            { _id: existing._id, status: "pending" },
            { $set: { status: "expired" } }
        );
    }

    await SupportPayment.updateMany(
        { userId: req.user._id, status: "pending", expiresAt: { $lte: now } },
        { $set: { status: "expired" } }
    );

    const day = now.toISOString().slice(0, 10);
    const user = await User.findOneAndUpdate(
        {
            _id: req.user._id,
            isActive: true,
            $or: [
                { supportIntentDay: { $ne: day } },
                { supportIntentCount: { $lt: maxIntents } },
            ],
        },
        [{
            $set: {
                supportIntentCount: {
                    $cond: [
                        { $eq: ["$supportIntentDay", day] },
                        { $add: [{ $ifNull: ["$supportIntentCount", 0] }, 1] },
                        1,
                    ],
                },
                supportIntentDay: day,
            },
        }],
        { new: true }
    );
    if (!user) return res.status(429).json({ error: "You have reached today's support payment limit." });

    const expiresAt = new Date(now.getTime() + pendingHours * 60 * 60 * 1000);
    for (let attempt = 0; attempt < ACTIVE_INTENT_RETRIES; attempt += 1) {
        const payment = new SupportPayment({
            userId: req.user._id,
            baseAmount: amount,
            amountPaise: amount * 100,
            supportMonths: config.durationMonths,
            reference: createPaymentReference(),
            expiresAt,
        });
        try {
            await payment.save();
            return res.status(201).json(sendPayment(payment, config));
        } catch (error) {
            if (!isDuplicateKeyError(error)) throw error;
            const concurrentIntent = await SupportPayment.findOne({
                userId: req.user._id,
                status: "pending",
                expiresAt: { $gt: new Date() },
            }).sort({ createdAt: -1 });
            if (concurrentIntent) return res.json(sendPayment(concurrentIntent, config));
        }
    }
    return res.status(409).json({ error: "Please try again in a few minutes." });
}

export async function claimSupportPayment(req, res) {
    const { id } = req.params;
    if (!/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ error: "Invalid payment ID." });
    const payerName = typeof req.body?.payerName === "string" ? req.body.payerName.trim() : "";
    const payerContact = typeof req.body?.payerContact === "string" ? req.body.payerContact.trim() : "";
    const paymentDate = typeof req.body?.paymentDate === "string" ? new Date(req.body.paymentDate) : null;
    const utr = typeof req.body?.utr === "string" ? req.body.utr.trim() : "";
    if (utr && !/^\d{12}$/.test(utr)) return res.status(400).json({ error: "UTR must contain exactly 12 digits when provided." });
    if (!req.file) return res.status(400).json({ error: "Upload a payment screenshot to submit this support request." });

    const payment = await SupportPayment.findOne({ _id: id, userId: req.user._id });
    if (!payment) return res.status(404).json({ error: "Payment intent not found." });
    if (!["pending", "rejected"].includes(payment.status)) {
        return res.status(409).json({ error: "This payment can no longer be claimed." });
    }
    const isRejectedRetry = payment.status === "rejected";
    const hasReceiptMetadata = Boolean(payerName || payerContact || req.body?.paymentDate);
    if (isRejectedRetry || hasReceiptMetadata) {
        const contactDigits = payerContact.replace(/\D/g, "");
        if (!payerName || payerName.length > 120) return res.status(400).json({ error: "Enter the name shown on your payment." });
        if (!/^[+\d().\-\s]{7,30}$/.test(payerContact) || contactDigits.length < 7 || contactDigits.length > 15) {
            return res.status(400).json({ error: "Enter a valid contact number." });
        }
        if (!paymentDate || !Number.isFinite(paymentDate.getTime()) || paymentDate.getTime() > Date.now() + 5 * 60 * 1000) {
            return res.status(400).json({ error: "Enter a valid payment date and time that is not in the future." });
        }
    }
    if (!isRejectedRetry && payment.expiresAt <= new Date()) {
        await SupportPayment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "expired" } });
        return res.status(409).json({ error: "This payment intent has expired. Start a new support payment." });
    }
    if (utr && await SupportPayment.exists({ utr, _id: { $ne: payment._id } })) {
        return res.status(409).json({ error: "This UTR was already used." });
    }

    const screenshot = await uploadScreenshot(req.file);
    const previousScreenshotPublicId = payment.screenshotPublicId;
    try {
        const claimedPayment = await SupportPayment.findOneAndUpdate(
            {
                _id: payment._id,
                userId: req.user._id,
                status: payment.status,
                ...(isRejectedRetry ? {} : { expiresAt: { $gt: new Date() } }),
            },
            {
                $set: {
                    status: "claimed",
                    rejectReason: "",
                    payerName,
                    payerContact,
                    paymentDate,
                    ...(utr ? { utr } : {}),
                    claimedAt: new Date(),
                    ...(screenshot ? { screenshotUrl: screenshot.url, screenshotPublicId: screenshot.publicId } : {}),
                },
                ...(!utr ? { $unset: { utr: 1 } } : {}),
            },
            { new: true, runValidators: true }
        );
        if (!claimedPayment) {
            if (screenshot) {
                await cloudinary.uploader.destroy(screenshot.publicId, { resource_type: "image", type: "authenticated" })
                    .catch(() => console.error("[support] Could not clean up an unused screenshot."));
            }
            return res.status(409).json({ error: "This payment can no longer be claimed." });
        }

        if (screenshot && previousScreenshotPublicId && previousScreenshotPublicId !== screenshot.publicId) {
            await cloudinary.uploader.destroy(previousScreenshotPublicId, { resource_type: "image", type: "authenticated" })
                .catch(() => console.error("[support] Could not remove the replaced payment screenshot."));
        }
        void notifySupportClaim({
            reference: claimedPayment.reference,
            amount: formatPaise(claimedPayment.amountPaise),
            utr,
        });
        return res.json(sendPayment(claimedPayment, getSupportPaymentConfig()));
    } catch (error) {
        if (screenshot) {
            await cloudinary.uploader.destroy(screenshot.publicId, { resource_type: "image", type: "authenticated" })
                .catch(() => console.error("[support] Could not clean up an unsuccessful screenshot upload."));
        }
        if (isDuplicateKeyError(error)) return res.status(409).json({ error: "This UTR was already used." });
        throw error;
    }
}

export async function getMySupportStatus(req, res) {
    const [user, latestPayment] = await Promise.all([
        User.findById(req.user._id).select("isSupporter supporterUntil supporterLifetime supportPopup"),
        SupportPayment.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
    ]);
    if (!user) return res.status(401).json({ error: "User account not found." });
    const now = new Date();
    const isSupporter = Boolean(user.supporterLifetime || (user.isSupporter && user.supporterUntil && user.supporterUntil > now));
    return res.json({
        isSupporter,
        supporterUntil: user.supporterLifetime ? null : user.supporterUntil,
        supporterLifetime: Boolean(user.supporterLifetime),
        popup: getPopupStatus(user),
        latestPayment: latestPayment ? sendPayment(latestPayment, getSupportPaymentConfig()) : null,
    });
}

export async function getApplyLink(req, res) {
    const identifier = String(req.params.identifier || "");
    if (!identifier || identifier.length > 180) {
        return res.status(400).json({ error: "Choose a valid job listing." });
    }

    const jobFilter = /^[a-f\d]{24}$/i.test(identifier)
        ? { $or: [{ _id: identifier }, { slug: identifier }] }
        : { slug: identifier };
    const job = await Job.findOne(jobFilter).select("applyLink expiresAt");
    if (!job) return res.status(404).json({ error: "Job listing not found." });
    if (job.expiresAt && job.expiresAt < new Date()) {
        return res.status(410).json({ error: "This job is no longer accepting applications." });
    }
    if (!job.applyLink) return res.status(404).json({ error: "This job has no application link." });

    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const activeSupportExpression = {
        $or: [
            { $eq: ["$supporterLifetime", true] },
            {
                $and: [
                    { $eq: ["$isSupporter", true] },
                    { $gt: ["$supporterUntil", now] },
                ],
            },
        ],
    };
    const user = await User.findOneAndUpdate(
        {
            _id: req.user._id,
            isActive: true,
            $or: [
                { supporterLifetime: true },
                { isSupporter: true, supporterUntil: { $gt: now } },
                { applyQuotaDay: { $ne: day } },
                { applyQuotaCount: { $lt: 1 } },
            ],
        },
        [{
            $set: {
                applyQuotaCount: {
                    $cond: [
                        activeSupportExpression,
                        { $ifNull: ["$applyQuotaCount", 0] },
                        {
                            $cond: [
                                { $eq: ["$applyQuotaDay", day] },
                                { $add: [{ $ifNull: ["$applyQuotaCount", 0] }, 1] },
                                1,
                            ],
                        },
                    ],
                },
                applyQuotaDay: {
                    $cond: [
                        activeSupportExpression,
                        { $ifNull: ["$applyQuotaDay", day] },
                        day,
                    ],
                },
            },
        }],
        { new: true }
    );
    if (!user) {
        return res.status(429).json({
            quotaExceeded: true,
            error: "Today's free apply quota has been used. Pay to get unlimited apply access.",
        });
    }

    return res.json({ applyLink: job.applyLink });
}

export async function getSupportHistory(req, res) {
    const payments = await SupportPayment.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .select("amountPaise baseAmount reference payerName payerContact paymentDate utr status rejectReason expiresAt claimedAt verifiedAt createdAt")
        .lean();
    return res.json({
        payments: payments.map((payment) => ({
            id: String(payment._id),
            amount: formatPaise(payment.amountPaise),
            baseAmount: payment.baseAmount,
            payerName: payment.payerName || "",
            payerContact: payment.payerContact || "",
            paymentDate: payment.paymentDate || null,
            reference: payment.reference,
            utr: payment.utr || "",
            status: payment.status,
            rejectReason: payment.rejectReason,
            expiresAt: payment.expiresAt,
            claimedAt: payment.claimedAt,
            verifiedAt: payment.verifiedAt,
            createdAt: payment.createdAt,
        })),
    });
}

export async function updateSupportPopup(req, res) {
    const action = req.body?.action;
    if (!["shown", "later", "never"].includes(action)) {
        return res.status(400).json({ error: "Choose a valid support popup action." });
    }
    const now = new Date();
    const updates = action === "shown"
        ? { "supportPopup.lastShownAt": now }
        : action === "later"
            ? { "supportPopup.dismissedUntil": new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) }
            : { "supportPopup.never": true };
    await User.updateOne({ _id: req.user._id }, { $set: updates });
    return res.json({ action, popup: { ...updates } });
}
