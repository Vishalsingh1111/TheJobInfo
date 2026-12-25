import { useContext } from "react";
import { SupportPaymentContext } from "./supportPaymentContext";

export function useSupportPayments() {
    const value = useContext(SupportPaymentContext);
    if (!value) throw new Error("Support payments must be used within SupportPaymentProvider.");
    return value;
}
