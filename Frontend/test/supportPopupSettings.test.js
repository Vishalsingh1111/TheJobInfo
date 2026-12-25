import test from "node:test";
import assert from "node:assert/strict";
import {
    canShowSupportPopupCloseButton,
    getSupportPopupCloseEnabled,
} from "../src/utils/supportPopupSettings.js";

test("popup close setting handles boolean and string values", () => {
    assert.equal(getSupportPopupCloseEnabled(true), true);
    assert.equal(getSupportPopupCloseEnabled(false), false);
    assert.equal(getSupportPopupCloseEnabled("true"), true);
    assert.equal(getSupportPopupCloseEnabled(" FALSE "), false);
});

test("popup close setting defaults to enabled when the API value is missing or invalid", () => {
    assert.equal(getSupportPopupCloseEnabled(undefined), true);
    assert.equal(getSupportPopupCloseEnabled("unknown"), true);
});

test("disabled popup close ignores historical verified payments but allows closing after claim submission", () => {
    const disabled = getSupportPopupCloseEnabled("false");
    assert.equal(canShowSupportPopupCloseButton(disabled, undefined), false);
    assert.equal(canShowSupportPopupCloseButton(disabled, "verified"), false);
    assert.equal(canShowSupportPopupCloseButton(disabled, "claimed"), true);
    assert.equal(canShowSupportPopupCloseButton(true, undefined), true);
});
