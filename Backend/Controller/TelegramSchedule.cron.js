import cron from "node-cron";
import Job from "../Modal/Job.modal.js";
import { getCleanRole } from "./Telegram.service.js";

const TIMEZONE = "Asia/Kolkata";
const INDIA_OFFSET_MINUTES = 330;
const TELEGRAM_MESSAGE_LIMIT = 4000;
const socialLinks = [
    ["Instagram", "@thejobinfo", "TELEGRAM_SOCIAL_INSTAGRAM_URL", "https://www.instagram.com/the.jobinfo/"],
    ["Telegram", "@thejobinfo", "TELEGRAM_SOCIAL_TELEGRAM_URL", "https://t.me/thejobinfo"],
    ["Website", "https://thejobinfo.in", "TELEGRAM_SOCIAL_WEBSITE_URL", "https://thejobinfo.in/"],
    ["Facebook", "THE JOB INFO", "TELEGRAM_SOCIAL_FACEBOOK_URL", "https://www.facebook.com/profile.php?id=61597071920908"],
    ["YouTube", "@d-coder1898", "TELEGRAM_SOCIAL_YOUTUBE_URL", "https://www.youtube.com/@d-coder1898"],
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
    const getLink = ([label, display, envName, fallback]) => {
        const url = validateHttpUrl(process.env[envName] || fallback, envName);
        return [label, display, url];
    };
    const [instagram, telegram, website, facebook, youtube] = socialLinks.map(getLink);

    return [
        "🚀 <b>CONNECT WITH THE JOB INFO</b>",
        "",
        "Never miss an opportunity! Stay connected with us across all social media platforms for the latest job openings, internships, walk-in drives and career updates.",
        "",
        "📢 <b>FOLLOW US EVERYWHERE</b>",
        "",
        `📸 <b>Instagram:</b> <a href="${escapeHtml(instagram[2])}">${escapeHtml(instagram[1])}</a>`,
        `💬 <b>Telegram:</b> <a href="${escapeHtml(telegram[2])}">${escapeHtml(telegram[1])}</a>`,
        `🌐 <b>Website:</b> <a href="${escapeHtml(website[2])}">${escapeHtml(website[1])}</a>`,
        `📘 <b>Facebook:</b> <a href="${escapeHtml(facebook[2])}">${escapeHtml(facebook[1])}</a>`,
        `▶️ <b>YouTube:</b> <a href="${escapeHtml(youtube[2])}">${escapeHtml(youtube[1])}</a>`,
        "",
        "━━━━━━━━━━━━━━━━━━",
        "",
        "🎯 <b>WHAT YOU GET</b>",
        "✅ Daily Fresher Job Updates",
        "✅ Internship Opportunities",
        "✅ IT &amp; Non-IT Job Openings",
        "✅ Off-Campus Drives",
        "✅ Career &amp; Skill Updates",
        "",
        "━━━━━━━━━━━━━━━━━━",
        "",
        "❤️ Support us by following, sharing and inviting your friends.",
        "",
        "📤 <b>One share can help someone find their next opportunity!</b>",
        "",
        "<b>THE JOB INFO</b>",
        "<i>Your Daily Dose of Career Opportunities.</i>",
    ].join("\n");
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
    const siteUrl = validateHttpUrl(process.env.SITE_URL || "https://thejobinfo.in", "Site URL").replace(/\/+$/, "");
    const eligibleJobs = jobs.flatMap((job) => {
        const company = cleanLine(job.company);
        const role = cleanLine(getCleanRole(job.title));
        const salary = cleanLine(job.salary) || "Not disclosed";
        const location = cleanLine(job.location) || cleanLine(job.city) || "India";
        const identifier = cleanLine(job.slug || job._id);
        try {
            validateHttpUrl(job.applyLink, "Job application link");
        } catch (error) {
            console.error(`[telegram] skipping "${company || role || "job"}": ${error.message}`);
            return [];
        }
        if (!company || !role || !identifier) return [];
        const jobUrl = new URL(`/jobdetail/${encodeURIComponent(identifier)}`, `${siteUrl}/`).href;
        return [
            `🏢 Company: ${escapeHtml(company)}\n` +
            `💼 Role: ${escapeHtml(role)}\n` +
            `💰 Salary: ${escapeHtml(salary)}\n` +
            `📍 Location: ${escapeHtml(location)}\n\n` +
            `🔗 <a href="${escapeHtml(jobUrl)}">VIEW JOB DETAILS</a>`,
        ];
    });
    const heading = "🚀 FRESHER & EXPERIENCED JOB UPDATE OF TODAY";
    if (adLinks.length !== 2) {
        throw new Error("Exactly two sponsored links are required for the daily jobs post");
    }
    const { start } = getIndiaDayRange(now);
    const adIndex = Math.floor(start.getTime() / (24 * 60 * 60_000)) % adLinks.length;
    const adLink = validateHttpUrl(adLinks[adIndex], `Sponsored link ${adIndex + 1}`);
    const blocks = eligibleJobs.length
        ? [...eligibleJobs]
        : ["No fresher, experienced, or internship jobs with a valid application link were found today."];
    blocks.unshift("💡 Looking for something interesting?");
    blocks.push(
        "📢 Don't miss more opportunities!\n\n" +
        "Follow for daily job openings, internships and career updates.\n\n" +
        "📤 Share this post with friends who are looking for jobs!"
    );
    blocks.push(`<a href="${escapeHtml(adLink)}">EXPLORE NOW</a>`);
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
        body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: "HTML",
            link_preview_options: { is_disabled: true },
        }),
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
        level: { $in: ["fresher", "experienced", "internship", "dual"] },
        postedAt: { $gte: start, $lt: end },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
        .select("company title slug applyLink salary location city postedAt")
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
