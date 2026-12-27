import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import PropTypes from "prop-types";
import { baseUrl } from "../Baseurl";

const UserDataContext = createContext(null);
const EMPTY_ACTIVITY = {
    savedJobs: [],
    savedJobsStatus: {},
    alerts: [],
    completedCheatSheets: [],
    roadmapProgress: {},
    legacyMigrationCompleted: false,
};
const activityUrl = `${baseUrl}/user/activity`;

function showGoogleSignInPrompt() {
    const destination = new URL(window.location.href);
    destination.searchParams.set("signedOut", "1");
    window.location.assign(`${destination.pathname}${destination.search}${destination.hash}`);
}

function parseLocalValue(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.error(`Could not read legacy activity "${key}":`, error);
        return fallback;
    }
}

function readLegacyActivity() {
    const roadmapProgress = {};
    try {
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (!key?.startsWith("learn-roadmap-")) continue;
            const slug = key.slice("learn-roadmap-".length);
            const value = parseLocalValue(key, {});
            if (value && typeof value === "object" && !Array.isArray(value)) roadmapProgress[slug] = value;
        }
    } catch (error) {
        console.error("Could not read legacy roadmap progress:", error);
    }
    return {
        savedJobs: parseLocalValue("savedJobs", []),
        savedJobsStatus: parseLocalValue("savedJobsStatus", {}),
        alerts: parseLocalValue("tji_alerts", []),
        completedCheatSheets: parseLocalValue("learn-completed-cheat-sheets", []),
        roadmapProgress,
    };
}

function readLocalSavedJobsActivity() {
    return normalizeActivity({
        savedJobs: parseLocalValue("savedJobs", []),
        savedJobsStatus: parseLocalValue("savedJobsStatus", {}),
    });
}

function persistLocalSavedJobs(savedJobs, savedJobsStatus) {
    try {
        localStorage.setItem("savedJobs", JSON.stringify(savedJobs));
        localStorage.setItem("savedJobsStatus", JSON.stringify(savedJobsStatus));
    } catch (error) {
        console.error("Could not save jobs locally:", error);
        throw error;
    }
}

function clearLegacyActivity() {
    try {
        ["savedJobs", "savedJobsStatus", "tji_alerts", "learn-completed-cheat-sheets"].forEach((key) => localStorage.removeItem(key));
        const roadmapKeys = [];
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (key?.startsWith("learn-roadmap-")) roadmapKeys.push(key);
        }
        roadmapKeys.forEach((key) => localStorage.removeItem(key));
    } catch (error) {
        console.error("Could not remove migrated local activity:", error);
    }
}

function normalizeActivity(activity = {}) {
    return {
        savedJobs: Array.isArray(activity.savedJobs) ? activity.savedJobs : [],
        savedJobsStatus: activity.savedJobsStatus && typeof activity.savedJobsStatus === "object"
            ? activity.savedJobsStatus
            : {},
        alerts: Array.isArray(activity.alerts) ? activity.alerts : [],
        completedCheatSheets: Array.isArray(activity.completedCheatSheets) ? activity.completedCheatSheets : [],
        roadmapProgress: activity.roadmapProgress && typeof activity.roadmapProgress === "object"
            ? activity.roadmapProgress
            : {},
        legacyMigrationCompleted: Boolean(activity.legacyMigrationCompleted),
    };
}

export function UserDataProvider({ user, googleSignInRequired = true, children }) {
    const [activity, setActivity] = useState(() => (
        user?.id ? EMPTY_ACTIVITY : readLocalSavedJobsActivity()
    ));
    const [activityLoading, setActivityLoading] = useState(true);
    const [activityError, setActivityError] = useState("");
    const activityRef = useRef(activity);

    const commitActivity = useCallback((nextActivity) => {
        const normalized = normalizeActivity(nextActivity);
        activityRef.current = normalized;
        setActivity(normalized);
    }, []);

    const loadActivity = useCallback(async () => {
        if (!user?.id) return;
        setActivityLoading(true);
        setActivityError("");
        try {
            let { data } = await axios.get(activityUrl, { withCredentials: true });
            if (!data.legacyMigrationCompleted) {
                const migrated = await axios.post(`${activityUrl}/migrate`, readLegacyActivity(), { withCredentials: true });
                data = migrated.data;
                clearLegacyActivity();
            }
            commitActivity(data);
        } catch (error) {
            console.error("Could not load user activity:", error);
            if (error.response?.status === 401) {
                showGoogleSignInPrompt();
                return;
            }
            setActivityError(error.response?.data?.error || "Your saved account data could not be loaded.");
        } finally {
            setActivityLoading(false);
        }
    }, [commitActivity, user?.id]);

    useEffect(() => {
        if (!user?.id) {
            commitActivity(readLocalSavedJobsActivity());
            setActivityError("");
            setActivityLoading(false);
            return;
        }
        loadActivity();
    }, [commitActivity, loadActivity, user?.id]);

    const saveActivity = useCallback(async (path, body) => {
        if (!user?.id) throw new Error("Sign in to save account activity.");
        try {
            const { data } = await axios.put(`${activityUrl}/${path}`, body, { withCredentials: true });
            commitActivity(data);
            return data;
        } catch (error) {
            if (error.response?.status === 401) showGoogleSignInPrompt();
            throw error;
        }
    }, [commitActivity, user?.id]);

    const toggleSavedJob = useCallback(async (job) => {
        const jobId = String(job?._id || job?.slug || "");
        if (!jobId) throw new Error("This job cannot be saved because it has no ID.");
        const current = activityRef.current;
        const exists = current.savedJobs.some((savedJob) => String(savedJob._id || savedJob.slug) === jobId);
        const savedJobs = exists
            ? current.savedJobs.filter((savedJob) => String(savedJob._id || savedJob.slug) !== jobId)
            : [job, ...current.savedJobs];
        const savedJobsStatus = { ...current.savedJobsStatus };
        if (exists) delete savedJobsStatus[jobId];
        if (!user?.id) {
            persistLocalSavedJobs(savedJobs, savedJobsStatus);
            commitActivity({ ...current, savedJobs, savedJobsStatus });
            return;
        }
        await saveActivity("saved-jobs", { savedJobs, savedJobsStatus });
    }, [commitActivity, saveActivity, user?.id]);

    const setSavedJobStatus = useCallback(async (job, status) => {
        const jobId = String(job?._id || job?.slug || "");
        if (!jobId) throw new Error("This saved job has no ID.");
        const current = activityRef.current;
        const savedJobsStatus = { ...current.savedJobsStatus, [jobId]: status };
        if (!user?.id) {
            persistLocalSavedJobs(current.savedJobs, savedJobsStatus);
            commitActivity({ ...current, savedJobsStatus });
            return;
        }
        await saveActivity("saved-jobs", { savedJobs: current.savedJobs, savedJobsStatus });
    }, [commitActivity, saveActivity, user?.id]);

    const removeAlert = useCallback(async (alertId) => {
        const alerts = activityRef.current.alerts.filter((alert) => String(alert._id) !== String(alertId));
        await saveActivity("alerts", { alerts });
    }, [saveActivity]);

    const addAlert = useCallback(async (alert) => {
        await saveActivity("alerts", { alerts: [...activityRef.current.alerts, alert] });
    }, [saveActivity]);

    const markCheatSheetComplete = useCallback(async (id) => {
        const completedCheatSheets = activityRef.current.completedCheatSheets.includes(id)
            ? activityRef.current.completedCheatSheets
            : [...activityRef.current.completedCheatSheets, id];
        await saveActivity("learning", {
            completedCheatSheets,
            roadmapProgress: activityRef.current.roadmapProgress,
        });
    }, [saveActivity]);

    const setRoadmapProgress = useCallback(async (slug, checked) => {
        const roadmapProgress = { ...activityRef.current.roadmapProgress, [slug]: checked };
        await saveActivity("learning", {
            completedCheatSheets: activityRef.current.completedCheatSheets,
            roadmapProgress,
        });
    }, [saveActivity]);

    const value = useMemo(() => ({
        user,
        googleSignInRequired,
        activity,
        activityLoading,
        activityError,
        reloadActivity: loadActivity,
        toggleSavedJob,
        setSavedJobStatus,
        addAlert,
        removeAlert,
        markCheatSheetComplete,
        setRoadmapProgress,
    }), [
        user,
        googleSignInRequired,
        activity,
        activityLoading,
        activityError,
        loadActivity,
        toggleSavedJob,
        setSavedJobStatus,
        addAlert,
        removeAlert,
        markCheatSheetComplete,
        setRoadmapProgress,
    ]);

    return (
        <UserDataContext.Provider value={value}>
            {children}
            {user && activityError && (
                <div className="fixed bottom-4 right-4 z-[90] flex max-w-sm items-center gap-4 rounded-xl border border-amber-300 bg-white p-4 text-sm text-slate-800 shadow-xl dark:border-amber-800 dark:bg-gray-900 dark:text-gray-100" role="alert">
                    <p>{activityError}</p>
                    <button type="button" className="shrink-0 font-bold text-emerald-700 hover:underline dark:text-emerald-300" onClick={loadActivity}>
                        Retry
                    </button>
                </div>
            )}
        </UserDataContext.Provider>
    );
}

UserDataProvider.propTypes = {
    user: PropTypes.shape({ id: PropTypes.string.isRequired }),
    googleSignInRequired: PropTypes.bool,
    children: PropTypes.node.isRequired,
};

export function useUserData() {
    const value = useContext(UserDataContext);
    if (!value) throw new Error("User data must be used within UserDataProvider.");
    return value;
}
