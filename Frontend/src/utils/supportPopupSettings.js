export function getSupportPopupCloseEnabled(value) {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        const normalizedValue = value.trim().toLowerCase();
        if (normalizedValue === "true") return true;
        if (normalizedValue === "false") return false;
    }
    return true;
}

export function canShowSupportPopupCloseButton(enabled, paymentStatus) {
    return enabled || paymentStatus === "claimed";
}
