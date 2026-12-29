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

test("morning post shows raw social links without a Telegram link", () => {
    const message = buildSocialLinksMessage();
    assert.match(message, /<b>CONNECT WITH THE JOB INFO<\/b>/);
    assert.match(message, /<b>FOLLOW US EVERYWHERE<\/b>/);
    assert.match(message, /Instagram:<\/b> https:\/\/www\.instagram\.com\/the\.jobinfo\//);
    assert.match(message, /Facebook:<\/b> https:\/\/www\.facebook\.com\/profile\.php\?id=61597071920908/);
    assert.match(message, /Website:<\/b> https:\/\/thejobinfo\.in\//);
    assert.match(message, /YouTube:<\/b> https:\/\/www\.youtube\.com\/@d-coder1898/);
    assert.doesNotMatch(message, /t\.me|Telegram:/);
    assert.match(message, /Daily Fresher Job Updates/);
    assert.match(message, /THE JOB INFO/);
});

test("evening post shows TheJobInfo detail and apply links and labels sponsored links", () => {
    const messages = buildDailyJobsMessages([
        {
            company: "Example & Corp",
            title: "Software Engineer - Off-Campus Hiring 2026",
            slug: "software-engineer-example",
            applyLink: "https://jobs.example.com/apply/123",
            salary: "₹8–10 LPA",
            location: "Nashik, India",
            level: "dual",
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
    assert.match(messages[0], /Type: Fresher \/ Experienced/);
    assert.match(messages[0], /Salary: ₹8–10 LPA/);
    assert.match(messages[0], /Location: Nashik, India/);
    assert.match(messages[0], /Apply Link: https:\/\/thejobinfo\.in\/jobdetail\/software-engineer-example/);
    assert.doesNotMatch(messages[0], /https:\/\/jobs\.example\.com\/apply\/123/);
    assert.doesNotMatch(messages[0], /View Job Details:/);
    assert.doesNotMatch(messages[0], /No Link Inc/);
    assert.match(messages[0], /EXPLORE NOW: https:\/\/ads\.example\.com\/(?:one|two)/);
    assert.doesNotMatch(messages[0], /<a href=/);
});

test("evening post alternates one explore link by India calendar day", () => {
    const links = ["https://ads.example.com/one", "https://ads.example.com/two"];
    const firstDay = new Date("2026-12-27T12:00:00.000Z");
    const nextDay = new Date("2026-12-28T12:00:00.000Z");
    const [firstMessage] = buildDailyJobsMessages([], firstDay, links);
    const [nextMessage] = buildDailyJobsMessages([], nextDay, links);
    const firstLink = firstMessage.match(/EXPLORE NOW: (https:\/\/\S+)$/)?.[1];
    const nextLink = nextMessage.match(/EXPLORE NOW: (https:\/\/\S+)$/)?.[1];

    assert.ok(links.includes(firstLink));
    assert.ok(links.includes(nextLink));
    assert.notEqual(firstLink, nextLink);
    assert.equal((firstMessage.match(/EXPLORE NOW:/g) || []).length, 1);
    assert.equal((nextMessage.match(/EXPLORE NOW:/g) || []).length, 1);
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
    assert.equal(messages.join("\n").match(/EXPLORE NOW:/g)?.length, 1);
    assert.match(messages.at(-1), /EXPLORE NOW: https:\/\/ads\.example\.com\/(?:one|two)$/);
});

test("evening post includes sponsored links even when there are no eligible jobs", () => {
    const [message] = buildDailyJobsMessages([], new Date("2026-12-27T12:00:00.000Z"));
    assert.match(message, /No jobs or internships/);
    assert.equal((message.match(/EXPLORE NOW:/g) || []).length, 1);
    assert.match(message.trim(), /EXPLORE NOW: https:\/\//);
});

test("daily post includes fresher, internship, and dual jobs, but excludes experienced-only jobs", () => {
    const jobs = Array.from({ length: 12 }, (_, index) => ({
        company: `Company ${index}`,
        title: "Software role",
        slug: `job-${index}`,
        applyLink: `https://jobs.example.com/apply/${index}`,
        level: ["fresher", "experienced", "internship", "dual"][index % 4],
    }));

    const messages = buildDailyJobsMessages(jobs, new Date("2026-12-27T12:00:00.000Z"), [
        "https://ads.example.com/one",
        "https://ads.example.com/two",
    ]);
    const post = messages.join("\n");

    assert.equal((post.match(/🏢 Company:/g) || []).length, 9);
    assert.match(post, /Type: Fresher/);
    assert.match(post, /Type: Internship/);
    assert.match(post, /Type: Fresher \/ Experienced/);
    assert.doesNotMatch(post, /Company (?:1|5|9)\n/);
});
