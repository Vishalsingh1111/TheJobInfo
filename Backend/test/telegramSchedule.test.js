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
    assert.match(messages[0], /href="https:\/\/jobs\.example\.com\/apply\/123">APPLY NOW<\/a>/);
    assert.doesNotMatch(messages[0], /No Link Inc|jobdetail/);
    assert.equal((messages[0].match(/Sponsored: <a href="https:\/\/ads\.example\.com\/(?:one|two)">EXPLORE NOW<\/a>/g) || []).length, 2);
    assert.ok(messages[0].indexOf("Sponsored: <a") < messages[0].indexOf("Company: Example &amp; Corp"));
    assert.ok(messages[0].indexOf("Company: Example &amp; Corp") < messages[0].lastIndexOf("Sponsored: <a"));
});

test("long daily roundup splits at entry boundaries within Telegram's message limit", () => {
    const jobs = Array.from({ length: 3 }, (_, index) => ({
        company: `Company ${index} ${"x".repeat(1800)}`,
        title: "Developer",
        applyLink: `https://jobs.example.com/apply/${index}`,
    }));
    const messages = buildDailyJobsMessages(jobs, new Date("2026-12-27T12:00:00.000Z"), [
        "https://ads.example.com/one",
        "https://ads.example.com/two",
    ]);

    assert.ok(messages.length > 1);
    assert.ok(messages.every((message) => message.length <= 4000));
    assert.equal(messages.join("\n").match(/Sponsored: <a href="https:\/\/ads\.example\.com\/(?:one|two)">EXPLORE NOW<\/a>/g)?.length, 2);
});

test("evening post includes sponsored links even when there are no eligible jobs", () => {
    const [message] = buildDailyJobsMessages([], new Date("2026-12-27T12:00:00.000Z"));
    assert.match(message, /No fresher, experienced, or internship jobs/);
    assert.equal((message.match(/Sponsored: <a href=/g) || []).length, 2);
});
