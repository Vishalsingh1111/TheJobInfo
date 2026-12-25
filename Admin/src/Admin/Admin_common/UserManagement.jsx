import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { BookOpen, Bookmark, Bell, Eye, GraduationCap, Search, ShieldCheck, ShieldOff, Trash2, Users, X } from "lucide-react";
import { baseUrl } from "../../Baseurl";

const savedJobFields = [
    ["Listing ID", "_id"],
    ["Job number", "id"],
    ["Slug", "slug"],
    ["Title", "title"],
    ["Company", "company"],
    ["Location", "location"],
    ["City", "city"],
    ["Category", "category"],
    ["Job type", "jobType"],
    ["Level", "level"],
    ["Experience", "experience"],
    ["Work mode", "workMode"],
    ["Salary", "salary"],
    ["Salary note", "salaryNote"],
    ["Posted at", "postedAt"],
    ["Application deadline", "lastDate"],
    ["Website", "website"],
    ["Apply link", "applyLink"],
    ["Summary", "summary"],
    ["About company", "aboutCompany"],
    ["Description", "description"],
    ["Responsibilities", "responsibilities"],
    ["Eligibility", "eligibility"],
    ["Required skills", "requiredSkills"],
    ["Apply if", "applyIf"],
    ["Selection process", "selectionProcess"],
    ["Benefits", "benefits"],
    ["Application steps", "applySteps"],
    ["Special note", "specialNote"],
    ["Preparation tips", "prepTips"],
    ["Preparation guide", "prepGuide"],
    ["FAQs", "faqs"],
    ["Custom sections", "customSections"],
    ["Source", "source"],
    ["Created at", "createdAt"],
    ["Updated at", "updatedAt"],
];
const wideSavedJobFields = new Set([
    "aboutCompany", "summary", "description", "responsibilities", "eligibility", "requiredSkills",
    "applyIf", "selectionProcess", "benefits", "applySteps", "specialNote", "prepTips", "prepGuide",
    "faqs", "customSections",
]);

function formatDate(value) {
    return value ? new Date(value).toLocaleDateString() : "Never";
}

function formatDetailValue(value) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
    return JSON.stringify(value, null, 2);
}

export default function UserManagement() {
    const [users, setUsers] = useState([]);
    const [queryInput, setQueryInput] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [workingId, setWorkingId] = useState("");
    const [error, setError] = useState("");
    const [selectedUser, setSelectedUser] = useState(null);
    const [userDetails, setUserDetails] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState("");

    const closeUserDetails = useCallback(() => {
        setSelectedUser(null);
        setUserDetails(null);
        setDetailsError("");
    }, []);

    const loadUsers = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const { data } = await axios.get(`${baseUrl}/admin/users`, { params: { q: query, page, limit: 25 } });
            setUsers(Array.isArray(data.users) ? data.users : []);
            setTotal(data.total || 0);
            setPages(Math.max(1, data.pages || 1));
        } catch (requestError) {
            console.error("Could not load user accounts:", requestError);
            setError(requestError.response?.data?.error || "Could not load users. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [page, query]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    useEffect(() => {
        if (!selectedUser) return undefined;
        const previousOverflow = document.body.style.overflow;
        const closeOnEscape = (event) => {
            if (event.key === "Escape") closeUserDetails();
        };
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [closeUserDetails, selectedUser]);

    const submitSearch = (event) => {
        event.preventDefault();
        setPage(1);
        setQuery(queryInput.trim());
    };

    const updateStatus = async (user) => {
        const isActive = !user.isActive;
        if (!isActive && !window.confirm(`Deactivate ${user.name || user.email}? They will no longer be able to sign in.`)) return;
        setWorkingId(user.id);
        setError("");
        try {
            await axios.patch(`${baseUrl}/admin/users/${user.id}/status`, { isActive });
            setUsers((current) => current.map((entry) => entry.id === user.id ? { ...entry, isActive } : entry));
            setSelectedUser((current) => current?.id === user.id ? { ...current, isActive } : current);
        } catch (requestError) {
            console.error("Could not update user account:", requestError);
            setError(requestError.response?.data?.error || "Could not update this account.");
        } finally {
            setWorkingId("");
        }
    };

    const viewUserDetails = async (user) => {
        setSelectedUser(user);
        setUserDetails(null);
        setDetailsError("");
        setDetailsLoading(true);
        try {
            const { data } = await axios.get(`${baseUrl}/admin/users/${user.id}`);
            setUserDetails(data);
        } catch (requestError) {
            console.error("Could not load user details:", requestError);
            setDetailsError(requestError.response?.data?.error || "Could not load this user's details.");
        } finally {
            setDetailsLoading(false);
        }
    };

    const removeUser = async (user) => {
        if (!window.confirm(`Permanently remove ${user.name || user.email} and all saved activity? This cannot be undone.`)) return;
        setWorkingId(user.id);
        setError("");
        try {
            await axios.delete(`${baseUrl}/admin/users/${user.id}`);
            if (selectedUser?.id === user.id) {
                closeUserDetails();
            }
            if (users.length === 1 && page > 1) setPage((current) => current - 1);
            else await loadUsers();
        } catch (requestError) {
            console.error("Could not remove user account:", requestError);
            setError(requestError.response?.data?.error || "Could not remove this account.");
        } finally {
            setWorkingId("");
        }
    };

    return (
        <section className="space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-700 dark:text-blue-300">
                        <Users className="h-4 w-4" /> Account administration
                    </p>
                    <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">User management</h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{total} registered account{total === 1 ? "" : "s"}</p>
                </div>
                <form onSubmit={submitSearch} className="flex w-full max-w-md gap-2">
                    <label className="sr-only" htmlFor="admin-user-search">Search users</label>
                    <input
                        id="admin-user-search"
                        value={queryInput}
                        onChange={(event) => setQueryInput(event.target.value)}
                        placeholder="Search name or email"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-gray-700 dark:bg-gray-900"
                    />
                    <button className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                        <Search className="h-4 w-4" /> Search
                    </button>
                </form>
            </header>

            {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">{error}</p>}

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-gray-800 dark:text-gray-400">
                        <tr>
                            <th className="px-5 py-4">User</th>
                            <th className="px-5 py-4">Joined / last login</th>
                            <th className="px-5 py-4">Saved jobs</th>
                            <th className="px-5 py-4">Alerts</th>
                            <th className="px-5 py-4">Status</th>
                            <th className="px-5 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-gray-800">
                        {loading ? (
                            <tr><td className="px-5 py-10 text-center text-slate-500" colSpan="6">Loading users...</td></tr>
                        ) : users.length ? users.map((user) => (
                            <tr key={user.id}>
                                <td className="px-5 py-4">
                                    <div className="flex items-center gap-3">
                                        {user.picture
                                            ? <img src={user.picture} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full object-cover" />
                                            : <span className="grid h-10 w-10 place-items-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-900/40 dark:text-blue-200">{(user.name || user.email || "U").slice(0, 1).toUpperCase()}</span>}
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-slate-900 dark:text-white">{user.name || "Unnamed user"}</p>
                                            <p className="truncate text-xs text-slate-500 dark:text-gray-400">{user.email}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-5 py-4 text-xs text-slate-600 dark:text-gray-300">
                                    <p>Joined {formatDate(user.createdAt)}</p>
                                    <p className="mt-1">Last login {formatDate(user.lastLoginAt)}</p>
                                </td>
                                <td className="px-5 py-4 text-slate-700 dark:text-gray-200">{user.savedJobCount}</td>
                                <td className="px-5 py-4 text-slate-700 dark:text-gray-200">{user.alertCount}</td>
                                <td className="px-5 py-4">
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200"}`}>
                                        {user.isActive ? "Active" : "Deactivated"}
                                    </span>
                                </td>
                                <td className="px-5 py-4">
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            disabled={workingId === user.id || detailsLoading}
                                            onClick={() => viewUserDetails(user)}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-900/50 dark:text-blue-300 dark:hover:bg-blue-950/30"
                                        >
                                            <Eye className="h-3.5 w-3.5" /> Details
                                        </button>
                                        <button
                                            type="button"
                                            disabled={workingId === user.id}
                                            onClick={() => updateStatus(user)}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                                        >
                                            {user.isActive ? <ShieldOff className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                                            {user.isActive ? "Deactivate" : "Reactivate"}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={workingId === user.id}
                                            onClick={() => removeUser(user)}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-300 dark:hover:bg-red-950/30"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" /> Remove
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr><td className="px-5 py-10 text-center text-slate-500 dark:text-gray-400" colSpan="6">No users found.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {selectedUser && (
                <div
                    className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-3 sm:p-6"
                    role="presentation"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeUserDetails();
                    }}
                >
                <section
                    className="max-h-[92vh] w-full max-w-6xl space-y-5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-900 sm:p-6"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="admin-user-details-title"
                    onMouseDown={(event) => event.stopPropagation()}
                >
                    <header className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            {selectedUser.picture
                                ? <img src={selectedUser.picture} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full object-cover" />
                                : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-900/40 dark:text-blue-200">{(selectedUser.name || selectedUser.email || "U").slice(0, 1).toUpperCase()}</span>}
                            <div className="min-w-0">
                                <h2 id="admin-user-details-title" className="truncate text-xl font-bold text-slate-900 dark:text-white">{selectedUser.name || "Unnamed user"}</h2>
                                <p className="truncate text-sm text-slate-500 dark:text-gray-400">{selectedUser.email}</p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">
                                    {selectedUser.emailVerified ? "Verified Google account" : "Google account"} · Joined {formatDate(selectedUser.createdAt)} · Last login {formatDate(selectedUser.lastLoginAt)}
                                </p>
                            </div>
                        </div>
                        <button type="button" onClick={closeUserDetails} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-gray-400 dark:hover:bg-gray-800" aria-label="Close user details">
                            <X className="h-5 w-5" />
                        </button>
                    </header>

                    {userDetails && (
                        <dl className="grid gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-gray-700 sm:grid-cols-2 lg:grid-cols-3">
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Account ID</dt><dd className="mt-1 break-all font-mono text-slate-800 dark:text-gray-200">{userDetails.user.id}</dd></div>
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Google account ID</dt><dd className="mt-1 break-all font-mono text-slate-800 dark:text-gray-200">{userDetails.user.googleId || "—"}</dd></div>
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Account status</dt><dd className="mt-1 text-slate-800 dark:text-gray-200">{userDetails.user.isActive ? "Active" : "Deactivated"}</dd></div>
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Email verified</dt><dd className="mt-1 text-slate-800 dark:text-gray-200">{userDetails.user.emailVerified ? "Yes" : "No"}</dd></div>
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Created</dt><dd className="mt-1 text-slate-800 dark:text-gray-200">{formatDate(userDetails.user.createdAt)}</dd></div>
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Updated</dt><dd className="mt-1 text-slate-800 dark:text-gray-200">{formatDate(userDetails.user.updatedAt)}</dd></div>
                            <div><dt className="text-xs font-semibold uppercase text-slate-500 dark:text-gray-400">Last login</dt><dd className="mt-1 text-slate-800 dark:text-gray-200">{formatDate(userDetails.user.lastLoginAt)}</dd></div>
                        </dl>
                    )}

                    {detailsLoading ? (
                        <p className="py-8 text-center text-sm text-slate-500 dark:text-gray-400" role="status">Loading user activity...</p>
                    ) : detailsError ? (
                        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">{detailsError}</p>
                    ) : userDetails && (
                        <>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="User activity summary">
                                {[
                                    { label: "Saved jobs", value: userDetails.activity.savedJobs.length, Icon: Bookmark },
                                    { label: "Job alerts", value: userDetails.activity.alerts.length, Icon: Bell },
                                    { label: "Completed cheat sheets", value: userDetails.activity.completedCheatSheets.length, Icon: BookOpen },
                                    { label: "Roadmaps started", value: Object.keys(userDetails.activity.roadmapProgress).length, Icon: GraduationCap },
                                ].map(({ label, value, Icon }) => (
                                    <div key={label} className="rounded-xl border border-slate-200 p-4 dark:border-gray-700">
                                        <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
                                        <p className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{value}</p>
                                        <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{label}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="grid gap-5 lg:grid-cols-2">
                                <section className="rounded-xl border border-slate-200 p-4 dark:border-gray-700">
                                    <h3 className="font-bold text-slate-900 dark:text-white">Saved jobs & application status</h3>
                                    {userDetails.activity.savedJobs.length ? (
                                        <ul className="mt-3 divide-y divide-slate-100 dark:divide-gray-800">
                                            {userDetails.activity.savedJobs.map((job) => (
                                                <li key={job._id} className="py-4">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-slate-800 dark:text-gray-200">{job.title}</p>
                                                            <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{job.company}{job.location ? ` · ${job.location}` : ""}</p>
                                                            <p className="mt-1 break-all text-xs text-slate-400 dark:text-gray-500">Saved {job.savedAt ? new Date(job.savedAt).toLocaleString() : "date unavailable"} · ID {job._id}</p>
                                                        </div>
                                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-gray-800 dark:text-gray-300">{job.status}</span>
                                                    </div>
                                                    {job.listing ? (
                                                        <details className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-gray-800">
                                                            <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-blue-300">View all available listing details</summary>
                                                            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                                                                {savedJobFields.map(([label, field]) => {
                                                                    const value = job.listing[field];
                                                                    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) return null;
                                                                    return (
                                                                        <div key={field} className={wideSavedJobFields.has(field) ? "sm:col-span-2" : ""}>
                                                                            <dt className="text-xs font-bold uppercase text-slate-500 dark:text-gray-400">{label}</dt>
                                                                            <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-gray-300">{formatDetailValue(value)}</dd>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </dl>
                                                        </details>
                                                    ) : (
                                                        <p className="mt-3 text-xs text-slate-500 dark:text-gray-400">The original job listing is no longer available; this saved snapshot is all that remains.</p>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : <p className="mt-3 text-sm text-slate-500 dark:text-gray-400">No saved jobs.</p>}
                                </section>

                                <section className="rounded-xl border border-slate-200 p-4 dark:border-gray-700">
                                    <h3 className="font-bold text-slate-900 dark:text-white">Job alert preferences</h3>
                                    {userDetails.activity.alerts.length ? (
                                        <ul className="mt-3 divide-y divide-slate-100 dark:divide-gray-800">
                                            {userDetails.activity.alerts.map((alert) => (
                                                <li key={alert._id} className="py-3">
                                                    <p className="font-semibold text-slate-800 dark:text-gray-200">{alert.role} · {alert.city}</p>
                                                    <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{alert.level} · {alert.delivery}</p>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : <p className="mt-3 text-sm text-slate-500 dark:text-gray-400">No job alerts.</p>}
                                </section>

                                <section className="rounded-xl border border-slate-200 p-4 dark:border-gray-700">
                                    <h3 className="font-bold text-slate-900 dark:text-white">Completed cheat sheets</h3>
                                    {userDetails.activity.completedCheatSheets.length ? (
                                        <ul className="mt-3 space-y-2">
                                            {userDetails.activity.completedCheatSheets.map((sheetId) => (
                                                <li key={sheetId} className="break-all rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-gray-800 dark:text-gray-300">{sheetId}</li>
                                            ))}
                                        </ul>
                                    ) : <p className="mt-3 text-sm text-slate-500 dark:text-gray-400">No completed cheat sheets.</p>}
                                </section>

                                <section className="rounded-xl border border-slate-200 p-4 dark:border-gray-700">
                                    <h3 className="font-bold text-slate-900 dark:text-white">Roadmap progress</h3>
                                    {Object.entries(userDetails.activity.roadmapProgress).length ? (
                                        <ul className="mt-3 space-y-3">
                                            {Object.entries(userDetails.activity.roadmapProgress).map(([slug, checks]) => {
                                                const totalChecks = Object.keys(checks).length;
                                                const completedChecks = Object.values(checks).filter(Boolean).length;
                                                return (
                                                    <li key={slug} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-gray-800">
                                                        <p className="break-all text-sm font-semibold text-slate-800 dark:text-gray-200">{slug}</p>
                                                        <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{completedChecks} of {totalChecks} checklist items complete</p>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    ) : <p className="mt-3 text-sm text-slate-500 dark:text-gray-400">No roadmap progress.</p>}
                                </section>
                            </div>
                        </>
                    )}
                </section>
                </div>
            )}

            <footer className="flex items-center justify-between text-sm text-slate-600 dark:text-gray-400">
                <span>Page {page} of {pages}</span>
                <div className="flex gap-2">
                    <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40 dark:border-gray-700">Previous</button>
                    <button type="button" disabled={page >= pages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40 dark:border-gray-700">Next</button>
                </div>
            </footer>
        </section>
    );
}
