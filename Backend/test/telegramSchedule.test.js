import test from "node:test";
import assert from "node:assert/strict";
import {
    buildDailyJobsMessages,
    buildSocialLinksMessage,
    getIndiaDayRange,
} from "../Controller/TelegramSchedule.cron.js";

test("daily job range is midnight-to-midnight in India time", () => {
    const { start, end } = getIndiaDayRange(new Date("2026-12-27T17:21:00.000Z"));
    assert.equal(start.toISOString(), "2026-12-26T18:30:00.000Z");
    assert.equal(end.toISOString(), "2026-12-27T18:30:00.000Z");
});

test("morning post includes all configured social links", () => {
    const message = buildSocialLinksMessage();
    assert.match(message, /<b>CONNECT WITH THE JOB INFO<\/b>/);
    assert.match(message, /<b>FOLLOW US EVERYWHERE<\/b>/);
    assert.match(message, /href="https:\/\/t\.me\/thejobinfo">@thejobinfo<\/a>/);
    assert.match(message, /href="https:\/\/www\.instagram\.com\/the\.jobinfo\/">@thejobinfo<\/a>/);
    assert.match(message, /href="https:\/\/www\.facebook\.com\/profile\.php\?id=61597071920908">THE JOB INFO<\/a>/);
    assert.match(message, /href="https:\/\/thejobinfo\.in\/">https:\/\/thejobinfo\.in<\/a>/);
    assert.match(message, /href="https:\/\/www\.youtube\.com\/@d-coder1898">@d-coder1898<\/a>/);
    assert.match(message, /Daily Fresher Job Updates/);
    assert.match(message, /THE JOB INFO/);
});

test("evening post makes apply links clickable and visibly labels sponsored links", () => {
    const messages = buildDailyJobsMessages([
        {
            company: "Example & Corp",
            title: "Software Engineer - Off-Campus Hiring 2026",
            slug: "software-engineer-example",
            applyLink: "https://jobs.example.com/apply/123",
            salary: "₹8–10 LPA",
            location: "Nashik, India",
        },
        {
            company: "No Link Inc",
            title: "Intern",
            applyLink: "javascript:alert(1)",
        },
    ], new Date("2026-12-27T12:00:00.000Z"), [
        "https://ads.example.com/one",
        "https://ads.example.com/two",
    ]);

    assert.equal(messages.length, 1);
    assert.match(messages[0], /Company: Example &amp; Corp/);
    assert.match(messages[0], /Role: Software Engineer\n/);
    assert.match(messages[0], /Salary: ₹8–10 LPA/);
    assert.match(messages[0], /Location: Nashik, India/);
    assert.match(messages[0], /href="https:\/\/thejobinfo\.in\/jobdetail\/software-engineer-example">VIEW JOB DETAILS<\/a>/);
    assert.doesNotMatch(messages[0], /jobs\.example\.com\/apply\/123|No Link Inc/);
    assert.equal((messages[0].match(/>EXPLORE NOW<\/a>/g) || []).length, 1);
    assert.ok(messages[0].trim().endsWith(">EXPLORE NOW</a>"));
    assert.match(messages[0], /href="https:\/\/ads\.example\.com\/(?:one|two)">EXPLORE NOW<\/a>/);
});

test("evening post alternates one explore link by India calendar day", () => {
    const links = ["https://ads.example.com/one", "https://ads.example.com/two"];
    const firstDay = new Date("2026-12-27T12:00:00.000Z");
    const nextDay = new Date("2026-12-28T12:00:00.000Z");
    const [firstMessage] = buildDailyJobsMessages([], firstDay, links);
    const [nextMessage] = buildDailyJobsMessages([], nextDay, links);
    const firstLink = firstMessage.match(/href="([^"]+)">EXPLORE NOW<\/a>$/)?.[1];
    const nextLink = nextMessage.match(/href="([^"]+)">EXPLORE NOW<\/a>$/)?.[1];

    assert.ok(links.includes(firstLink));
    assert.ok(links.includes(nextLink));
    assert.notEqual(firstLink, nextLink);
    assert.equal((firstMessage.match(/>EXPLORE NOW<\/a>/g) || []).length, 1);
    assert.equal((nextMessage.match(/>EXPLORE NOW<\/a>/g) || []).length, 1);
});

test("long daily roundup splits at entry boundaries within Telegram's message limit", () => {
    const jobs = Array.from({ length: 3 }, (_, index) => ({
        company: `Company ${index} ${"x".repeat(1800)}`,
        title: "Developer",
        slug: `developer-${index}`,
        applyLink: `https://jobs.example.com/apply/${index}`,
    }));
    const messages = buildDailyJobsMessages(jobs, new Date("2026-12-27T12:00:00.000Z"), [
        "https://ads.example.com/one",
        "https://ads.example.com/two",
    ]);

    assert.ok(messages.length > 1);
    assert.ok(messages.every((message) => message.length <= 4000));
    assert.equal(messages.join("\n").match(/>EXPLORE NOW<\/a>/g)?.length, 1);
    assert.ok(messages.at(-1).trim().endsWith(">EXPLORE NOW</a>"));
});

test("evening post includes sponsored links even when there are no eligible jobs", () => {
    const [message] = buildDailyJobsMessages([], new Date("2026-12-27T12:00:00.000Z"));
    assert.match(message, /No fresher, experienced, or internship jobs/);
    assert.equal((message.match(/>EXPLORE NOW<\/a>/g) || []).length, 1);
    assert.ok(message.trim().endsWith(">EXPLORE NOW</a>"));
});
