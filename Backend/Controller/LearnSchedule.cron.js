import cron from "node-cron";
import { publishScheduledLearnResources } from "./Learn.controller.js";

export function startLearnScheduleCron() {
    cron.schedule("* * * * *", async () => {
        try {
            const publishedCount = await publishScheduledLearnResources();
            if (publishedCount) console.log(`[learn] published ${publishedCount} scheduled resource(s)`);
        } catch (error) {
            console.error("[learn] scheduled publishing failed:", error.message);
        }
    }, { timezone: "Asia/Kolkata" });
}
