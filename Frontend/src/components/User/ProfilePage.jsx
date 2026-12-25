import { useState } from "react";
import axios from "axios";
import { useSeo } from "../../hooks/useSeo";
import Navbar from "../Navbar";
import Footer from "../Footer";
import { useUserData } from "../../Context/UserDataContext";
import { Link } from "react-router-dom";
import { BookOpen, Bookmark, Bell, Trash2, GraduationCap, LogOut } from "lucide-react";
import toast from "react-hot-toast";
import { baseUrl } from "../../Baseurl";

export default function ProfilePage() {
    const { user, activity, removeAlert } = useUserData();
    const profileUser = user || {};
    const [loggingOut, setLoggingOut] = useState(false);
    useSeo({ title: "My profile", description: "Manage your account, saved jobs, alerts, and learning progress." });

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

                    <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-center">
                        {profileUser.picture
                            ? <img src={profileUser.picture} alt="" referrerPolicy="no-referrer" className="h-20 w-20 rounded-full object-cover" />
                            : <span className="grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{(profileUser.name || profileUser.email || "U").slice(0, 1).toUpperCase()}</span>}
                        <div className="min-w-0 flex-1">
                            <h2 className="truncate text-xl font-bold text-slate-900 dark:text-white">{profileUser.name}</h2>
                            <p className="mt-1 truncate text-sm text-slate-600 dark:text-gray-300">{profileUser.email}</p>
                            <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                {profileUser.emailVerified ? "Verified Google account" : "Google account"}
                            </p>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-gray-400">
                            Member since {profileUser.createdAt ? new Date(profileUser.createdAt).toLocaleDateString() : "—"}
                        </p>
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
