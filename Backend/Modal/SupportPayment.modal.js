import mongoose from "mongoose";

const supportPaymentSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    baseAmount: { type: Number, required: true, min: 1 },
    amountPaise: { type: Number, required: true, min: 1 },
    supportMonths: { type: Number, min: 1, max: 120, validate: Number.isInteger },
    reference: { type: String, required: true, unique: true, trim: true },
    status: {
        type: String,
        enum: ["pending", "claimed", "verified", "rejected", "expired"],
        default: "pending",
        index: true,
    },
    payerName: { type: String, trim: true, maxlength: 120, default: "" },
    payerContact: { type: String, trim: true, maxlength: 30, default: "" },
    paymentDate: { type: Date, default: null },
    utr: { type: String, unique: true, sparse: true, match: /^\d{12}$/ },
    screenshotUrl: { type: String, default: "" },
    screenshotPublicId: { type: String, default: "" },
    rejectReason: { type: String, enum: ["", "UTR not found", "Amount mismatch", "Duplicate", "Other"], default: "" },
    expiresAt: { type: Date, required: true },
    claimedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: String, default: "" },
}, { timestamps: { createdAt: true, updatedAt: false } });

supportPaymentSchema.index(
    { userId: 1 },
    { unique: true, partialFilterExpression: { status: "pending" } }
);
supportPaymentSchema.index({ userId: 1, createdAt: -1 });

const SupportPayment = mongoose.model("SupportPayment", supportPaymentSchema);

export default SupportPayment;
