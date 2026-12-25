import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import PropTypes from "prop-types";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Check, CheckCircle2, CircleAlert, Clock3, Copy, HeartHandshake, QrCode, ShieldCheck, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { baseUrl } from "../Baseurl";
import { useUserData } from "../Context/UserDataContext";
import { SupportPaymentContext } from "../Context/supportPaymentContext";
import { canShowSupportPopupCloseButton } from "../utils/supportPopupSettings";
import "./SupportPayment.css";

const supportUrl = `${baseUrl}/api/support`;
const fallbackSupportTiers = [
    { amount: 10, days: 30, label: "1 month" },
];

function getPaymentStep(payment, status, config) {
    if (!payment) return "choose";
    if (payment.status === "pending") {
        if (payment.baseAmount && (!config?.amounts?.includes(payment.baseAmount) || Number(payment.amount) !== payment.baseAmount)) {
            return "choose";
        }
        return new Date(payment.expiresAt).getTime() <= Date.now() ? "expired" : "pay";
    }
    if (payment.status === "claimed") return "pending";
    if (payment.status === "verified" && status?.isSupporter) return "verified";
    if (payment.status === "rejected") return "confirm";
    if (payment.status === "expired") return "expired";
    return "choose";
}

function getErrorMessage(error, fallback) {
    return error.response?.data?.error || fallback;
}

function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function toLocalDateTime(value) {
    const localDate = new Date(value.getTime() - value.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
}

export default function SupportPaymentProvider({
    children,
    supportEnabled = false,
    supportPopupCloseEnabled = true,
}) {
    const location = useLocation();
    const { user } = useUserData();
    const [config, setConfig] = useState(null);
    const [configLoading, setConfigLoading] = useState(true);
    const [configError, setConfigError] = useState("");
    const [status, setStatus] = useState(null);
    const [statusLoading, setStatusLoading] = useState(false);
    const [statusError, setStatusError] = useState("");
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");
    const [modal, setModal] = useState(null);
    const [popupReadyLocation, setPopupReadyLocation] = useState(null);
    const [currentTime, setCurrentTime] = useState(Date.now());
    const closeModal = useCallback(() => setModal(null), []);
    const hasActiveSupport = Boolean(
        user?.supporterLifetime ||
        (user?.isSupporter && user?.supporterUntil && new Date(user.supporterUntil).getTime() > currentTime)
    );

    useEffect(() => {
        if (!supportEnabled) {
            setConfig({ enabled: false, amounts: [], tiers: [] });
            setConfigLoading(false);
            return undefined;
        }
        let active = true;
        axios.get(`${supportUrl}/config`, { withCredentials: true })
            .then(({ data }) => {
                if (active) setConfig(data);
            })
            .catch((error) => {
                if (!active) return;
                const data = error.response?.data;
                setConfig({ enabled: Boolean(data?.enabled ?? supportEnabled), amounts: data?.amounts || [], tiers: data?.tiers || [] });
                setConfigError(getErrorMessage(error, "Support payments are temporarily unavailable."));
                console.error("Could not load support payment configuration:", error);
            })
            .finally(() => {
                if (active) setConfigLoading(false);
            });
        return () => { active = false; };
    }, [supportEnabled]);

    const refreshStatus = useCallback(async () => {
        if (!config?.enabled || !user?.id) return null;
        setStatusLoading(true);
        try {
            const { data } = await axios.get(`${supportUrl}/me`, { withCredentials: true });
            setStatus(data);
            setStatusError("");
            return data;
        } catch (error) {
            setStatusError(getErrorMessage(error, "Support membership status could not be loaded."));
            console.error("Could not load support membership status:", error);
            return null;
        } finally {
            setStatusLoading(false);
        }
    }, [config?.enabled, user?.id]);

    useEffect(() => {
        if (!supportEnabled || !config?.enabled || !user?.id) return;
        void refreshStatus();
    }, [config?.enabled, location.key, refreshStatus, supportEnabled, user?.id]);

    const loadHistory = useCallback(async () => {
        if (!config?.enabled || !user?.id) {
            setHistory([]);
            return [];
        }
        setHistoryLoading(true);
        try {
            const { data } = await axios.get(`${supportUrl}/history`, { withCredentials: true });
            setHistory(Array.isArray(data.payments) ? data.payments : []);
            setHistoryError("");
            return data.payments || [];
        } catch (error) {
            setHistoryError(getErrorMessage(error, "Payment history could not be loaded."));
            console.error("Could not load support payment history:", error);
            return [];
        } finally {
            setHistoryLoading(false);
        }
    }, [config?.enabled, user?.id]);

    useEffect(() => {
        if (!user?.id || hasActiveSupport) {
            setPopupReadyLocation(null);
            return undefined;
        }
        setPopupReadyLocation(null);
        const routeKey = location.key;
        const timer = window.setTimeout(() => setPopupReadyLocation(routeKey), 1000);
        return () => window.clearTimeout(timer);
    }, [hasActiveSupport, location.key, user?.id]);

    useEffect(() => {
        if (popupReadyLocation !== location.key || !supportEnabled || hasActiveSupport) return;
        setModal((current) => current || { id: `${Date.now()}-${Math.random()}` });
        return undefined;
    }, [hasActiveSupport, location.key, popupReadyLocation, supportEnabled]);

    useEffect(() => {
        if (!hasActiveSupport || user?.supporterLifetime || !user?.supporterUntil) return undefined;
        const expiresAt = new Date(user.supporterUntil).getTime();
        if (!Number.isFinite(expiresAt)) return undefined;
        const timer = window.setTimeout(
            () => setCurrentTime(Date.now()),
            Math.min(Math.max(0, expiresAt - Date.now()) + 1, 2_147_000_000)
        );
        return () => window.clearTimeout(timer);
    }, [currentTime, hasActiveSupport, user?.supporterLifetime, user?.supporterUntil]);

    useEffect(() => {
        if (!modal || !status) return;
        if (status.isSupporter) setModal(null);
    }, [modal, status]);

    useEffect(() => {
        if (hasActiveSupport) setModal(null);
    }, [hasActiveSupport]);

    const value = {
        enabled: Boolean(supportEnabled && config?.enabled !== false),
        configLoading,
        config,
        configError,
        status,
        statusLoading,
        statusError,
        history,
        historyLoading,
        historyError,
        refreshStatus,
        loadHistory,
    };

    return (
        <SupportPaymentContext.Provider value={value}>
            {children}
            {modal && (
                <SupportDialog
                    key={modal.id}
                    config={config}
                    configLoading={configLoading}
                    configError={configError}
                    user={user}
                    status={status}
                    statusError={statusError}
                    refreshStatus={refreshStatus}
                    supportPopupCloseEnabled={supportPopupCloseEnabled}
                    onLater={closeModal}
                />
            )}
        </SupportPaymentContext.Provider>
    );
}

function SupportDialog({
    config,
    configLoading,
    configError,
    user,
    status,
    statusError,
    refreshStatus,
    supportPopupCloseEnabled,
    onLater,
}) {
    const panelRef = useRef(null);
    const utrInputRef = useRef(null);
    const paymentRef = useRef(null);
    const [step, setStep] = useState("choose");
    const [payment, setPayment] = useState(null);
    const [amount, setAmount] = useState(config?.amounts?.[0] || 10);
    const [payerName, setPayerName] = useState(user?.name || "");
    const [payerContact, setPayerContact] = useState("");
    const [paymentDate, setPaymentDate] = useState(() => toLocalDateTime(new Date()));
    const [utr, setUtr] = useState("");
    const [screenshot, setScreenshot] = useState(null);
    const [working, setWorking] = useState(false);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState("");

    useEffect(() => {
        paymentRef.current = payment;
    }, [payment]);

    useEffect(() => {
        const configuredAmount = config?.amounts?.[0];
        if (configuredAmount && amount !== configuredAmount) setAmount(configuredAmount);
    }, [amount, config?.amounts]);

    useEffect(() => {
        if (!status) {
            return undefined;
        }
        const latest = status.latestPayment;
        const currentPayment = paymentRef.current;
        if (!latest && currentPayment) return undefined;
        if (currentPayment && latest && latest.id !== currentPayment.id) {
            const currentCreatedAt = new Date(currentPayment.createdAt || currentPayment.claimedAt || "").getTime();
            const latestCreatedAt = new Date(latest.createdAt || latest.claimedAt || "").getTime();
            if (Number.isFinite(currentCreatedAt) && (!Number.isFinite(latestCreatedAt) || currentCreatedAt > latestCreatedAt)) {
                return undefined;
            }
        }
        if (
            latest?.id === currentPayment?.id &&
            latest.status === "rejected" &&
            currentPayment.status === "claimed"
        ) {
            const localClaimedAt = new Date(currentPayment.claimedAt || "").getTime();
            const latestClaimedAt = new Date(latest.claimedAt || "").getTime();
            if (Number.isFinite(localClaimedAt) && Number.isFinite(latestClaimedAt) && localClaimedAt > latestClaimedAt) {
                return undefined;
            }
        }
        setPayment(latest || null);
        if (latest) {
            setPayerName(latest.payerName || user?.name || "");
            setPayerContact(latest.payerContact || "");
            setPaymentDate(latest.paymentDate ? toLocalDateTime(new Date(latest.paymentDate)) : toLocalDateTime(new Date()));
            setUtr(latest.utr || "");
            if (latest.status === "rejected") {
                setScreenshot(null);
                setError("");
            }
        }
        setStep(getPaymentStep(latest, status, config));
        return undefined;
    }, [config, status, user?.name]);

    useEffect(() => {
        if (step !== "pending" || !payment?.id) return undefined;
        const refresh = async () => {
            const data = await refreshStatus();
            if (!data?.latestPayment || data.latestPayment.id !== payment.id) return;
            setPayment(data.latestPayment);
            setStep(getPaymentStep(data.latestPayment, data, config));
        };
        const timer = window.setInterval(() => { void refresh(); }, 30000);
        window.addEventListener("focus", refresh);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("focus", refresh);
        };
    }, [config, payment?.id, refreshStatus, step]);

    useEffect(() => {
        const panel = panelRef.current;
        const firstControl = panel?.querySelector("button:not([disabled]), a[href], input:not([disabled])");
        (firstControl || panel)?.focus();
        const handleKeyDown = (event) => {
            if (event.key !== "Tab" || !panel) return;
            const controls = [...panel.querySelectorAll("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])")];
            if (!controls.length) return;
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    useEffect(() => {
        panelRef.current?.querySelector("button:not([disabled]), a[href], input:not([disabled])")?.focus();
    }, [step]);

    const createIntent = async (selectedAmount = amount) => {
        setError("");
        if (!user?.id) {
            setError("Sign in to your account before making a support payment.");
            return;
        }
        setWorking(true);
        try {
            const { data } = await axios.post(`${supportUrl}/intent`, { amount: selectedAmount }, { withCredentials: true });
            setPayment(data);
            setStep("pay");
        } catch (requestError) {
            setError(getErrorMessage(requestError, "Could not start the support payment. Please try again."));
        } finally {
            setWorking(false);
        }
    };

    const submitClaim = async (event) => {
        event.preventDefault();
        setError("");
        const isRejectedRetry = payment?.status === "rejected";
        if (utr && !/^\d{12}$/.test(utr)) {
            setError("Enter all 12 UTR digits, or leave the field blank.");
            utrInputRef.current?.focus();
            return;
        }
        let paidAt = null;
        if (isRejectedRetry) {
            if (!payerName.trim() || payerName.trim().length > 120) {
                setError("Enter the name shown on your payment.");
                return;
            }
            const contactDigits = payerContact.replace(/\D/g, "");
            if (!/^[+\d().\-\s]{7,30}$/.test(payerContact.trim()) || contactDigits.length < 7 || contactDigits.length > 15) {
                setError("Enter a valid contact number.");
                return;
            }
            paidAt = new Date(paymentDate);
            if (!Number.isFinite(paidAt.getTime()) || paidAt.getTime() > Date.now() + 5 * 60 * 1000) {
                setError("Enter a valid payment date and time that is not in the future.");
                return;
            }
        }
        if (!screenshot) {
            setError("Upload a screenshot of your payment to submit for review.");
            return;
        }
        const body = new FormData();
        body.append("utr", utr);
        if (isRejectedRetry && paidAt) {
            body.append("payerName", payerName.trim());
            body.append("payerContact", payerContact.trim());
            body.append("paymentDate", paidAt.toISOString());
        }
        if (screenshot) body.append("screenshot", screenshot);
        setWorking(true);
        try {
            const { data } = await axios.post(`${supportUrl}/${payment.id}/claim`, body, { withCredentials: true });
            setPayment(data);
            setStep("pending");
            await refreshStatus();
        } catch (requestError) {
            setError(getErrorMessage(requestError, "Could not submit the payment for verification."));
        } finally {
            setWorking(false);
        }
    };

    const copyValue = async (value, label) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(label);
            window.setTimeout(() => setCopied(""), 1600);
        } catch (copyError) {
            console.error("Could not copy support payment details:", copyError);
            setError("Copy was unavailable. Select and copy the value manually.");
        }
    };

    const beginNewIntent = () => {
        setPayment(null);
        setUtr("");
        setScreenshot(null);
        setError("");
        setStep("choose");
    };

    const supporterUntil = status?.supporterLifetime ? null : status?.supporterUntil;
    const supportTiers = config?.tiers;
    const visibleTiers = supportTiers?.length ? supportTiers : fallbackSupportTiers;
    const selectedTier = visibleTiers.find(({ amount: tierAmount }) => tierAmount === amount) || visibleTiers[0];
    const membershipRemaining = supporterUntil
        ? Math.max(0, Math.ceil((new Date(supporterUntil).getTime() - Date.now()) / 86400000))
        : null;

    return (
        <div className="support-overlay" role="presentation">
            <section
                ref={panelRef}
                className="support-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="support-dialog-title"
                aria-describedby="support-dialog-description"
                tabIndex="-1"
            >
                <header className="support-dialog__header">
                    <div className="support-brand">
                        <span className="support-brand__icon"><HeartHandshake className="h-5 w-5" aria-hidden="true" /></span>
                        <div>
                            <span className="support-brand__eyebrow">Optional support</span>
                            <h2 id="support-dialog-title">Support TheJobInfo</h2>
                        </div>
                    </div>
                    {canShowSupportPopupCloseButton(supportPopupCloseEnabled, payment?.status) && (
                        <button type="button" className="support-close" onClick={onLater} aria-label="Close support prompt">
                            <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                    )}
                </header>
                <p id="support-dialog-description" className="support-sr-only">
                    Optional UPI support for TheJobInfo.
                </p>

                <div className="support-dialog__body">
                    {step === "choose" && (
                        <div className="support-step">
                            <p className="support-intro">
                                We need your support for website maintenance and to keep job listings and career resources available.
                            </p>
                            {(configError || statusError) && <div className="support-alert" role="alert">{configError || statusError}</div>}
                            {payment?.status === "rejected" && (
                                <div className="support-alert" role="alert">
                                    Previous request rejected: {payment.rejectReason || "The payment could not be verified."} Start a new request using the current ₹{visibleTiers[0].amount} {visibleTiers[0].label} offer.
                                </div>
                            )}
                            <p className="support-field-label">One-time support</p>
                            <div className="support-amounts" role="radiogroup" aria-label="Support amount">
                                {visibleTiers.map(({ amount: option, label }) => (
                                    <button
                                        key={option}
                                        type="button"
                                        role="radio"
                                        aria-checked={amount === option}
                                        className={`support-amount ${amount === option ? "is-selected" : ""}`}
                                        onClick={() => setAmount(option)}
                                    >
                                        <span>₹{option}</span>
                                        <small>{label}</small>
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                className="support-primary"
                                disabled={working || configLoading || !config?.amounts?.length}
                                onClick={() => void createIntent()}
                            >
                                {configLoading
                                    ? "Loading support offer…"
                                    : working
                                        ? "Preparing payment…"
                                        : `Continue with ₹${amount} for ${selectedTier?.label || "1 month"}`}
                            </button>
                            <p className="support-disclaimer">
                                One-time support, never recurring. Upload your payment receipt details for manual review.
                            </p>
                        </div>
                    )}

                    {step === "pay" && payment && (
                        <div className="support-step">
                            <div className="support-pay-summary">
                                <div>
                                    <span className="support-field-label">Exact amount to pay</span>
                                    <strong>₹{payment.amount}</strong>
                                </div>
                                <p>Pay the exact amount so your payment can be matched.</p>
                            </div>
                            <div className="support-pay-grid">
                                <div className="support-qr-card">
                                    <div className="support-qr-title"><QrCode className="h-4 w-4" aria-hidden="true" /> Scan with any UPI app</div>
                                    <QRCodeSVG value={payment.upiLink} size={176} level="M" includeMargin />
                                    <p>Reference: <strong>{payment.reference}</strong></p>
                                </div>
                                <div className="support-payment-details">
                                    <div>
                                        <span className="support-field-label">UPI ID</span>
                                        <div className="support-copy-row">
                                            <code>{payment.upiId}</code>
                                            <button type="button" onClick={() => void copyValue(payment.upiId, "UPI ID")} aria-label="Copy UPI ID">
                                                {copied === "UPI ID" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                            </button>
                                        </div>
                                    </div>
                                    <div>
                                        <span className="support-field-label">Payment reference</span>
                                        <div className="support-copy-row">
                                            <code>{payment.reference}</code>
                                            <button type="button" onClick={() => void copyValue(payment.reference, "reference")} aria-label="Copy payment reference">
                                                {copied === "reference" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                            </button>
                                        </div>
                                    </div>
                                    <a className="support-upi-link" href={payment.upiLink}>Open UPI app</a>
                                    <button type="button" className="support-primary" onClick={() => { setError(""); setStep("confirm"); }}>
                                        I have paid
                                    </button>
                                </div>
                            </div>
                            <p className="support-expiry">This payment intent expires {formatDate(payment.expiresAt)}.</p>
                        </div>
                    )}

                    {step === "confirm" && payment && (
                        <form className="support-step" onSubmit={submitClaim}>
                            {payment.status !== "rejected" && (
                                <button type="button" className="support-back" onClick={() => setStep("pay")}>
                                    <ArrowLeft className="h-4 w-4" /> Back to payment details
                                </button>
                            )}
                            <h3>{payment.status === "rejected" ? "Correct and resubmit" : "Confirm your payment"}</h3>
                            {payment.status === "rejected" && (
                                <div className="support-alert" role="alert">
                                    Previous request rejected: {payment.rejectReason || "The payment could not be verified."} Update the details or screenshot below.
                                </div>
                            )}
                            <p className="support-intro">
                                {payment.status === "rejected"
                                    ? "Update your receipt details and upload a clear screenshot for another review."
                                    : "Upload a screenshot of your payment. The UTR is optional."}
                            </p>
                            {payment.status === "rejected" && (
                                <>
                                    <label className="support-input-label" htmlFor="support-payer-name">Name on payment <span>(required)</span></label>
                                    <input
                                        id="support-payer-name"
                                        type="text"
                                        autoComplete="name"
                                        maxLength={120}
                                        required
                                        value={payerName}
                                        onChange={(event) => setPayerName(event.target.value)}
                                    />
                                    <label className="support-input-label" htmlFor="support-payer-contact">Contact number <span>(required)</span></label>
                                    <input
                                        id="support-payer-contact"
                                        type="tel"
                                        autoComplete="tel"
                                        maxLength={30}
                                        required
                                        value={payerContact}
                                        onChange={(event) => setPayerContact(event.target.value)}
                                    />
                                    <label className="support-input-label" htmlFor="support-payment-date">Payment date and time <span>(required)</span></label>
                                    <input
                                        id="support-payment-date"
                                        type="datetime-local"
                                        required
                                        value={paymentDate}
                                        max={toLocalDateTime(new Date())}
                                        onChange={(event) => setPaymentDate(event.target.value)}
                                    />
                                </>
                            )}
                            <label className="support-input-label" htmlFor="support-utr">UPI transaction reference (UTR, optional)</label>
                            <input
                                ref={utrInputRef}
                                id="support-utr"
                                inputMode="numeric"
                                autoComplete="off"
                                maxLength={12}
                                value={utr}
                                onChange={(event) => setUtr(event.target.value.replace(/\D/g, "").slice(0, 12))}
                                placeholder="Optional"
                                aria-invalid={utr.length > 0 && utr.length !== 12}
                                aria-describedby="support-utr-hint"
                            />
                            <p id="support-utr-hint" className={`support-help ${utr.length > 0 && utr.length !== 12 ? "support-help--error" : ""}`}>
                                {utr.length ? `${utr.length}/12 digits${utr.length !== 12 ? " — enter exactly 12 digits." : ""}` : "Optional; add it if it appears on your receipt."}
                            </p>
                            <label className="support-input-label" htmlFor="support-screenshot">Payment screenshot <span>(required, max 2 MB)</span></label>
                            <input
                                id="support-screenshot"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                required
                                onChange={(event) => {
                                    const file = event.target.files?.[0] || null;
                                    if (file && file.size > 2 * 1024 * 1024) {
                                        setScreenshot(null);
                                        setError("Screenshot must be 2 MB or smaller.");
                                        event.target.value = "";
                                    } else {
                                        setScreenshot(file);
                                        setError("");
                                    }
                                }}
                            />
                            {screenshot && <p className="support-help">Selected: {screenshot.name}</p>}
                            <button type="submit" className="support-primary" disabled={working || !screenshot || (utr.length > 0 && utr.length !== 12)}>
                                {working ? "Submitting…" : payment.status === "rejected" ? "Resubmit for review" : "Submit for verification"}
                            </button>
                        </form>
                    )}

                    {step === "pending" && (
                        <div className="support-step support-status-screen">
                            <div className="support-status-icon is-pending"><Clock3 className="h-7 w-7" aria-hidden="true" /></div>
                            <h3>Payment submitted</h3>
                            <p>We’re checking your screenshot{payment?.utr ? " and UTR" : ""} manually. Your Supporter thank-you badge will appear after approval.</p>
                            <div className="support-timeline">
                                <span className="is-done"><CheckCircle2 /> Payment details submitted</span>
                                <span className="is-current"><Clock3 /> Waiting for verification</span>
                                <span><ShieldCheck /> Supporter status updates after approval</span>
                            </div>
                            {payment?.reference && <p className="support-reference">Reference: <strong>{payment.reference}</strong></p>}
                            {statusError && <div className="support-alert" role="alert">{statusError}</div>}
                        </div>
                    )}

                    {step === "verified" && (
                        <div className="support-step support-status-screen">
                            <div className="support-status-icon is-verified"><CheckCircle2 className="h-8 w-8" aria-hidden="true" /></div>
                            <h3>Thank you for supporting us!</h3>
                            <p>Your Supporter badge is active{status?.supporterLifetime ? " for life" : supporterUntil ? ` until ${formatDate(supporterUntil)}` : ""}.</p>
                            {!status?.supporterLifetime && membershipRemaining !== null && (
                                <p className="support-membership-remaining">{membershipRemaining} day{membershipRemaining === 1 ? "" : "s"} remaining</p>
                            )}
                            <span className="supporter-badge"><ShieldCheck className="h-4 w-4" /> Supporter</span>
                        </div>
                    )}

                    {(step === "rejected" || step === "expired") && (
                        <div className="support-step support-status-screen">
                            <div className="support-status-icon is-rejected"><CircleAlert className="h-7 w-7" aria-hidden="true" /></div>
                            <h3>{step === "rejected" ? "Payment needs attention" : "Payment intent expired"}</h3>
                            <p>
                                {step === "rejected"
                                    ? `Reason: ${payment?.rejectReason || "The payment could not be verified."}`
                                    : "This payment request expired before it was submitted for verification."}
                            </p>
                            <button
                                type="button"
                                className="support-primary"
                                onClick={() => {
                                    if (step === "rejected") {
                                        setError("");
                                        setScreenshot(null);
                                        setStep("confirm");
                                    } else {
                                        beginNewIntent();
                                    }
                                }}
                            >
                                {step === "rejected" ? "Correct details and resubmit" : "Start a new support payment"}
                            </button>
                            <a className="support-contact-link" href="/Contact">Contact us</a>
                        </div>
                    )}

                    {error && <div className="support-alert" role="alert">{error}</div>}
                </div>

                <footer className="support-dialog__footer">
                    <span>Secure UPI payment · manually verified</span>
                </footer>
            </section>
        </div>
    );
}

SupportPaymentProvider.propTypes = {
    children: PropTypes.node.isRequired,
    supportEnabled: PropTypes.bool,
    supportPopupCloseEnabled: PropTypes.bool,
};

SupportDialog.propTypes = {
    config: PropTypes.shape({
        enabled: PropTypes.bool,
        amounts: PropTypes.arrayOf(PropTypes.number),
        tiers: PropTypes.arrayOf(PropTypes.shape({
            amount: PropTypes.number.isRequired,
            days: PropTypes.number.isRequired,
            label: PropTypes.string.isRequired,
        })),
    }),
    configLoading: PropTypes.bool,
    configError: PropTypes.string,
    user: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string, isSupporter: PropTypes.bool }),
    status: PropTypes.shape({
        isSupporter: PropTypes.bool,
        supporterLifetime: PropTypes.bool,
        supporterUntil: PropTypes.string,
        latestPayment: PropTypes.object,
    }),
    statusError: PropTypes.string,
    refreshStatus: PropTypes.func.isRequired,
    supportPopupCloseEnabled: PropTypes.bool,
    onLater: PropTypes.func.isRequired,
};
