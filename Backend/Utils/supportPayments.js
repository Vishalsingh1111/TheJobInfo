import { randomInt } from "node:crypto";

const LEGACY_SUPPORT_TIERS = [
    { amount: 10, days: 30, label: "1 month" },
    { amount: 20, days: 90, label: "3 months" },
    { amount: 30, days: 180, label: "6 months" },
    { amount: 50, days: 365, label: "1 year" },
];
const REFERENCE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const MAX_SUPPORT_AMOUNT = 100000;
const MAX_SUPPORT_DURATION_MONTHS = 120;

function getIntegerSetting(name, defaultValue, maximum, legacyName) {
    const configuredValue = process.env[name];
    const legacyValue = legacyName ? process.env[legacyName] : undefined;
    const raw = configuredValue === undefined || configuredValue.trim() === ""
        ? legacyValue
        : configuredValue;
    const value = raw === undefined || raw.trim() === "" ? defaultValue : Number(raw);
    if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
        throw new Error(`${name} must be an integer between 1 and ${maximum}`);
    }
    return value;
}

export function isSupportEnabled() {
    return process.env.SUPPORT_ENABLED === "true";
}

export function requireSupportEnabled(_req, res, next) {
    if (!isSupportEnabled()) {
        return res.status(503).json({ error: "Support payments are currently disabled." });
    }
    return next();
}

export function getSupportAmounts() {
    return [getIntegerSetting("SUPPORT_AMOUNT", 10, MAX_SUPPORT_AMOUNT, "SUPPORT_AMOUNTS")];
}

export function getSupportDurationMonths() {
    return getIntegerSetting("SUPPORT_DURATION_MONTHS", 1, MAX_SUPPORT_DURATION_MONTHS);
}

export function getSupportTier(amount, months) {
    if (Number.isInteger(months) && months >= 1 && months <= MAX_SUPPORT_DURATION_MONTHS) {
        return {
            amount,
            days: months * 30,
            label: `${months} month${months === 1 ? "" : "s"}`,
        };
    }
    return LEGACY_SUPPORT_TIERS.find((tier) => tier.amount === amount) || null;
}

export function getSupportPaymentConfig() {
    const upiId = String(process.env.UPI_ID || "").trim();
    const payeeName = String(process.env.UPI_PAYEE_NAME || "TheJobInfo").trim();
    if (!/^[\w.-]{2,100}@[A-Za-z0-9.-]{2,100}$/.test(upiId)) {
        throw new Error("UPI_ID is missing or invalid");
    }
    if (!payeeName || payeeName.length > 100) throw new Error("UPI_PAYEE_NAME is invalid");
    const amounts = getSupportAmounts();
    const durationMonths = getSupportDurationMonths();
    return {
        upiId,
        payeeName,
        amounts,
        durationMonths,
        tiers: amounts.map((amount) => getSupportTier(amount, durationMonths)),
    };
}

export function formatPaise(amountPaise) {
    const rupees = Math.floor(amountPaise / 100);
    const paise = amountPaise % 100;
    return paise ? `${rupees}.${String(paise).padStart(2, "0")}` : String(rupees);
}

export function buildUpiLink({ upiId, payeeName, amount, reference }) {
    const params = new URLSearchParams({
        pa: upiId,
        pn: payeeName,
        am: amount,
        cu: "INR",
        tn: reference,
    });
    return `upi://pay?${params.toString()}`;
}

export function createPaymentReference() {
    return `TJI-${Array.from({ length: 4 }, () => REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)]).join("")}`;
}

export function hasValidImageSignature(buffer, mimetype) {
    if (mimetype === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (mimetype === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (mimetype === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
    return false;
}

export function isDuplicateKeyError(error) {
    return error?.code === 11000;
}
