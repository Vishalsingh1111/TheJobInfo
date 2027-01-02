import test from "node:test";
import assert from "node:assert/strict";
import { APPLY_AD_COOLDOWN_MS, shouldOpenApplyAd } from "../src/utils/applyAdGate.js";

test("apply ad opens when there is no stored timestamp", () => {
    assert.equal(shouldOpenApplyAd(null, 10_000), true);
});

test("apply ad stays closed for five hours after its last open", () => {
    assert.equal(shouldOpenApplyAd("10000", 10_000 + APPLY_AD_COOLDOWN_MS - 1), false);
});

test("apply ad opens again at the five-hour boundary", () => {
    assert.equal(shouldOpenApplyAd("10000", 10_000 + APPLY_AD_COOLDOWN_MS), true);
});

test("invalid or future timestamps allow the next apply click to open the ad", () => {
    assert.equal(shouldOpenApplyAd("not-a-timestamp", 10_000), true);
    assert.equal(shouldOpenApplyAd("20000", 10_000), true);
});
