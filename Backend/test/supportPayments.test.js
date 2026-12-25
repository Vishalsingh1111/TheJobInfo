import test from "node:test";
import assert from "node:assert/strict";
import User from "../Modal/User.modal.js";
import SupportPayment from "../Modal/SupportPayment.modal.js";
import {
    buildUpiLink,
    formatPaise,
    getSupportAmounts,
    getSupportPaymentConfig,
    getSupportTier,
    hasValidImageSignature,
    isSupportEnabled,
    requireSupportEnabled,
} from "../Utils/supportPayments.js";

function withEnvironment(values, callback) {
    const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
    for (const [key, value] of Object.entries(values)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    try {
        return callback();
    } finally {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
}

test("support payment features are disabled unless the server flag is explicitly true", () => {
    withEnvironment({ SUPPORT_ENABLED: undefined }, () => {
        assert.equal(isSupportEnabled(), false);
        const res = {
            statusCode: 200,
            status(code) { this.statusCode = code; return this; },
            json(body) { this.body = body; return this; },
        };
        requireSupportEnabled({}, res, () => assert.fail("disabled support must not continue"));
        assert.equal(res.statusCode, 503);
        assert.match(res.body.error, /disabled/i);
    });
    withEnvironment({ SUPPORT_ENABLED: "true" }, () => assert.equal(isSupportEnabled(), true));
});

test("support configuration reads one amount and duration from the environment", () => {
    withEnvironment({
        SUPPORT_AMOUNT: "25",
        SUPPORT_DURATION_MONTHS: "2",
        UPI_ID: "support@bank",
        UPI_PAYEE_NAME: "The Job Info",
    }, () => {
        assert.deepEqual(getSupportAmounts(), [25]);
        assert.deepEqual(getSupportTier(30), { amount: 30, days: 180, label: "6 months" });
        assert.deepEqual(getSupportTier(25, 2), { amount: 25, days: 60, label: "2 months" });
        assert.deepEqual(getSupportPaymentConfig(), {
            upiId: "support@bank",
            payeeName: "The Job Info",
            amounts: [25],
            durationMonths: 2,
            tiers: [{ amount: 25, days: 60, label: "2 months" }],
        });
    });
    withEnvironment({ SUPPORT_AMOUNT: undefined, SUPPORT_AMOUNTS: undefined, SUPPORT_DURATION_MONTHS: undefined, UPI_ID: "support@bank" }, () => {
        assert.deepEqual(getSupportAmounts(), [10]);
        assert.equal(getSupportPaymentConfig().durationMonths, 1);
    });
    withEnvironment({ SUPPORT_AMOUNT: undefined, SUPPORT_AMOUNTS: "25", UPI_ID: "support@bank" }, () => {
        assert.deepEqual(getSupportAmounts(), [25]);
    });
    withEnvironment({ UPI_ID: "not-a-upi-id" }, () => assert.throws(() => getSupportPaymentConfig(), /UPI_ID/));
    withEnvironment({ SUPPORT_AMOUNT: "10,20", UPI_ID: "support@bank" }, () => {
        assert.throws(() => getSupportPaymentConfig(), /SUPPORT_AMOUNT/);
    });
    withEnvironment({ SUPPORT_AMOUNT: undefined, SUPPORT_AMOUNTS: "10,20", UPI_ID: "support@bank" }, () => {
        assert.throws(() => getSupportPaymentConfig(), /SUPPORT_AMOUNT/);
    });
    withEnvironment({ SUPPORT_DURATION_MONTHS: "0", UPI_ID: "support@bank" }, () => {
        assert.throws(() => getSupportPaymentConfig(), /SUPPORT_DURATION_MONTHS/);
    });
});

test("UPI links encode every parameter and preserve exact paise", () => {
    assert.equal(formatPaise(2037), "20.37");
    assert.equal(formatPaise(1000), "10");
    const link = new URL(buildUpiLink({
        upiId: "name+tag@bank",
        payeeName: "The Job Info",
        amount: "10",
        reference: "TJI-A1B2",
    }));
    assert.equal(link.protocol, "upi:");
    assert.equal(link.searchParams.get("pa"), "name+tag@bank");
    assert.equal(link.searchParams.get("pn"), "The Job Info");
    assert.equal(link.searchParams.get("am"), "10");
    assert.equal(link.searchParams.get("tn"), "TJI-A1B2");
});

test("payment model enforces payment statuses and active unique indexes", () => {
    const indexes = SupportPayment.schema.indexes();
    assert.deepEqual(SupportPayment.schema.path("status").enumValues, ["pending", "claimed", "verified", "rejected", "expired"]);
    assert.equal(SupportPayment.schema.path("utr").options.unique, true);
    assert.equal(SupportPayment.schema.path("payerName").options.maxlength, 120);
    assert.equal(SupportPayment.schema.path("payerContact").options.maxlength, 30);
    assert.equal(SupportPayment.schema.path("paymentDate").instance, "Date");
    assert.equal(SupportPayment.schema.path("supportMonths").options.max, 120);
    assert.equal(indexes.some(([keys, options]) => keys.amountPaise === 1 && options.unique === true), false);
    assert.equal(indexes.some(([keys, options]) =>
        keys.userId === 1 &&
        options.unique === true &&
        options.partialFilterExpression?.status === "pending"
    ), true);
    assert.equal(User.schema.path("supportPopup.never").instance, "Boolean");
    assert.equal(User.schema.path("supporterLifetime").defaultValue, false);
});

test("payment model allows repeated whole-rupee amounts and validates actual image signatures", () => {
    assert.equal(hasValidImageSignature(Buffer.from([0xff, 0xd8, 0xff, 0x00]), "image/jpeg"), true);
    assert.equal(hasValidImageSignature(Buffer.from("not an image"), "image/png"), false);
    assert.equal(hasValidImageSignature(Buffer.from("RIFFxxxxWEBP"), "image/webp"), true);
});
