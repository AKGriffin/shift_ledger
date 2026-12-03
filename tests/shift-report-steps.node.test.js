import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-report-steps.js";

const { getSteps } = globalThis.ShiftReportSteps;
const all = { tracksSales: true, receivesTips: true, tipsOut: true, receivesTipOut: true };
const none = { tracksSales: false, receivesTips: false, tipsOut: false, receivesTipOut: false };
const fields = (options) => getSteps(options).map((step) => step.field);

test("orders every question when all capabilities and reports are available", () => {
    assert.deepEqual(fields({ capabilities: all, noSales: false, noTips: false }), [
        "label", "coverage", "no-sales", "baw-sales", "food-sales", "liquor-sales", "na-sales",
        "additional-sales", "no-tips", "cc-tips", "cash-tips", "auto-gratuity",
        "tips-paid-out", "tip-out-received",
    ]);
});

test("omits unavailable categories and skips amounts for missing reports independently", () => {
    assert.deepEqual(fields({ capabilities: none, noSales: false, noTips: false }), ["label", "coverage"]);
    assert.deepEqual(fields({ capabilities: all, noSales: true, noTips: false }), [
        "label", "coverage", "no-sales", "no-tips", "cc-tips", "cash-tips", "auto-gratuity",
        "tips-paid-out", "tip-out-received",
    ]);
    assert.deepEqual(fields({ capabilities: all, noSales: false, noTips: true }), [
        "label", "coverage", "no-sales", "baw-sales", "food-sales", "liquor-sales", "na-sales",
        "additional-sales", "no-tips",
    ]);
});

test("includes only the enabled tip capabilities and leaves input unchanged", () => {
    const options = { capabilities: { ...none, tipsOut: true, receivesTipOut: true }, noSales: false, noTips: false };
    const original = structuredClone(options);
    assert.deepEqual(getSteps(options), [
        { field: "label", kind: "label" },
        { field: "coverage", kind: "coverage" },
        { field: "no-tips", kind: "tips-availability" },
        { field: "tips-paid-out", kind: "tips-amount" },
        { field: "tip-out-received", kind: "tips-amount" },
    ]);
    assert.deepEqual(options, original);
});
