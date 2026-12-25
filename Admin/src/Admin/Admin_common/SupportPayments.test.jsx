import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import SupportPayments from "./SupportPayments";

jest.mock("axios", () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
    },
}));

const claimedPayment = {
    id: "payment-1",
    user: {
        id: "user-1",
        name: "Asha",
        email: "asha@example.com",
        supporterUntil: "2027-01-25T00:00:00.000Z",
        supporterLifetime: false,
    },
    amount: "20",
    baseAmount: 20,
    payerName: "Asha Payment",
    payerContact: "9876543210",
    paymentDate: "2026-12-25T10:00:00.000Z",
    supportDays: 90,
    supportTerm: "3 months",
    reference: "TJI-A1B2",
    utr: "123456789012",
    status: "claimed",
    claimedAt: "2026-12-25T10:00:00.000Z",
};

beforeEach(() => {
    axios.get.mockResolvedValue({
        data: {
            payments: [claimedPayment],
            stats: { awaitingVerification: 1, verifiedThisMonth: "45.62", activeSupporters: 2, rejectedOrExpired: 1 },
            counts: { claimed: 1, verified: 2, rejected: 1, expired: 0, pending: 1 },
            settings: { defaultDays: 30 },
            total: 1,
            pages: 1,
        },
    });
    axios.post.mockResolvedValue({ data: {} });
});

afterEach(() => jest.clearAllMocks());

test("claimed payment approval uses the support term assigned to its amount", async () => {
    render(<SupportPayments />);

    expect(await screen.findByText("₹45.62")).toBeInTheDocument();
    expect(screen.getByText("asha@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Badge expires/)).toBeInTheDocument();
    expect(screen.getByText("Asha Payment")).toBeInTheDocument();
    expect(screen.getByText("9876543210")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /approve/i }));

    expect(screen.getByText("3 months Supporter thank-you badge")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() => {
        expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("/payment-1/approve"));
    });
});

test("rejected payments can be reviewed and approved after a confirmation warning", async () => {
    const rejectedPayment = {
        ...claimedPayment,
        status: "rejected",
        rejectReason: "Amount mismatch",
    };
    axios.get.mockImplementation((_url, { params }) => Promise.resolve({
        data: {
            payments: params.status === "rejected" ? [rejectedPayment] : [],
            stats: { awaitingVerification: 0, verifiedThisMonth: "0", activeSupporters: 0, rejectedOrExpired: 1 },
            counts: { claimed: 0, verified: 0, rejected: 1, expired: 0, pending: 0 },
            total: 1,
            pages: 1,
        },
    }));
    render(<SupportPayments />);

    fireEvent.click(screen.getByRole("tab", { name: /Rejected/i }));
    expect(await screen.findByText("Reason: Amount mismatch")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve anyway" }));
    expect(screen.getByRole("alert")).toHaveTextContent("This request was rejected");
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() => {
        expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("/payment-1/approve"));
    });
});

test("admins can immediately cancel an active Supporter badge", async () => {
    const activePayment = {
        ...claimedPayment,
        status: "verified",
        user: {
            ...claimedPayment.user,
            isSupporter: true,
            supporterUntil: "2027-01-25T00:00:00.000Z",
        },
    };
    axios.get.mockImplementation(() => Promise.resolve({
        data: {
            payments: [activePayment],
            stats: { awaitingVerification: 0, verifiedThisMonth: "20", activeSupporters: 1, rejectedOrExpired: 0 },
            counts: { claimed: 0, verified: 1, rejected: 0, expired: 0, pending: 0 },
            total: 1,
            pages: 1,
        },
    }));
    render(<SupportPayments />);

    expect(await screen.findByText(/Badge expires/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cancel badge/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent("does not issue a payment refund");
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));

    await waitFor(() => {
        expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("/user/user-1/cancel"));
    });
});
