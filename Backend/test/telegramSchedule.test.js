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
    assert.match(message, /href="https:\/\/t\.me\/dcoder75">Telegram<\/a>/);
    assert.match(message, /href="https:\/\/www\.instagram\.com\/the\.jobinfo\/">Instagram<\/a>/);
    assert.match(message, /href="https:\/\/www\.facebook\.com\/profile\.php\?id=61597071920908">Facebook<\/a>/);
    assert.match(message, /href="https:\/\/thejobinfo\.in\/">Website<\/a>/);
    assert.match(message, /href="https:\/\/www\.youtube\.com\/@d-coder1898">YouTube<\/a>/);
});

test("evening post makes apply links clickable and visibly labels sponsored links", () => {
    const messages = buildDailyJobsMessages([
        {
            company: "Example & Corp",
            title: "Software Engineer - Off-Campus Hiring 2026",
            applyLink: "https://jobs.example.com/apply/123",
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
    assert.match(messages[0], /href="https:\/\/jobs\.example\.com\/apply\/123">Apply Now<\/a>/);
    assert.doesNotMatch(messages[0], /No Link Inc|jobdetail/);
    assert.equal((messages[0].match(/Ad: <a href="https:\/\/ads\.example\.com\/(?:one|two)">View more<\/a>/g) || []).length, 2);
    assert.ok(messages[0].indexOf("Ad: <a") < messages[0].indexOf("Company: Example &amp; Corp"));
    assert.ok(messages[0].indexOf("Company: Example &amp; Corp") < messages[0].lastIndexOf("Ad: <a"));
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
    assert.equal(messages.join("\n").match(/Ad: <a href="https:\/\/ads\.example\.com\/(?:one|two)">View more<\/a>/g)?.length, 2);
});

test("evening post includes sponsored links even when there are no eligible jobs", () => {
    const [message] = buildDailyJobsMessages([], new Date("2026-12-27T12:00:00.000Z"));
    assert.match(message, /No fresher or internship jobs/);
    assert.equal((message.match(/Ad: <a href=/g) || []).length, 2);
});
