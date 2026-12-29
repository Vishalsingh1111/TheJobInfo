import { baseUrl } from "../Baseurl";

export function getGoogleSignInReturnTo(location) {
    const search = new URLSearchParams(location.search);
    search.delete("authError");
    search.delete("signedOut");
    const query = search.toString();
    return `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
}

export function startGoogleSignIn(returnTo) {
    const backendUrl = new URL(`${baseUrl.replace(/\/+$/, "")}/`);
    const loginUrl = new URL("auth/google", backendUrl);
    loginUrl.searchParams.set("returnTo", returnTo);
    window.location.assign(loginUrl.toString());
}
