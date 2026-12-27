import cron from "node-cron";
import Job from "../Modal/Job.modal.js";
import { getCleanRole } from "./Telegram.service.js";

const TIMEZONE = "Asia/Kolkata";
const INDIA_OFFSET_MINUTES = 330;
const TELEGRAM_MESSAGE_LIMIT = 4000;
const socialLinks = [
    ["Telegram", "TELEGRAM_SOCIAL_TELEGRAM_URL", "https://t.me/dcoder75"],
    ["Instagram", "TELEGRAM_SOCIAL_INSTAGRAM_URL", "https://www.instagram.com/the.jobinfo/"],
    ["Facebook", "TELEGRAM_SOCIAL_FACEBOOK_URL", "https://www.facebook.com/profile.php?id=61597071920908"],
    ["Website", "TELEGRAM_SOCIAL_WEBSITE_URL", "https://thejobinfo.in/"],
    ["YouTube", "TELEGRAM_SOCIAL_YOUTUBE_URL", "https://www.youtube.com/@d-coder1898"],
];
const defaultSponsoredLinks = [
    "https://uplcm.com/4/12575239",
    "https://asiafilm.org/4/46da3d792b2bd80455779ff45308f89f",
];

export function getIndiaDayRange(now = new Date()) {
    const indiaNow = new Date(now.getTime() + INDIA_OFFSET_MINUTES * 60_000);
    const indiaMidnightUtc = Date.UTC(
        indiaNow.getUTCFullYear(),
        indiaNow.getUTCMonth(),
        indiaNow.getUTCDate()
    );
    const start = indiaMidnightUtc - INDIA_OFFSET_MINUTES * 60_000;
    return { start: new Date(start), end: new Date(start + 24 * 60 * 60_000) };
}

function validateHttpUrl(value, label) {
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error(`${label} must be a valid HTTP or HTTPS URL`);
    }
    if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error(`${label} must be a valid HTTP or HTTPS URL`);
    }
    return url.href;
}

function cleanLine(value) {
    return String(value || "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function buildSocialLinksMessage() {
    const lines = socialLinks.map(([label, envName, fallback]) => {
        const url = validateHttpUrl(process.env[envName] || fallback, envName);
        return `• <a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`;
    });
    return `Follow TheJobInfo:\n${lines.join("\n")}`;
}

function getSponsoredLinks() {
    return [
        process.env.TELEGRAM_SPONSORED_LINK_1 || defaultSponsoredLinks[0],
        process.env.TELEGRAM_SPONSORED_LINK_2 || defaultSponsoredLinks[1],
    ].map((url, index) => validateHttpUrl(url, `Sponsored link ${index + 1}`));
}

function chunkMessage(heading, blocks) {
    const messages = [];
    let current = heading;
    for (const block of blocks) {
        const candidate = `${current}\n\n${block}`;
        if (candidate.length <= TELEGRAM_MESSAGE_LIMIT) {
            current = candidate;
            continue;
        }
        if (current === heading) {
            throw new Error("A single job entry exceeds Telegram's message limit");
        }
        messages.push(current);
        current = `${heading}\n\n${block}`;
        if (current.length > TELEGRAM_MESSAGE_LIMIT) {
            throw new Error("A single job entry exceeds Telegram's message limit");
        }
    }
    messages.push(current);
    return messages;
}

export function buildDailyJobsMessages(jobs, now = new Date(), adLinks = getSponsoredLinks()) {
    const eligibleJobs = jobs.flatMap((job) => {
        const company = cleanLine(job.company);
        const role = cleanLine(getCleanRole(job.title));
        let applyLink;
        try {
            applyLink = validateHttpUrl(job.applyLink, "Job application link");
        } catch (error) {
            console.error(`[telegram] skipping "${company || role || "job"}": ${error.message}`);
            return [];
        }
        if (!company || !role) return [];
        return [
            `Company: ${escapeHtml(company)}\nRole: ${escapeHtml(role)}\n` +
            `<a href="${escapeHtml(applyLink)}">Apply Now</a>`,
        ];
    });
    const dateLabel = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIMEZONE,
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(now);
    const heading = `Fresher and internship jobs posted today (${dateLabel})`;
    if (adLinks.length !== 2) {
        throw new Error("Exactly two sponsored links are required for the daily jobs post");
    }
    const blocks = eligibleJobs.length
        ? [...eligibleJobs]
        : ["No fresher or internship jobs with a valid application link were found today."];
    for (let index = 0; index < adLinks.length; index += 1) {
        const link = validateHttpUrl(adLinks[index], `Sponsored link ${index + 1}`);
        const position = Math.floor(((index + 1) * (eligibleJobs.length + 1)) / (adLinks.length + 1));
        blocks.splice(position + index, 0, `<a href="${escapeHtml(link)}">View more</a>`);
    }
    return chunkMessage(heading, blocks);
}

async function sendTelegramMessage(text) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHANNEL_ID;
    if (!token || !chatId) {
        throw new Error("Telegram bot token and channel ID must be configured");
    }

    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
        signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json();
    if (!response.ok || result?.ok !== true) {
        throw new Error(`Telegram API sendMessage failed: ${result?.description || response.status}`);
    }
}

async function postDailySocialLinks() {
    await sendTelegramMessage(buildSocialLinksMessage());
    console.log("[telegram] daily social-links post sent");
}

async function postDailyJobs(now = new Date()) {
    const { start, end } = getIndiaDayRange(now);
    const jobs = await Job.find({
        level: { $in: ["fresher", "internship"] },
        postedAt: { $gte: start, $lt: end },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
        .select("company title applyLink postedAt")
        .sort({ postedAt: 1 })
        .lean();
    const messages = buildDailyJobsMessages(jobs, now);
    for (const message of messages) {
        await sendTelegramMessage(message);
    }
    console.log(`[telegram] daily jobs post sent in ${messages.length} message(s)`);
}

function schedulePost(schedule, label, post) {
    cron.schedule(schedule, () => {
        post().catch((error) => console.error(`[telegram] ${label} failed:`, error.message));
    }, { timezone: TIMEZONE });
}

export function startTelegramScheduleCron() {
    schedulePost("30 6 * * *", "morning social-links post", postDailySocialLinks);
    schedulePost("30 18 * * *", "evening jobs post", postDailyJobs);
    console.log("[telegram] daily posts scheduled for 06:30 and 18:30 Asia/Kolkata");
}
