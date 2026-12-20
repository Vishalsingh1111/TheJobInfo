import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BriefcaseBusiness, ChevronDown, GitCompareArrows, Bell } from "lucide-react";
import Navbar from "../Navbar";
import Footer from "../Footer";
import { useSeo } from "../../hooks/useSeo";

const STATUSES = ["Saved", "Applied", "Interviewing", "Offer"];

const readSavedJobs = () => {
    try {
        const saved = JSON.parse(localStorage.getItem("savedJobs") || "[]");
        return Array.isArray(saved) ? saved.filter((job) => job && (job._id || job.slug)) : [];
    } catch {
        return [];
    }
};

const readStatuses = () => {
    try {
        const statuses = JSON.parse(localStorage.getItem("savedJobsStatus") || "{}");
        return statuses && typeof statuses === "object" ? statuses : {};
    } catch {
        return {};
    }
};

export default function SavedJobs() {
    useSeo({
        title: "Saved jobs",
        description: "Keep saved roles in one place and track each application.",
    });

    const [jobs, setJobs] = useState(readSavedJobs);
    const [statuses, setStatuses] = useState(readStatuses);
    const [activeStatus, setActiveStatus] = useState("All");
    const [selected, setSelected] = useState([]);

    useEffect(() => {
        const sync = () => {
            setJobs(readSavedJobs());
            setStatuses(readStatuses());
        };
        window.addEventListener("saved-jobs-updated", sync);
        window.addEventListener("storage", sync);
        return () => {
            window.removeEventListener("saved-jobs-updated", sync);
            window.removeEventListener("storage", sync);
        };
    }, []);

    const statusFor = (job) => statuses[job._id || job.slug] || "Saved";

    const counts = useMemo(() => ({
        Saved: jobs.filter((job) => statusFor(job) === "Saved").length,
        Applied: jobs.filter((job) => statusFor(job) === "Applied").length,
        Interviewing: jobs.filter((job) => statusFor(job) === "Interviewing").length,
        Offer: jobs.filter((job) => statusFor(job) === "Offer").length,
    }), [jobs, statuses]);

    const visibleJobs = activeStatus === "All"
        ? jobs
        : jobs.filter((job) => statusFor(job) === activeStatus);

    const setStatus = (job, status) => {
        const key = job._id || job.slug;
        const next = { ...statuses, [key]: status };
        setStatuses(next);
        localStorage.setItem("savedJobsStatus", JSON.stringify(next));
    };

    const removeJob = (job) => {
        const next = jobs.filter((item) => (item._id || item.slug) !== (job._id || job.slug));
        setJobs(next);
        localStorage.setItem("savedJobs", JSON.stringify(next));
        window.dispatchEvent(new Event("saved-jobs-updated"));
    };

    const toggleSelected = (job) => {
        const key = job._id || job.slug;
        setSelected((current) => current.includes(key)
            ? current.filter((item) => item !== key)
            : [...current, key]);
    };

    return (
        <>
            <Navbar />
            <main className="min-h-[720px] bg-[#f3f8fb] pb-16 pt-[104px] dark:bg-gray-950">
                <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
                    <div className="page-hero-enter">
                        <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-teal-700 dark:border-teal-900 dark:bg-gray-900 dark:text-teal-300">
                            <BriefcaseBusiness className="h-3.5 w-3.5" />
                            New page · Saved &amp; tracker
                        </span>
                        <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Your <span className="text-teal-700 dark:text-teal-400">saved jobs</span>
                        </h1>
                        <p className="mt-2 text-base text-slate-600 dark:text-gray-300">
                            Keep roles in one place and track every application.
                        </p>
                    </div>

                    <section className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Saved job summary">
                        {[
                            ["Saved", jobs.length],
                            ["Applied", counts.Applied],
                            ["Interviewing", counts.Interviewing],
                            ["Offers", counts.Offer],
                        ].map(([label, count]) => (
                            <div key={label} className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-gray-800 dark:bg-gray-900">
                                <p className="text-3xl font-extrabold text-teal-800 dark:text-teal-300">{count}</p>
                                <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">{label}</p>
                            </div>
                        ))}
                    </section>

                    <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_250px]">
                        <section className="min-w-0">
                            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Saved job status">
                                    {["All", ...STATUSES].map((status) => (
                                        <button
                                            key={status}
                                            type="button"
                                            role="tab"
                                            aria-selected={activeStatus === status}
                                            onClick={() => setActiveStatus(status)}
                                            className={`rounded-full px-4 py-2 text-sm font-bold transition ${activeStatus === status
                                                ? "bg-teal-800 text-white"
                                                : "border border-slate-200 bg-white text-slate-700 hover:border-teal-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}
                                        >
                                            {status === "All" ? `All (${jobs.length})` : status}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    disabled={!selected.length}
                                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                                >
                                    <GitCompareArrows className="h-4 w-4" />
                                    Compare selected
                                </button>
                            </div>

                            {visibleJobs.length ? (
                                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-gray-800 dark:bg-gray-900">
                                    {visibleJobs.map((job) => {
                                        const key = job._id || job.slug;
                                        const status = statusFor(job);
                                        return (
                                            <article key={key} className="grid gap-3 border-b border-slate-100 px-4 py-4 last:border-b-0 sm:grid-cols-[32px_52px_minmax(0,1fr)_auto] sm:items-center sm:px-5 dark:border-gray-800">
                                                <input
                                                    type="checkbox"
                                                    checked={selected.includes(key)}
                                                    onChange={() => toggleSelected(job)}
                                                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                                                    aria-label={`Compare ${job.title}`}
                                                />
                                                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-base font-extrabold text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                                                    {(job.company || "J").slice(0, 1).toUpperCase()}
                                                </span>
                                                <div className="min-w-0">
                                                    <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
                                                        {job.title}
                                                    </h2>
                                                    <p className="mt-1 truncate text-sm text-slate-500 dark:text-gray-400">
                                                        {job.company}{job.location ? ` · ${job.location}` : ""}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                                                    <label className="relative">
                                                        <span className="sr-only">Application status</span>
                                                        <select
                                                            value={status}
                                                            onChange={(event) => setStatus(job, event.target.value)}
                                                            className="appearance-none rounded-full border border-slate-200 bg-white py-2 pl-3 pr-8 text-xs font-bold text-slate-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                                                        >
                                                            {STATUSES.map((option) => <option key={option}>{option}</option>)}
                                                        </select>
                                                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
                                                    </label>
                                                    <button type="button" onClick={() => removeJob(job)} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:border-teal-300 hover:text-teal-700 dark:border-gray-700 dark:text-gray-200">
                                                        Remove
                                                    </button>
                                                    <Link
                                                        to={`/jobdetail/${job.slug || job._id}`}
                                                        className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
                                                    >
                                                        Open →
                                                    </Link>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-gray-800 dark:bg-gray-900">
                                    <BriefcaseBusiness className="mx-auto h-10 w-10 text-teal-600" />
                                    <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">No saved jobs here</h2>
                                    <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">Save roles from a listing to add them to your tracker.</p>
                                    <Link to="/Fresher-Jobs" className="mt-5 inline-flex rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white">
                                        Browse jobs
                                    </Link>
                                </div>
                            )}
                        </section>

                        <aside className="space-y-5">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-gray-800 dark:bg-gray-900">
                                <h2 className="font-extrabold text-slate-900 dark:text-white">Job alerts</h2>
                                <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">0 active alerts</p>
                                <button type="button" className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white">
                                    <Bell className="h-4 w-4" />
                                    Create alert
                                </button>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-gray-800 dark:bg-gray-900">
                                <h2 className="font-extrabold text-slate-900 dark:text-white">Sync across devices</h2>
                                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-gray-400">
                                    Saved jobs are stored on this device for quick access.
                                </p>
                            </div>
                        </aside>
                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
}
