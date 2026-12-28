
// import { isPopularCompany } from "./Popularcompanies.js";

// const isRemote = (job) =>
//     job?.workMode === "Remote" || /\b(?:remote|work from home|wfh)\b/i.test(String(job?.location || ""));

// export function shouldPostToTelegram(job) {
//     return Boolean(job?.forceTelegram)
//         || job?.level === "internship"
//         || (job?.level === "fresher" && (isPopularCompany(job?.company) || isRemote(job)));
// }

// export function getTelegramSkipReason(job) {
//     if (job?.forceTelegram) return "";
//     if (job?.level === "internship") return "";
//     if (job?.level !== "fresher") return "job level is not eligible for Telegram";
//     if (!isPopularCompany(job?.company) && !isRemote(job)) return "job is neither from a popular company nor remote";
//     return "";
// }

// const getCleanRole = (title) => {
//     let t = String(title || "").trim();
//     if (!t) return "";
//     if (t.includes("|")) t = t.split("|").pop().trim();
//     t = t.replace(/\b(off[\s-]?campus|on[\s-]?campus)?\s*(recruitment|hiring|drive)\b\s*(20\d{2})?/gi, " ")
//         .replace(/\b20\d{2}\b/g, " ")
//         .replace(/\s{2,}/g, " ")
//         .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, "")
//         .trim();
//     return t || String(title).trim();
// };

// export const buildMessage = (job) => {
//     const lines = [];
//     if (job.company) lines.push(`Company: ${job.company}`);
//     const role = getCleanRole(job.title);
//     if (role) lines.push(`Role : ${role}`);
//     if (job.salary) lines.push(`Salary: ${job.salary}`);
//     if (job.location) lines.push(`Location : ${job.location}`);
//     if (job.jobType) lines.push(`Job Type : ${job.jobType}`);
//     if (job.experience) lines.push(`Experience: ${job.experience}`);
//     const site = String(process.env.SITE_URL || "").replace(/\/+$/, "");
//     lines.push("", `Apply Link: ${site}/jobdetail/${job.slug || job._id}`);
//     return lines.join("\n");
// };

// export const postJobToTelegram = async (job) => {
//     const reason = getTelegramSkipReason(job);
//     if (reason) {
//         console.log(`[telegram] skipped: ${reason}`);
//         return { skipped: true, reason };
//     }

//     const token = process.env.TELEGRAM_BOT_TOKEN;
//     const chatId = process.env.TELEGRAM_CHANNEL_ID;
//     if (!token || !chatId || token === "your_token_here") {
//         console.log("[telegram] skipped: bot credentials are not configured");
//         return { skipped: true, reason: "bot credentials are not configured" };
//     }
//     try {
//         const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
//             method: "POST",
//             headers: { "Content-Type": "application/json" },
//             body: JSON.stringify({ chat_id: chatId, text: buildMessage(job) }),
//             signal: AbortSignal.timeout(15000),
//         });
//         if (!res.ok) throw new Error(`Telegram API responded ${res.status}: ${await res.text()}`);
//         return { sent: true };
//     } catch (err) {
//         console.error("Telegram post failed:", err.cause?.code || err.message);
//         throw err;
//     }
// };


// Every job that is published on the website is posted to Telegram (any level, any company).
// forceTelegram is kept so existing manual posting keeps working.

export function shouldPostToTelegram(job) {
    return Boolean(job);
}

export function getTelegramSkipReason(job) {
    if (!job) return "no job to post";
    return "";
}

export const getCleanRole = (title) => {
    let t = String(title || "").trim();
    if (!t) return "";
    if (t.includes("|")) t = t.split("|").pop().trim();
    t = t.replace(/\b(off[\s-]?campus|on[\s-]?campus)?\s*(recruitment|hiring|drive)\b\s*(20\d{2})?/gi, " ")
        .replace(/\b20\d{2}\b/g, " ")
        .replace(/\s{2,}/g, " ")
        .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, "")
        .trim();
    return t || String(title).trim();
};

export const buildMessage = (job) => {
    const lines = [];
    if (job.company) lines.push(`Company: ${job.company}`);
    const role = getCleanRole(job.title);
    if (role) lines.push(`Role : ${role}`);
    if (job.salary) lines.push(`Salary: ${job.salary}`);
    if (job.location) lines.push(`Location : ${job.location}`);
    if (job.jobType) lines.push(`Job Type : ${job.jobType}`);
    if (job.experience) lines.push(`Experience: ${job.experience}`);
    const identifier = String(job.slug || job._id || "").trim();
    if (identifier) {
        let siteUrl = "https://thejobinfo.in";
        try {
            siteUrl = new URL(process.env.SITE_URL || siteUrl).href.replace(/\/+$/, "");
        } catch {
            console.error("[telegram] invalid SITE_URL; falling back to https://thejobinfo.in");
        }
        lines.push("", `View Job Details: ${new URL(`/jobdetail/${encodeURIComponent(identifier)}`, `${siteUrl}/`).href}`);
    }
    if (job.applyLink) {
        try {
            const applyUrl = new URL(job.applyLink);
            if (["http:", "https:"].includes(applyUrl.protocol)) {
                lines.push(`Apply Link: ${applyUrl.href}`);
            }
        } catch {
            console.error("[telegram] skipping invalid job application link");
        }
    }
    return lines.join("\n");
};

export const postJobToTelegram = async (job) => {
    const reason = getTelegramSkipReason(job);
    if (reason) {
        console.log(`[telegram] skipped: ${reason}`);
        return { skipped: true, reason };
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHANNEL_ID;
    if (!token || !chatId || token === "your_token_here") {
        console.log("[telegram] skipped: bot credentials are not configured");
        return { skipped: true, reason: "bot credentials are not configured" };
    }
    try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text: buildMessage(job),
            }),
            signal: AbortSignal.timeout(15000),
        });
        const result = await res.json();
        if (!res.ok || result?.ok !== true) {
            throw new Error(`Telegram API responded ${result?.description || res.status}`);
        }
        return { sent: true };
    } catch (err) {
        console.error("Telegram post failed:", err.cause?.code || err.message);
        throw err;
    }
};

export async function notifySupportClaim({ reference, amount, utr }) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
    if (!token || !adminChatId) return { skipped: true, reason: "admin notifications are not configured" };
    try {
        const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: adminChatId,
                text: `Support payment claimed\nReference: ${reference}\nAmount: ₹${amount}\nUTR: ${utr || "Not provided; verify the screenshot"}`,
            }),
            signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(`Telegram API responded ${response.status}`);
        return { sent: true };
    } catch (error) {
        console.error("[support] Admin notification failed:", error.name);
        return { sent: false };
    }
}