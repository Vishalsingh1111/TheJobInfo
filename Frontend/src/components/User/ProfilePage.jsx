import { useEffect, useState } from "react";
import axios from "axios";
import { useSeo } from "../../hooks/useSeo";
import Navbar from "../Navbar";
import Footer from "../Footer";
import { useUserData } from "../../Context/UserDataContext";
import { Link } from "react-router-dom";
import { BookOpen, Bookmark, Bell, Trash2, GraduationCap, LogOut, ShieldCheck, Clock3, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { baseUrl } from "../../Baseurl";
import { useSupportPayments } from "../../Context/useSupportPayments";

export default function ProfilePage() {
    const { user, activity, removeAlert } = useUserData();
    const {
        enabled: supportEnabled,
        configLoading: supportConfigLoading,
        configError: supportConfigError,
        status: supportStatus,
        statusLoading,
        statusError,
        history: supportHistory,
        historyLoading,
        historyError,
        refreshStatus,
        loadHistory,
    } = useSupportPayments();
    const profileUser = user || {};
    const [loggingOut, setLoggingOut] = useState(false);
    useSeo({ title: "My profile", description: "Manage your account, saved jobs, alerts, and learning progress." });

    useEffect(() => {
        if (!supportEnabled) return;
        void loadHistory();
    }, [loadHistory, supportEnabled]);

    const removeJobAlert = async (alertId) => {
        try {
            await removeAlert(alertId);
            toast.success("Job alert removed.");
        } catch (error) {
            console.error("Could not remove job alert:", error);
            toast.error(error.response?.data?.error || "Could not remove this alert. Please try again.");
        }
    };

    const logout = async () => {
        setLoggingOut(true);
        try {
            await axios.post(`${baseUrl}/auth/logout`, {}, { withCredentials: true });
            const destination = new URL(window.location.href);
            destination.searchParams.set("signedOut", "1");
            window.location.assign(`${destination.pathname}${destination.search}${destination.hash}`);
        } catch (error) {
            console.error("Could not sign out:", error);
            toast.error(error.response?.data?.error || "Could not sign out. Please try again.");
            setLoggingOut(false);
        }
    };

    const stats = [
        { label: "Saved jobs", value: activity.savedJobs.length, icon: Bookmark, href: "/saved-jobs" },
        { label: "Job alerts", value: activity.alerts.length, icon: Bell, href: "#job-alerts" },
        { label: "Completed cheat sheets", value: activity.completedCheatSheets.length, icon: BookOpen, href: "/learn/cheat-sheets" },
        { label: "Roadmaps started", value: Object.keys(activity.roadmapProgress).length, icon: GraduationCap, href: "/learn/roadmaps" },
    ];
    const isSupporter = supportStatus?.isSupporter ?? Boolean(profileUser.isSupporter);
    const supporterLifetime = supportStatus?.supporterLifetime ?? Boolean(profileUser.supporterLifetime);
    const supporterUntil = supportStatus?.supporterUntil || profileUser.supporterUntil;
    const remainingDays = supporterUntil
        ? Math.max(0, Math.ceil((new Date(supporterUntil).getTime() - Date.now()) / 86400000))
        : null;
    const latestPayment = supportStatus?.latestPayment;
    const formatSupportDate = (value) => {
        if (!value) return "—";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    };
    const statusClass = (value) => ({
        verified: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
        claimed: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
        pending: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
        rejected: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
        expired: "bg-slate-100 text-slate-700 dark:bg-gray-800 dark:text-gray-300",
    }[value] || "bg-slate-100 text-slate-700 dark:bg-gray-800 dark:text-gray-300");
    const avatarRing = isSupporter ? "supporter-gradient-border supporter-gradient-border--avatar" : "";

    return (
        <>
            <Navbar />
            <main className="min-h-screen bg-slate-50 pb-16 pt-28 dark:bg-gray-950">
                <div className="mx-auto max-w-5xl px-4 sm:px-6">
                    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <p className="text-sm font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">Your account</p>
                            <h1 className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">My profile</h1>
                            <p className="mt-2 text-slate-600 dark:text-gray-300">Your saved jobs, alerts, and learning progress sync across devices.</p>
                        </div>
                        <button
                            type="button"
                            onClick={logout}
                            disabled={loggingOut}
                            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-60 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30 sm:self-auto"
                        >
                            <LogOut className="h-4 w-4" />
                            {loggingOut ? "Logging out..." : "Log out"}
                        </button>
                    </header>

                    <section className={`flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm dark:bg-gray-900 sm:flex-row sm:items-center ${isSupporter ? "supporter-gradient-border supporter-gradient-border--profile" : "border border-slate-200 dark:border-gray-800"}`}>
                        {profileUser.picture
                            ? <img src={profileUser.picture} alt="" referrerPolicy="no-referrer" className={`h-20 w-20 rounded-full object-cover ${avatarRing}`} />
                            : <span className={`grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 ${avatarRing}`}>{(profileUser.name || profileUser.email || "U").slice(0, 1).toUpperCase()}</span>}
                        <div className="min-w-0 flex-1">
                            <h2 className="truncate text-xl font-bold text-slate-900 dark:text-white">{profileUser.name}</h2>
                            <p className="mt-1 truncate text-sm text-slate-600 dark:text-gray-300">{profileUser.email}</p>
                            <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                {profileUser.emailVerified ? "Verified Google account" : "Google account"}
                            </p>
                            {isSupporter && (
                                <span className="supporter-gradient-border supporter-gradient-border--badge mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                                    <ShieldCheck className="h-3.5 w-3.5" /> Supporter
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-gray-400">
                            Member since {profileUser.createdAt ? new Date(profileUser.createdAt).toLocaleDateString() : "—"}
                        </p>
                    </section>

                    <section className="mt-6 rounded-2xl border border-emerald-200 bg-gradient-to-br from-white to-emerald-50/70 p-6 shadow-sm dark:border-emerald-900/60 dark:from-gray-900 dark:to-emerald-950/20">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300">Supporter status</p>
                                <h2 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
                                    {supportConfigLoading ? "Checking support status…" : isSupporter ? "Supporter thank-you badge active" : "No active Supporter badge"}
                                </h2>
                                {isSupporter && (
                                    <p className="mt-2 text-sm text-slate-600 dark:text-gray-300">
                                        {supporterLifetime
                                            ? "Your Supporter thank-you badge is active for life."
                                            : supporterUntil
                                                ? `Supporter badge expires on ${formatSupportDate(supporterUntil)}${remainingDays !== null ? ` · ${remainingDays} day${remainingDays === 1 ? "" : "s"} remaining` : ""}.`
                                                : "Your Supporter thank-you badge is active."}
                                    </p>
                                )}
                                {!isSupporter && !supporterLifetime && supporterUntil && (
                                    <p className="mt-2 text-sm text-slate-600 dark:text-gray-300">
                                        Supporter badge expired on {formatSupportDate(supporterUntil)}.
                                    </p>
                                )}
                                {!isSupporter && latestPayment && (
                                    <p className="mt-2 text-sm text-slate-600 dark:text-gray-300">
                                        Latest payment: ₹{latestPayment.amount} · {latestPayment.status}
                                        {latestPayment.rejectReason ? ` · ${latestPayment.rejectReason}` : ""}
                                    </p>
                                )}
                            </div>
                            <a href="#support-history" className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50 dark:border-emerald-900 dark:bg-gray-900 dark:text-emerald-200 dark:hover:bg-emerald-950/30">
                                Track payment history <ExternalLink className="h-4 w-4" />
                            </a>
                        </div>
                        {!supportConfigLoading && !supportEnabled && (
                            <p className="mt-4 rounded-xl bg-slate-100 p-3 text-sm text-slate-600 dark:bg-gray-800 dark:text-gray-300">
                                Support payments are currently disabled.
                            </p>
                        )}
                        {supportConfigError && <p className="mt-4 text-sm text-rose-700 dark:text-rose-300" role="alert">{supportConfigError}</p>}
                        {statusError && <p className="mt-4 text-sm text-amber-700 dark:text-amber-300" role="alert">{statusError}</p>}
                        {statusLoading && <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-gray-400"><Clock3 className="h-4 w-4" /> Refreshing membership details…</p>}
                    </section>

                    <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Account activity summary">
                        {stats.map(({ label, value, icon: Icon, href }) => (
                            <Link key={label} to={href} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-800 dark:bg-gray-900">
                                <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
                                <p className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                                <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">{label}</p>
                            </Link>
                        ))}
                    </section>

                    <section id="support-history" className="mt-8 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Support payment history</h2>
                                <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">Track support payment review and any rejection reason.</p>
                            </div>
                            {supportEnabled && <button type="button" onClick={() => { void refreshStatus(); void loadHistory(); }} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">Refresh</button>}
                        </div>
                        {historyError && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" role="alert">{historyError}</p>}
                        {historyLoading ? (
                            <p className="mt-5 text-sm text-slate-500 dark:text-gray-400" role="status">Loading payment history…</p>
                        ) : supportHistory.length ? (
                            <div className="mt-5 divide-y divide-slate-100 dark:divide-gray-800">
                                {supportHistory.map((payment) => (
                                    <article key={payment.id} className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0">
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 dark:text-white">₹{payment.amount}{payment.supportTerm ? ` · ${payment.supportTerm} thank-you badge` : ""} <span className="mx-1 text-slate-300">·</span> <span className="font-mono text-sm">{payment.reference}</span></p>
                                            <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">Created {formatSupportDate(payment.createdAt)}{payment.utr ? ` · UTR ${payment.utr}` : ""}{payment.verifiedAt ? ` · Verified ${formatSupportDate(payment.verifiedAt)}` : ""}{payment.expiresAt && payment.status === "pending" ? ` · Expires ${formatSupportDate(payment.expiresAt)}` : ""}</p>
                                            {payment.rejectReason && <p className="mt-1 text-xs font-semibold text-rose-700 dark:text-rose-300">Reason: {payment.rejectReason}</p>}
                                        </div>
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusClass(payment.status)}`}>{payment.status}</span>
                                    </article>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-gray-800 dark:text-gray-300">
                                {supportEnabled ? "No support payments yet." : "Support history will appear here if you make a support payment while the feature is enabled."}
                            </p>
                        )}
                    </section>

                    <section id="job-alerts" className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Job alerts</h2>
                                <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">Manage the alert preferences saved to your account.</p>
                            </div>
                            <button type="button" onClick={() => window.dispatchEvent(new Event("open-job-alert"))} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
                                Create alert
                            </button>
                        </div>
                        {activity.alerts.length ? (
                            <ul className="mt-5 divide-y divide-slate-100 dark:divide-gray-800">
                                {activity.alerts.map((alert) => (
                                    <li key={alert._id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                                        <div>
                                            <p className="font-semibold text-slate-900 dark:text-white">{alert.role} · {alert.city}</p>
                                            <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{alert.level} · {alert.delivery}</p>
                                        </div>
                                        <button type="button" onClick={() => removeJobAlert(alert._id)} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30">
                                            <Trash2 className="h-4 w-4" /> Remove
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-gray-800 dark:text-gray-300">You have no job alerts yet.</p>
                        )}
                        <p className="mt-4 text-xs text-slate-500 dark:text-gray-500">Alert preferences are saved here. Email or Telegram notifications are not sent by this feature yet.</p>
                    </section>

                    <p className="mt-6 text-sm text-slate-500 dark:text-gray-400">
                        Your Google name, email, and profile photo are managed by Google. Your dark/light theme remains saved on this device.
                    </p>
                </div>
            </main>
            <Footer />
        </>
    );
}
