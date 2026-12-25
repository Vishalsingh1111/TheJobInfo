import cron from "node-cron";
import SupportPayment from "../Modal/SupportPayment.modal.js";

export function startSupportExpiryCron() {
    cron.schedule("*/30 * * * *", async () => {
        try {
            const { modifiedCount } = await SupportPayment.updateMany(
                { status: "pending", expiresAt: { $lt: new Date() } },
                { $set: { status: "expired" } }
            );
            if (modifiedCount) console.log(`[support] expired ${modifiedCount} pending payment(s)`);
        } catch (error) {
            console.error("[support] payment expiry failed:", error.message);
        }
    }, { timezone: "Asia/Kolkata" });
}
