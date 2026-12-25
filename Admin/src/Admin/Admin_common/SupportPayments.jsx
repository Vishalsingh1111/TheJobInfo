import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Check, ChevronLeft, ChevronRight, CircleAlert, Clock3, ExternalLink, IndianRupee, Search, ShieldCheck, Users, X } from "lucide-react";
import { baseUrl } from "../../Baseurl";

const apiUrl = `${baseUrl}/api/admin/support`;
const tabs = [
    { label: "Claimed", value: "claimed" },
    { label: "Verified", value: "verified" },
    { label: "Rejected", value: "rejected" },
    { label: "Expired", value: "expired" },
    { label: "All", value: "all" },
];
const rejectionReasons = ["UTR not found", "Amount mismatch", "Duplicate", "Other"];
const emptyStats = { awaitingVerification: 0, verifiedThisMonth: "0", activeSupporters: 0, rejectedOrExpired: 0 };

function formatDate(value, includeTime = false) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("en-IN", includeTime
        ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
        : { day: "numeric", month: "short", year: "numeric" });
}

function formatStatus(status) {
    return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";
}

function statusClasses(status) {
    return {
        claimed: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
        verified: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
        rejected: "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300",
        expired: "bg-slate-100 text-slate-700 dark:bg-gray-800 dark:text-gray-300",
        pending: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300",
    }[status] || "bg-slate-100 text-slate-700 dark:bg-gray-800 dark:text-gray-300";
}

function supporterExpiry(user) {
    if (user?.supporterLifetime) return "Supporter badge active for life";
    if (!user?.supporterUntil) return "";
    const expiresAt = new Date(user.supporterUntil);
    if (Number.isNaN(expiresAt.getTime())) return "";
    if (expiresAt <= new Date()) return `Badge expired ${formatDate(expiresAt)}`;
    const remainingDays = Math.ceil((expiresAt.getTime() - Date.now()) / 86400000);
    return `Badge expires ${formatDate(expiresAt)} · ${remainingDays} day${remainingDays === 1 ? "" : "s"} left`;
}

function hasActiveSupporter(user) {
    return Boolean(
        user?.supporterLifetime ||
        (user?.isSupporter && user?.supporterUntil && new Date(user.supporterUntil).getTime() > Date.now())
    );
}

export default function SupportPayments() {
    const [payments, setPayments] = useState([]);
    const [stats, setStats] = useState(emptyStats);
    const [counts, setCounts] = useState({});
    const [status, setStatus] = useState("claimed");
    const [queryInput, setQueryInput] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [workingId, setWorkingId] = useState("");
    const [error, setError] = useState("");
    const [dialog, setDialog] = useState(null);
    const [reason, setReason] = useState(rejectionReasons[0]);
    const [actionError, setActionError] = useState("");

    const loadPayments = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const { data } = await axios.get(apiUrl, {
                params: { status, q: query, page, limit: 25 },
            });
            setPayments(Array.isArray(data.payments) ? data.payments : []);
            setStats(data.stats || emptyStats);
            setCounts(data.counts || {});
            setPages(Math.max(1, data.pages || 1));
            setTotal(data.total || 0);
        } catch (requestError) {
            console.error("Could not load support payments:", requestError);
            setError(requestError.response?.data?.error || "Could not load support payments. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [page, query, status]);

    useEffect(() => {
        void loadPayments();
    }, [loadPayments]);

    const submitSearch = (event) => {
        event.preventDefault();
        setPage(1);
        setQuery(queryInput.trim());
    };

    const openApprove = (payment) => {
        setActionError("");
        setDialog({ type: "approve", payment });
    };

    const openReject = (payment) => {
        setActionError("");
        setReason(rejectionReasons[0]);
        setDialog({ type: "reject", payment });
    };

    const openCancel = (payment) => {
        setActionError("");
        setDialog({ type: "cancel", payment });
    };

    const submitAction = async (event) => {
        event.preventDefault();
        if (!dialog) return;
        const { payment } = dialog;
        setWorkingId(payment.id);
        setActionError("");
        try {
            if (dialog.type === "approve") {
                await axios.post(`${apiUrl}/${payment.id}/approve`);
            } else if (dialog.type === "reject") {
                await axios.post(`${apiUrl}/${payment.id}/reject`, { reason });
            } else {
                await axios.post(`${apiUrl}/user/${payment.user.id}/cancel`);
            }
            setDialog(null);
            await loadPayments();
        } catch (requestError) {
            console.error("Could not update support payment:", requestError);
            setActionError(requestError.response?.data?.error || "Could not update this payment. Please try again.");
        } finally {
            setWorkingId("");
        }
    };

    const statCards = [
        { title: "Awaiting verification", value: stats.awaitingVerification, detail: "Claimed UPI payments", icon: Clock3, color: "text-amber-700 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-300" },
        { title: "Verified this month", value: `₹${stats.verifiedThisMonth}`, detail: "Manually approved", icon: IndianRupee, color: "text-emerald-700 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300" },
        { title: "Active supporters", value: stats.activeSupporters, detail: "Current memberships", icon: Users, color: "text-sky-700 bg-sky-100 dark:bg-sky-900/30 dark:text-sky-300" },
        { title: "Rejected or expired", value: stats.rejectedOrExpired, detail: "Closed payment intents", icon: CircleAlert, color: "text-rose-700 bg-rose-100 dark:bg-rose-900/30 dark:text-rose-300" },
    ];

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">Manual UPI review</p>
                    <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">Support payments</h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">Verify optional support contributions and manage Supporter thank-you badges.</p>
                </div>
                <button type="button" onClick={() => void loadPayments()} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800">
                    Refresh
                </button>
            </header>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Support payment statistics">
                {statCards.map(({ title, value, detail, icon: Icon, color }) => (
                    <article key={title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold text-slate-500 dark:text-gray-400">{title}</p>
                                <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                                <p className="mt-1 text-[11px] text-slate-400 dark:text-gray-500">{detail}</p>
                            </div>
                            <span className={`grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
                        </div>
                    </article>
                ))}
            </section>

            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200" role="alert">{error}</div>}

            <div>
                <section className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                    <div className="border-b border-slate-100 p-4 dark:border-gray-800">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter payments by status">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.value}
                                        type="button"
                                        role="tab"
                                        aria-selected={status === tab.value}
                                        onClick={() => { setStatus(tab.value); setPage(1); }}
                                        className={`rounded-lg px-3 py-2 text-xs font-bold transition ${status === tab.value ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-gray-300 dark:hover:bg-gray-800"}`}
                                    >
                                        {tab.label} <span className={status === tab.value ? "ml-1 text-emerald-100" : "ml-1 text-slate-400"}>{tab.value === "all" ? total : counts[tab.value] || 0}</span>
                                    </button>
                                ))}
                            </div>
                            <form onSubmit={submitSearch} className="flex w-full gap-2 sm:w-auto">
                                <label className="relative min-w-0 flex-1 sm:w-64">
                                    <span className="sr-only">Search UTR, receipt name, contact or email</span>
                                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                                    <input
                                        value={queryInput}
                                        onChange={(event) => setQueryInput(event.target.value)}
                                        placeholder="UTR, receipt name, contact or email"
                                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                                    />
                                </label>
                                <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700 dark:bg-gray-700 dark:hover:bg-gray-600">Search</button>
                            </form>
                        </div>
                        {status === "verified" && (
                            <p className="mt-3 text-xs text-slate-500 dark:text-gray-400">
                                Showing the latest verified payment per user. Older entries remain in All.
                            </p>
                        )}
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[1080px] border-collapse text-left">
                            <thead className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-[0.1em] text-slate-500 dark:bg-gray-950 dark:text-gray-400">
                                <tr>
                                    <th className="px-4 py-3">User</th>
                                    <th className="px-4 py-3">Amount</th>
                                    <th className="px-4 py-3">Reference</th>
                                    <th className="px-4 py-3">Receipt details</th>
                                    <th className="px-4 py-3">UTR</th>
                                    <th className="px-4 py-3">When</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm dark:divide-gray-800">
                                {loading ? (
                                    <tr><td colSpan="8" className="px-4 py-12 text-center text-slate-500 dark:text-gray-400">Loading support payments…</td></tr>
                                ) : payments.length ? payments.map((payment) => (
                                    <tr key={payment.id} className="align-top">
                                        <td className="px-4 py-4">
                                            <p className="max-w-[180px] truncate font-bold text-slate-800 dark:text-gray-100">{payment.user?.name || "Deleted user"}</p>
                                            <p className="mt-1 max-w-[180px] truncate text-xs text-slate-500 dark:text-gray-400">{payment.user?.email || "—"}</p>
                                            {supporterExpiry(payment.user) && <p className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">{supporterExpiry(payment.user)}</p>}
                                        </td>
                                        <td className="px-4 py-4 whitespace-nowrap font-extrabold text-slate-900 dark:text-white">
                                            ₹{payment.amount}
                                            {payment.supportTerm && <span className="mt-1 block text-xs font-medium text-slate-500 dark:text-gray-400">{payment.supportTerm} thank-you badge</span>}
                                        </td>
                                        <td className="px-4 py-4"><code className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-gray-800 dark:text-gray-200">{payment.reference}</code></td>
                                        <td className="px-4 py-4 text-xs text-slate-600 dark:text-gray-300">
                                            <p className="font-semibold">{payment.payerName || "—"}</p>
                                            <p className="mt-1">{payment.payerContact || "—"}</p>
                                            <p className="mt-1 text-slate-500 dark:text-gray-400">Paid {formatDate(payment.paymentDate, true)}</p>
                                        </td>
                                        <td className="px-4 py-4">
                                            <code className="text-xs text-slate-700 dark:text-gray-200">{payment.utr || "—"}</code>
                                            {payment.screenshotUrl && <a href={payment.screenshotUrl} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300">View screenshot <ExternalLink className="h-3 w-3" /></a>}
                                        </td>
                                        <td className="px-4 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-gray-400">{formatDate(payment.claimedAt || payment.createdAt, true)}</td>
                                        <td className="px-4 py-4">
                                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${statusClasses(payment.status)}`}>{formatStatus(payment.status)}</span>
                                            {payment.rejectReason && <p className="mt-2 max-w-[180px] text-xs text-rose-700 dark:text-rose-300">Reason: {payment.rejectReason}</p>}
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            {["claimed", "rejected"].includes(payment.status) ? (
                                                <div className="inline-flex gap-2">
                                                    <button type="button" onClick={() => openApprove(payment)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"><Check className="h-3.5 w-3.5" /> {payment.status === "rejected" ? "Approve anyway" : "Approve"}</button>
                                                    {payment.status === "claimed" && <button type="button" onClick={() => openReject(payment)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30"><X className="h-3.5 w-3.5" /> Reject</button>}
                                                </div>
                                            ) : null}
                                            {hasActiveSupporter(payment.user) && payment.user?.id && (
                                                <button type="button" onClick={() => openCancel(payment)} className="mt-2 inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30">
                                                    <X className="h-3.5 w-3.5" /> Cancel badge
                                                </button>
                                            )}
                                            {!["claimed", "rejected"].includes(payment.status) && !hasActiveSupporter(payment.user) && <span className="text-xs text-slate-400 dark:text-gray-500">—</span>}
                                        </td>
                                    </tr>
                                )) : (
                                    <tr><td colSpan="8" className="px-4 py-12 text-center text-sm text-slate-500 dark:text-gray-400">No support payments match this view.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-gray-800">
                        <p className="text-xs text-slate-500 dark:text-gray-400">{total ? `Showing ${(page - 1) * 25 + 1}–${Math.min(page * 25, total)} of ${total}` : "0 payments"}</p>
                        <div className="flex items-center gap-2">
                            <button type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"><ChevronLeft className="h-4 w-4" /></button>
                            <span className="text-xs font-semibold text-slate-600 dark:text-gray-300">Page {page} of {pages}</span>
                            <button type="button" aria-label="Next page" disabled={page >= pages || loading} onClick={() => setPage((current) => Math.min(pages, current + 1))} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300"><ChevronRight className="h-4 w-4" /></button>
                        </div>
                    </div>
                </section>

            </div>

            <aside className="grid gap-4 md:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
                        <h2 className="font-extrabold text-slate-900 dark:text-white">How to verify</h2>
                    </div>
                    <ol className="mt-4 space-y-3 text-xs leading-5 text-slate-600 dark:text-gray-300">
                        <li><strong>1.</strong> Match the UTR if provided, or verify the payment screenshot.</li>
                        <li><strong>2.</strong> Confirm the received amount matches the exact support amount.</li>
                        <li><strong>3.</strong> Approve only after the funds appear in the recipient account.</li>
                        <li><strong>4.</strong> Reject with the closest reason if details do not match.</li>
                    </ol>
                </section>
                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <h2 className="font-extrabold text-amber-950 dark:text-amber-200">Payment rules</h2>
                    <ul className="mt-3 space-y-2 text-xs leading-5 text-amber-900/80 dark:text-amber-100/80">
                        <li>Support is voluntary and unlocks no paid features.</li>
                        <li>UPI requests use the exact whole-rupee amount shown to the supporter.</li>
                        <li>Claimed payments do not expire automatically.</li>
                        <li>Only this review action grants supporter status.</li>
                        <li>One offer: ₹10 for 1 month.</li>
                    </ul>
                </section>
            </aside>

            {dialog && (
                <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm" role="presentation">
                    <form onSubmit={submitAction} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-gray-700 dark:bg-gray-900" role="dialog" aria-modal="true" aria-labelledby="support-action-title">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 id="support-action-title" className="text-lg font-extrabold text-slate-900 dark:text-white">
                                    {dialog.type === "approve" ? "Approve payment" : dialog.type === "reject" ? "Reject payment" : "Cancel Supporter badge"}
                                </h2>
                                <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{dialog.payment.reference} · ₹{dialog.payment.amount}</p>
                            </div>
                            <button type="button" aria-label="Close dialog" onClick={() => setDialog(null)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-gray-300 dark:hover:bg-gray-800"><X className="h-5 w-5" /></button>
                        </div>

                        {dialog.type === "cancel" ? (
                            <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-5 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                                This immediately removes the Supporter badge for {dialog.payment.user?.name || "this user"}. It does not issue a payment refund.
                            </p>
                        ) : dialog.type === "approve" ? (
                            <>
                                {dialog.payment.status === "rejected" && (
                                    <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200" role="alert">
                                        This request was rejected ({dialog.payment.rejectReason || "reason not recorded"}). Only approve it if you have confirmed the payment was received; approval will reverse the rejection.
                                    </p>
                                )}
                                <p className="mt-5 text-sm font-bold text-slate-700 dark:text-gray-200">
                                    {dialog.payment.supportTerm || `${dialog.payment.supportDays || 90} days`} Supporter thank-you badge
                                </p>
                                <p className="mt-2 text-xs text-slate-500 dark:text-gray-400">Approve only after confirming the payment was received for the exact amount.</p>
                            </>
                        ) : (
                            <>
                                <label htmlFor="support-reason" className="mt-5 block text-sm font-bold text-slate-700 dark:text-gray-200">Reason</label>
                                <select id="support-reason" value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 dark:border-gray-700 dark:bg-gray-950 dark:text-white">
                                    {rejectionReasons.map((option) => <option key={option} value={option}>{option}</option>)}
                                </select>
                            </>
                        )}

                        {actionError && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" role="alert">{actionError}</p>}
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => setDialog(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">Cancel</button>
                            <button type="submit" disabled={workingId === dialog.payment.id} className={`rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${dialog.type === "approve" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-rose-700 hover:bg-rose-800"}`}>
                                {workingId === dialog.payment.id ? "Saving…" : dialog.type === "approve" ? "Confirm approval" : dialog.type === "reject" ? "Confirm rejection" : "Confirm cancellation"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
