export const APPLY_AD_LAST_OPENED_KEY = "thejobinfo-apply-ad-last-opened-at";
export const APPLY_AD_COOLDOWN_MS = 5 * 60 * 60 * 1000;

export function shouldOpenApplyAd(lastOpenedAt, now = Date.now()) {
    if (typeof lastOpenedAt !== "string" || lastOpenedAt.trim() === "") return true;

    const timestamp = Number(lastOpenedAt);
    if (!Number.isFinite(timestamp)) return true;

    const elapsed = now - timestamp;
    return elapsed < 0 || elapsed >= APPLY_AD_COOLDOWN_MS;
}
