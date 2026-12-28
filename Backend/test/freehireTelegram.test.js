import test from "node:test";
import assert from "node:assert/strict";
import { postImportedJobsToTelegram } from "../Controller/Freehiresync.service.js";

test("Freehire import sends newly published jobs to Telegram", async () => {
    const previousFetch = globalThis.fetch;
    const previousToken = process.env.TELEGRAM_BOT_TOKEN;
    const previousChannelId = process.env.TELEGRAM_CHANNEL_ID;
    const requests = [];
    process.env.TELEGRAM_BOT_TOKEN = "test-token";
    process.env.TELEGRAM_CHANNEL_ID = "@test-channel";
    globalThis.fetch = async (url, options) => {
        requests.push({ url, options });
        return { ok: true, json: async () => ({ ok: true }) };
    };

    try {
        const result = await postImportedJobsToTelegram([
            {
                title: "Senior Systems Engineer",
                company: "Example Corp",
                slug: "senior-systems-engineer-example",
                applyLink: "https://jobs.example.com/senior-systems-engineer",
            },
        ]);

        assert.deepEqual(result, { sent: 1, failed: 0, skipped: 0 });
        assert.equal(requests.length, 1);
        assert.equal(requests[0].url, "https://api.telegram.org/bottest-token/sendMessage");
        const payload = JSON.parse(requests[0].options.body);
        assert.equal(payload.chat_id, "@test-channel");
        assert.match(payload.text, /Company: Example Corp/);
        assert.match(payload.text, /Apply Link: https:\/\/thejobinfo\.in\/jobdetail\/senior-systems-engineer-example/);
        assert.doesNotMatch(payload.text, /https:\/\/jobs\.example\.com\/senior-systems-engineer/);
        assert.doesNotMatch(payload.text, /View Job Details:/);
        assert.doesNotMatch(payload.text, /Apply directly:/);
        assert.equal("link_preview_options" in payload, false);
    } finally {
        globalThis.fetch = previousFetch;
        if (previousToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
        else process.env.TELEGRAM_BOT_TOKEN = previousToken;
        if (previousChannelId === undefined) delete process.env.TELEGRAM_CHANNEL_ID;
        else process.env.TELEGRAM_CHANNEL_ID = previousChannelId;
    }
});
