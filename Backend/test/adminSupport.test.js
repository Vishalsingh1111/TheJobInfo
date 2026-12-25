import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import User from "../Modal/User.modal.js";
import SupportPayment from "../Modal/SupportPayment.modal.js";
import { approveSupportPayment, cancelSupporter, listSupportPayments } from "../Controller/AdminSupport.controller.js";

test("admin approval grants the support duration saved on the payment", async () => {
    const payment = {
        _id: "507f1f77bcf86cd799439011",
        userId: { _id: "user-id", name: "Asha", email: "asha@example.com" },
        baseAmount: 20,
        supportMonths: 2,
        amountPaise: 2000,
        reference: "TJI-A1B2",
        status: "rejected",
        rejectReason: "Amount mismatch",
        save: async () => {},
    };
    const user = {
        _id: "user-id",
        isSupporter: false,
        supporterLifetime: false,
        supporterUntil: null,
        save: async () => {},
    };
    const session = {
        withTransaction: async (callback) => callback(),
        endSession: async () => {},
    };
    const originalStartSession = mongoose.startSession;
    const originalFindOne = SupportPayment.findOne;
    const originalFindById = User.findById;
    mongoose.startSession = async () => session;
    SupportPayment.findOne = (filter) => {
        assert.deepEqual(filter.status.$in, ["claimed", "rejected"]);
        return { session: async () => payment };
    };
    User.findById = () => ({ session: async () => user });

    try {
        const response = {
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
        await approveSupportPayment({
            params: { id: payment._id },
            admin: { id: "admin-id" },
        }, response);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.payment.status, "verified");
        assert.equal(response.body.payment.rejectReason, "");
        assert.equal(user.isSupporter, true);
        assert.equal(user.supporterUntil.getTime() - Date.now() <= 60 * 86400000, true);
    } finally {
        mongoose.startSession = originalStartSession;
        SupportPayment.findOne = originalFindOne;
        User.findById = originalFindById;
    }
});

test("admin can cancel an active Supporter badge", async () => {
    const userId = "507f1f77bcf86cd799439011";
    const user = {
        _id: userId,
        isSupporter: false,
        supporterLifetime: false,
        supporterUntil: null,
    };
    const originalFindOneAndUpdate = User.findOneAndUpdate;
    User.findOneAndUpdate = async (filter, update) => {
        assert.equal(filter._id, userId);
        assert.equal(update.$set.isSupporter, false);
        assert.equal(update.$set.supporterLifetime, false);
        assert.equal(update.$set["supportPopup.dismissedUntil"], null);
        user.supporterUntil = update.$set.supporterUntil;
        return user;
    };

    try {
        const response = {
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
        await cancelSupporter({ params: { id: userId } }, response);
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.user.isSupporter, false);
        assert.equal(response.body.user.supporterUntil.getTime() <= Date.now(), true);
    } finally {
        User.findOneAndUpdate = originalFindOneAndUpdate;
    }
});

test("verified payment list returns only each user's latest payment", async () => {
    const latestPayment = {
        _id: "payment-latest",
        userId: {
            _id: "user-id",
            name: "Asha",
            email: "asha@example.com",
            isSupporter: true,
            supporterUntil: new Date("2027-01-25T00:00:00.000Z"),
            supporterLifetime: false,
        },
        baseAmount: 10,
        amountPaise: 1000,
        reference: "TJI-LATEST",
        status: "verified",
        expiresAt: new Date("2027-01-25T00:00:00.000Z"),
        createdAt: new Date("2026-12-25T10:00:00.000Z"),
    };
    const originalAggregate = SupportPayment.aggregate;
    const originalCountDocuments = User.countDocuments;
    const pipelines = [];
    SupportPayment.aggregate = async (pipeline) => {
        pipelines.push(pipeline);
        if (pipeline.some((stage) => stage.$facet)) {
            return [{ metadata: [{ total: 1 }], payments: [latestPayment] }];
        }
        if (pipeline.some((stage) => stage.$count === "count")) return [{ count: 1 }];
        return [];
    };
    User.countDocuments = async () => 1;

    try {
        const response = {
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
        await listSupportPayments({ query: { status: "verified", page: "1", limit: "25" } }, response);

        const latestPaymentsPipeline = pipelines.find((pipeline) => pipeline.some((stage) => stage.$facet));
        assert.ok(latestPaymentsPipeline);
        assert.deepEqual(latestPaymentsPipeline[0], { $match: { status: "verified" } });
        assert.deepEqual(latestPaymentsPipeline[2].$group, {
            _id: "$userId",
            payment: { $first: "$$ROOT" },
        });
        assert.equal(response.statusCode, 200);
        assert.equal(response.body.total, 1);
        assert.equal(response.body.counts.verified, 1);
        assert.deepEqual(response.body.payments.map((payment) => payment.id), ["payment-latest"]);
    } finally {
        SupportPayment.aggregate = originalAggregate;
        User.countDocuments = originalCountDocuments;
    }
});
