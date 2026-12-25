import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.config.js";
import User from "../Modal/User.modal.js";
import SupportPayment from "../Modal/SupportPayment.modal.js";
import { formatPaise, getSupportTier, isDuplicateKeyError } from "../Utils/supportPayments.js";

const PAYMENT_STATUSES = ["pending", "claimed", "verified", "rejected", "expired"];
const REJECTION_REASONS = ["UTR not found", "Amount mismatch", "Duplicate", "Other"];
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class SupportActionError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

function getDefaultDays() {
    const days = Number(process.env.SUPPORT_DEFAULT_DAYS || 90);
    if (![30, 90, 180, 365].includes(days)) throw new Error("SUPPORT_DEFAULT_DAYS must be 30, 90, 180, or 365");
    return days;
}

function getPaymentDuration(payment) {
    const tier = getSupportTier(payment.baseAmount, payment.supportMonths);
    const days = tier?.days || getDefaultDays();
    return {
        days,
        term: tier?.label || `${days} days`,
    };
}

function serializePayment(payment) {
    const { days: supportDays, term: supportTerm } = getPaymentDuration(payment);
    const screenshotUrl = payment.screenshotPublicId
        ? cloudinary.url(payment.screenshotPublicId, {
            type: "authenticated",
            sign_url: true,
            secure: true,
            resource_type: "image",
        })
        : "";
    return {
        id: String(payment._id),
        user: payment.userId ? {
            id: String(payment.userId._id || payment.userId),
            name: payment.userId.name,
            email: payment.userId.email,
            isSupporter: Boolean(payment.userId.isSupporter),
            supporterUntil: payment.userId.supporterUntil || null,
            supporterLifetime: Boolean(payment.userId.supporterLifetime),
        } : null,
        amount: formatPaise(payment.amountPaise),
        baseAmount: payment.baseAmount,
        supportDays,
        supportTerm,
        payerName: payment.payerName || "",
        payerContact: payment.payerContact || "",
        paymentDate: payment.paymentDate || null,
        reference: payment.reference,
        utr: payment.utr || "",
        screenshotUrl,
        status: payment.status,
        rejectReason: payment.rejectReason || "",
        expiresAt: payment.expiresAt,
        claimedAt: payment.claimedAt,
        verifiedAt: payment.verifiedAt,
        verifiedBy: payment.verifiedBy,
        createdAt: payment.createdAt,
    };
}

export async function listSupportPayments(req, res) {
    try {
        const status = typeof req.query.status === "string" ? req.query.status : "";
        if (status && status !== "all" && !PAYMENT_STATUSES.includes(status)) {
            return res.status(400).json({ error: "Payment status is invalid." });
        }
        const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
        const filter = {};
        if (status && status !== "all") filter.status = status;
        if (query) {
            const regex = new RegExp(escapeRegex(query), "i");
            const matchingUsers = await User.find({ $or: [{ email: regex }, { name: regex }] }).select("_id").lean();
            filter.$or = [
                { utr: regex },
                { reference: regex },
                { payerName: regex },
                { payerContact: regex },
                { userId: { $in: matchingUsers.map((user) => user._id) } },
            ];
        }

        const latestVerifiedPipeline = [
            { $match: { status: "verified" } },
            { $sort: { createdAt: -1, _id: -1 } },
            { $group: { _id: "$userId", payment: { $first: "$$ROOT" } } },
            { $replaceRoot: { newRoot: "$payment" } },
            ...(query ? [{ $match: { $or: filter.$or } }] : []),
            {
                $facet: {
                    metadata: [{ $count: "total" }],
                    payments: [
                        { $sort: { createdAt: -1, _id: -1 } },
                        { $skip: (page - 1) * limit },
                        { $limit: limit },
                        {
                            $lookup: {
                                from: User.collection.name,
                                localField: "userId",
                                foreignField: "_id",
                                as: "userId",
                                pipeline: [{
                                    $project: {
                                        name: 1,
                                        email: 1,
                                        isSupporter: 1,
                                        supporterUntil: 1,
                                        supporterLifetime: 1,
                                    },
                                }],
                            },
                        },
                        { $unwind: { path: "$userId", preserveNullAndEmptyArrays: true } },
                    ],
                },
            },
        ];
        const listingPromise = status === "verified"
            ? SupportPayment.aggregate(latestVerifiedPipeline).then(([result = {}]) => ({
                payments: result.payments || [],
                total: result.metadata?.[0]?.total || 0,
            }))
            : Promise.all([
                SupportPayment.countDocuments(filter),
                SupportPayment.find(filter)
                    .populate("userId", "name email isSupporter supporterUntil supporterLifetime")
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
            ]).then(([total, payments]) => ({ total, payments }));

        const monthStart = new Date();
        monthStart.setUTCDate(1);
        monthStart.setUTCHours(0, 0, 0, 0);
        const [listing, statusCounts, verifiedUserCounts, monthlyTotal, activeSupporters] = await Promise.all([
            listingPromise,
            SupportPayment.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } },
            ]),
            SupportPayment.aggregate([
                { $match: { status: "verified" } },
                { $group: { _id: "$userId" } },
                { $count: "count" },
            ]),
            SupportPayment.aggregate([
                { $match: { status: "verified", verifiedAt: { $gte: monthStart } } },
                { $group: { _id: null, amountPaise: { $sum: "$amountPaise" } } },
            ]),
            User.countDocuments({
                isSupporter: true,
                $or: [{ supporterLifetime: true }, { supporterUntil: { $gt: new Date() } }],
            }),
        ]);
        const counts = Object.fromEntries(PAYMENT_STATUSES.map((value) => [value, 0]));
        for (const entry of statusCounts) counts[entry._id] = entry.count;
        counts.verified = verifiedUserCounts[0]?.count || 0;
        return res.json({
            payments: listing.payments.map(serializePayment),
            page,
            limit,
            total: listing.total,
            pages: Math.ceil(listing.total / limit),
            counts,
            stats: {
                awaitingVerification: counts.claimed,
                verifiedThisMonth: formatPaise(monthlyTotal[0]?.amountPaise || 0),
                activeSupporters,
                rejectedOrExpired: counts.rejected + counts.expired,
            },
            settings: { defaultDays: getDefaultDays() },
        });
    } catch (error) {
        console.error("[support] Could not list payments:", error.name);
        return res.status(500).json({ error: "Could not load support payments." });
    }
}

function isTransactionUnavailable(error) {
    return error?.code === 20 ||
        /transaction numbers are only allowed|replica set|mongos/i.test(error?.message || "");
}

async function applyApproval(paymentId, adminId, session) {
    const paymentQuery = SupportPayment.findOne({ _id: paymentId, status: { $in: ["claimed", "rejected"] } });
    const payment = session ? await paymentQuery.session(session) : await paymentQuery;
    if (!payment) throw new SupportActionError("Only claimed or rejected payments can be approved.", 409);
    const userQuery = User.findById(payment.userId);
    const user = session ? await userQuery.session(session) : await userQuery;
    if (!user) throw new SupportActionError("The payment user no longer exists.", 404);

    const { days: duration } = getPaymentDuration(payment);
    const now = new Date();
    payment.status = "verified";
    payment.verifiedAt = now;
    payment.verifiedBy = String(adminId);
    payment.rejectReason = "";

    user.isSupporter = true;
    if (!user.supporterLifetime) {
        const currentEnd = user.supporterUntil && user.supporterUntil > now ? user.supporterUntil : now;
        user.supporterUntil = new Date(currentEnd.getTime() + duration * 24 * 60 * 60 * 1000);
    }
    if (session) {
        await user.save({ session });
        await payment.save({ session });
    } else {
        await payment.save();
        try {
            await user.save();
        } catch (error) {
            await SupportPayment.updateOne(
                { _id: payment._id, status: "verified", verifiedAt: now, verifiedBy: String(adminId) },
                { $set: { status: "claimed", verifiedAt: null, verifiedBy: "" } }
            );
            throw error;
        }
    }
    return { payment, user };
}

async function applyApprovalWithoutTransaction(paymentId, adminId) {
    const payment = await SupportPayment.findOne({ _id: paymentId, status: { $in: ["claimed", "rejected"] } });
    if (!payment) throw new SupportActionError("Only claimed or rejected payments can be approved.", 409);
    const { days: duration } = getPaymentDuration(payment);
    const originalStatus = payment.status;
    const originalRejectReason = payment.rejectReason;
    const now = new Date();
    const verifiedPayment = await SupportPayment.findOneAndUpdate(
        { _id: paymentId, status: originalStatus },
        { $set: { status: "verified", verifiedAt: now, verifiedBy: String(adminId), rejectReason: "" } },
        { new: true, runValidators: true }
    );
    if (!verifiedPayment) throw new SupportActionError("Only claimed or rejected payments can be approved.", 409);

    try {
        const user = await User.findOneAndUpdate(
            { _id: payment.userId },
            [{
                $set: {
                    isSupporter: true,
                    supporterUntil: {
                        $cond: [
                            { $eq: ["$supporterLifetime", true] },
                            "$supporterUntil",
                            {
                                $add: [
                                    { $max: [now, { $ifNull: ["$supporterUntil", now] }] },
                                    duration * 24 * 60 * 60 * 1000,
                                ],
                            },
                        ],
                    },
                },
            }],
            { new: true }
        );
        if (!user) throw new SupportActionError("The payment user no longer exists.", 404);
        return { payment: verifiedPayment, user };
    } catch (error) {
        try {
            await SupportPayment.updateOne(
                { _id: paymentId, status: "verified", verifiedAt: now, verifiedBy: String(adminId) },
                { $set: { status: originalStatus, verifiedAt: null, verifiedBy: "", rejectReason: originalRejectReason } }
            );
        } catch {
            console.error("[support] Could not roll back an incomplete approval.");
        }
        throw error;
    }
}

export async function approveSupportPayment(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid payment ID." });

    let session;
    try {
        session = await mongoose.startSession();
        let result;
        try {
            await session.withTransaction(async () => {
                result = await applyApproval(id, req.admin.id, session);
            });
        } catch (error) {
            if (!isTransactionUnavailable(error)) throw error;
            result = await applyApprovalWithoutTransaction(id, req.admin.id);
        }
        return res.json({
            payment: serializePayment(result.payment),
            user: {
                id: String(result.user._id),
                isSupporter: result.user.isSupporter,
                supporterUntil: result.user.supporterUntil,
                supporterLifetime: result.user.supporterLifetime,
            },
        });
    } catch (error) {
        if (error instanceof SupportActionError) return res.status(error.status).json({ error: error.message });
        if (isDuplicateKeyError(error)) return res.status(409).json({ error: "This payment has already been processed." });
        console.error("[support] Could not approve payment:", error.name);
        return res.status(500).json({ error: "Could not approve support payment." });
    } finally {
        if (session) await session.endSession();
    }
}

export async function rejectSupportPayment(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid payment ID." });
    const reason = req.body?.reason;
    if (typeof reason !== "string" || !REJECTION_REASONS.includes(reason)) {
        return res.status(400).json({ error: "Choose a valid rejection reason." });
    }
    try {
        const payment = await SupportPayment.findOneAndUpdate(
            { _id: id, status: "claimed" },
            { $set: { status: "rejected", rejectReason: reason } },
            { new: true, runValidators: true }
        ).populate("userId", "name email isSupporter supporterUntil supporterLifetime");
        if (!payment) return res.status(409).json({ error: "Only claimed payments can be rejected." });
        return res.json({ payment: serializePayment(payment) });
    } catch (error) {
        console.error("[support] Could not reject payment:", error.name);
        return res.status(500).json({ error: "Could not reject support payment." });
    }
}

export async function cancelSupporter(req, res) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid user ID." });
    try {
        const cancelledAt = new Date();
        const user = await User.findOneAndUpdate(
            {
                _id: id,
                $or: [
                    { supporterLifetime: true },
                    { isSupporter: true, supporterUntil: { $gt: cancelledAt } },
                ],
            },
            {
                $set: {
                    isSupporter: false,
                    supporterLifetime: false,
                    supporterUntil: cancelledAt,
                    "supportPopup.dismissedUntil": null,
                },
            },
            { new: true }
        );
        if (!user) return res.status(409).json({ error: "This user does not have an active Supporter badge." });
        return res.json({
            user: {
                id: String(user._id),
                isSupporter: false,
                supporterUntil: user.supporterUntil,
                supporterLifetime: false,
            },
        });
    } catch (error) {
        console.error("[support] Could not cancel Supporter badge:", error.name);
        return res.status(500).json({ error: "Could not cancel this Supporter badge." });
    }
}
