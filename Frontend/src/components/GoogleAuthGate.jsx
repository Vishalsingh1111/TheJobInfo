import { useEffect, useState } from "react";
import axios from "axios";
import PropTypes from "prop-types";
import { useLocation } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { baseUrl } from "../Baseurl";
import { UserDataProvider } from "../Context/UserDataContext";
import SupportPaymentProvider from "./SupportPaymentProvider";
import { getSupportPopupCloseEnabled } from "../utils/supportPopupSettings";

function getReturnTo(location) {
    const search = new URLSearchParams(location.search);
    search.delete("authError");
    search.delete("signedOut");
    const query = search.toString();
    return `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
}

function startGoogleSignIn(returnTo) {
    const backendUrl = new URL(`${baseUrl.replace(/\/+$/, "")}/`);
    const loginUrl = new URL("auth/google", backendUrl);
    loginUrl.searchParams.set("returnTo", returnTo);
    window.location.assign(loginUrl.toString());
}

export default function GoogleAuthGate({ children }) {
    const location = useLocation();
    const [status, setStatus] = useState("checking");
    const [user, setUser] = useState(null);
    const [supportEnabled, setSupportEnabled] = useState(false);
    const [supportPopupCloseEnabled, setSupportPopupCloseEnabled] = useState(true);
    const returnTo = getReturnTo(location);
    const hasAuthError = new URLSearchParams(location.search).has("authError");
    const hasSignedOut = new URLSearchParams(location.search).has("signedOut");

    useEffect(() => {
        let isMounted = true;
        let promptTimer;

        axios.get(`${baseUrl}/auth/me`, { withCredentials: true })
            .then(({ data }) => {
                if (isMounted) {
                    if (data.googleSignInRequired === false) {
                        setUser(null);
                        setSupportEnabled(false);
                        setStatus("optional");
                        return;
                    }
                    setUser(data.user);
                    setSupportEnabled(Boolean(data.supportEnabled));
                    setSupportPopupCloseEnabled(getSupportPopupCloseEnabled(data.supportPopupCloseEnabled));
                    setStatus("authenticated");
                }
            })
            .catch((error) => {
                if (!isMounted) return;
                if (error.response?.status === 401) {
                    setStatus("prompt-delay");
                    promptTimer = window.setTimeout(() => {
                        if (!isMounted) return;
                        setStatus(hasSignedOut ? "signed-out" : hasAuthError ? "error" : "login-required");
                    }, 1000);
                    return;
                }
                if (error.response?.status === 403) {
                    setStatus("deactivated");
                    return;
                }
                setStatus("unavailable");
            });

        return () => {
            isMounted = false;
            window.clearTimeout(promptTimer);
        };
    }, [hasAuthError, hasSignedOut, returnTo]);

    if (status === "authenticated") {
        return (
            <UserDataProvider user={user} googleSignInRequired>
                <SupportPaymentProvider
                    supportEnabled={supportEnabled}
                    supportPopupCloseEnabled={supportPopupCloseEnabled}
                >
                    {children}
                </SupportPaymentProvider>
            </UserDataProvider>
        );
    }

    const retry = () => {
        if (status === "error" || status === "signed-out" || status === "login-required") {
            startGoogleSignIn(returnTo);
        } else {
            window.location.reload();
        }
    };

    const showLoginDialog = ["login-required", "signed-out", "error", "deactivated", "unavailable"].includes(status);

    return (
        <>
            <UserDataProvider user={null} googleSignInRequired={status !== "optional"}>
                <SupportPaymentProvider supportEnabled={false}>{children}</SupportPaymentProvider>
            </UserDataProvider>
            {showLoginDialog && (
                <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
                    <section
                        className="w-full max-w-lg rounded-3xl border border-white/20 bg-white p-7 text-center shadow-2xl dark:border-gray-700 dark:bg-gray-900 sm:p-9"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="google-login-title"
                        aria-describedby="google-login-description"
                    >
                        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200">
                            <span className="text-xl font-black" aria-hidden="true">TJ</span>
                        </div>
                        <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">TheJobInfo account</p>
                        <h1 id="google-login-title" className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                            {status === "signed-out" ? "You’re signed out" : status === "error" ? "Sign-in wasn’t completed" : status === "deactivated" ? "Account unavailable" : status === "unavailable" ? "Can’t verify your sign-in" : "Welcome to TheJobInfo"}
                        </h1>
                        <p id="google-login-description" className="mt-3 text-sm leading-6 text-slate-600 dark:text-gray-300">
                            {status === "login-required" && "Sign in with Google to continue and sync your saved jobs and learning progress."}
                            {status === "signed-out" && "Sign in with Google whenever you’re ready to continue."}
                            {status === "error" && "Google sign-in could not be completed. You can try again."}
                            {status === "deactivated" && "This account has been deactivated. Please contact the site administrator."}
                            {status === "unavailable" && "We couldn’t check your account right now. Please try again shortly."}
                        </p>
                        {(status === "login-required" || status === "signed-out") && (
                            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-left text-xs leading-5 text-slate-600 dark:bg-gray-800 dark:text-gray-300">
                                Sign-in is handled by Google. TheJobInfo never receives or stores your Google password. To provide account features, we store your name, email, profile photo, and the jobs or learning activity you choose to save; this activity syncs across your devices.
                            </p>
                        )}
                        {(status === "login-required" || status === "signed-out" || status === "error") && (
                            <button
                                type="button"
                                onClick={retry}
                                className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-slate-800 shadow-sm ring-1 ring-slate-300 transition hover:bg-slate-50 dark:bg-gray-800 dark:text-white dark:ring-gray-700 dark:hover:bg-gray-700"
                            >
                                <FcGoogle size={22} aria-hidden="true" />
                                {status === "error" ? "Try Google sign-in again" : "Continue with Google"}
                            </button>
                        )}
                        {status === "unavailable" && (
                            <button type="button" onClick={retry} className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
                                Try again
                            </button>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}

GoogleAuthGate.propTypes = {
    children: PropTypes.node.isRequired,
};
