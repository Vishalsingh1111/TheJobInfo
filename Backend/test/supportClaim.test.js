import test from "node:test";
import assert from "node:assert/strict";
import cloudinary from "../config/cloudinary.config.js";
import SupportPayment from "../Modal/SupportPayment.modal.js";
import { claimSupportPayment } from "../Controller/Support.controller.js";

function createResponse() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test("claim requires a screenshot but accepts an omitted UTR", async () => {
    const request = {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { utr: "" },
        user: { _id: "user-id" },
    };
    const missingScreenshotResponse = createResponse();
    await claimSupportPayment(request, missingScreenshotResponse);
    assert.equal(missingScreenshotResponse.statusCode, 400);
    assert.match(missingScreenshotResponse.body.error, /screenshot/i);

    const originalFindOne = SupportPayment.findOne;
    SupportPayment.findOne = async () => null;
    try {
        const optionalUtrResponse = createResponse();
        await claimSupportPayment({
            ...request,
            file: { buffer: Buffer.from("image"), mimetype: "image/jpeg" },
        }, optionalUtrResponse);
        assert.equal(optionalUtrResponse.statusCode, 404);
        assert.match(optionalUtrResponse.body.error, /not found/i);
    } finally {
        SupportPayment.findOne = originalFindOne;
    }
});

test("a rejected claim can be resubmitted with the same UTR and updated receipt details", async () => {
    const paymentId = "507f1f77bcf86cd799439011";
    const payment = {
        _id: paymentId,
        userId: "user-id",
        baseAmount: 10,
        amountPaise: 1000,
        reference: "TJI-A1B2",
        status: "rejected",
        rejectReason: "Amount mismatch",
        expiresAt: new Date(0),
        screenshotPublicId: "old-screenshot",
    };
    const previous = {
        findOne: SupportPayment.findOne,
        exists: SupportPayment.exists,
        findOneAndUpdate: SupportPayment.findOneAndUpdate,
        uploadStream: cloudinary.uploader.upload_stream,
        destroy: cloudinary.uploader.destroy,
        url: cloudinary.url,
        env: Object.fromEntries([
            "CLOUDINARY_CLOUD_NAME",
            "CLOUDINARY_API_KEY",
            "CLOUDINARY_API_SECRET",
            "UPI_ID",
            "UPI_PAYEE_NAME",
            "SUPPORT_AMOUNT",
            "SUPPORT_DURATION_MONTHS",
            "SUPPORT_AMOUNTS",
            "TELEGRAM_BOT_TOKEN",
            "TELEGRAM_ADMIN_CHAT_ID",
        ].map((key) => [key, process.env[key]])),
    };
    process.env.CLOUDINARY_CLOUD_NAME = "test";
    process.env.CLOUDINARY_API_KEY = "test";
    process.env.CLOUDINARY_API_SECRET = "test";
    process.env.UPI_ID = "support@bank";
    process.env.UPI_PAYEE_NAME = "TheJobInfo";
    process.env.SUPPORT_AMOUNT = "10";
    process.env.SUPPORT_DURATION_MONTHS = "1";
    delete process.env.SUPPORT_AMOUNTS;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_ADMIN_CHAT_ID;
    cloudinary.uploader.upload_stream = (_options, callback) => ({
        end: () => callback(null, { public_id: "new-screenshot" }),
    });
    cloudinary.uploader.destroy = async () => ({ result: "ok" });
    cloudinary.url = () => "signed-screenshot-url";
    SupportPayment.findOne = async () => payment;
    SupportPayment.exists = async (filter) => {
        assert.equal(filter.utr, "123456789012");
        assert.deepEqual(filter._id, { $ne: paymentId });
        return false;
    };
    SupportPayment.findOneAndUpdate = async (filter, update) => {
        assert.equal(filter.status, "rejected");
        assert.equal(update.$set.status, "claimed");
        assert.equal(update.$set.rejectReason, "");
        assert.equal(update.$set.payerName, "Asha");
        assert.equal(update.$set.payerContact, "9876543210");
        assert.equal(update.$set.utr, "123456789012");
        assert.equal(update.$set.screenshotPublicId, "new-screenshot");
        return {
            ...payment,
            ...update.$set,
            status: "claimed",
        };
    };

    try {
        const response = createResponse();
        await claimSupportPayment({
            params: { id: paymentId },
            body: {
                utr: "123456789012",
                payerName: " Asha ",
                payerContact: "9876543210",
                paymentDate: new Date().toISOString(),
            },
            file: { buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]), mimetype: "image/jpeg" },
            user: { _id: "user-id" },
        }, response);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.status, "claimed");
        assert.equal(response.body.payerName, "Asha");
        assert.equal(response.body.payerContact, "9876543210");
    } finally {
        SupportPayment.findOne = previous.findOne;
        SupportPayment.exists = previous.exists;
        SupportPayment.findOneAndUpdate = previous.findOneAndUpdate;
        cloudinary.uploader.upload_stream = previous.uploadStream;
        cloudinary.uploader.destroy = previous.destroy;
        cloudinary.url = previous.url;
        for (const [key, value] of Object.entries(previous.env)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
});
