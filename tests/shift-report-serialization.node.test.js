import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-normalization.js";
import "../assets/js/shift-report-serialization.js";

const { reportAmountFields } = globalThis.ShiftNormalization;
const { serialize, selectCoverage } = globalThis.ShiftReportSerialization;
const allCapabilities = { tracksSales: true, receivesTips: true, tipsOut: true, receivesTipOut: true };
const noCapabilities = { tracksSales: false, receivesTips: false, tipsOut: false, receivesTipOut: false };

function input(overrides = {}) {
    return {
        id: "generic-1",
        label: " Dinner ",
        coverage: "whole",
        strictWhole: true,
        afterWhole: true,
        amounts: Object.fromEntries(reportAmountFields.map((field) => [field, ""])),
        noSales: false,
        noTips: false,
        ...overrides,
    };
}

test("builds a new report with coverage-specific flags and numeric zeroes", () => {
    const form = input();
    form.amounts.foodSales = "125.50";
    form.amounts.ccTips = "0";
    const report = serialize(form, { capabilities: allCapabilities });
    assert.equal(report.label, "Dinner");
    assert.equal(report.coverage, "whole");
    assert.equal(report.strictWhole, true);
    assert.equal(Object.hasOwn(report, "afterWhole"), false);
    assert.equal(report.foodSales, 125.5);
    assert.equal(report.ccTips, 0);
    assert.equal(report.cashTips, 0);
    assert.equal(Object.hasOwn(report, "noSales"), false);
    assert.equal(Object.hasOwn(report, "noTips"), false);

    const part = serialize(input({ coverage: "part" }), { capabilities: allCapabilities });
    assert.equal(part.afterWhole, true);
    assert.equal(Object.hasOwn(part, "strictWhole"), false);
    const reference = serialize(input({ coverage: "reference" }), { capabilities: allCapabilities });
    assert.equal(Object.hasOwn(reference, "strictWhole"), false);
    assert.equal(Object.hasOwn(reference, "afterWhole"), false);
});

test("distinguishes previously absent, empty, and zero-valued fields while editing", () => {
    const existing = { id: "generic-1", foodSales: 0, ccTips: "", noSales: false, noTips: false };
    const report = serialize(input(), { capabilities: allCapabilities, existing });
    assert.equal(report.foodSales, 0);
    assert.equal(report.ccTips, "");
    assert.equal(Object.hasOwn(report, "bawSales"), false);
    assert.equal(report.noSales, false);
    assert.equal(report.noTips, false);
    assert.deepEqual(existing, { id: "generic-1", foodSales: 0, ccTips: "", noSales: false, noTips: false });
});

test("preserves hidden historical amounts and flags without adding missing fields", () => {
    const existing = { id: "generic-1", foodSales: 40, ccTips: 0, tipsPaidOut: "", noSales: false, noTips: true };
    const report = serialize(input({ noSales: true, noTips: false }), { capabilities: noCapabilities, existing });
    assert.equal(report.foodSales, 40);
    assert.equal(report.ccTips, 0);
    assert.equal(report.tipsPaidOut, "");
    assert.equal(Object.hasOwn(report, "cashTips"), false);
    assert.equal(report.noSales, false);
    assert.equal(report.noTips, true);

    const newReport = serialize(input(), { capabilities: noCapabilities });
    assert.equal(Object.hasOwn(newReport, "foodSales"), false);
    assert.equal(Object.hasOwn(newReport, "ccTips"), false);
    assert.equal(newReport.noSales, true);
    assert.equal(newReport.noTips, true);
});

test("handles independent capabilities and report availability", () => {
    const capabilities = { ...noCapabilities, tipsOut: true };
    const form = input({ noSales: false, noTips: false });
    form.amounts.tipsPaidOut = "5.25";
    form.amounts.ccTips = "10";
    const report = serialize(form, { capabilities });
    assert.equal(report.noSales, true);
    assert.equal(Object.hasOwn(report, "noTips"), false);
    assert.equal(report.tipsPaidOut, 5.25);
    assert.equal(Object.hasOwn(report, "ccTips"), false);
    const unavailable = serialize(input({ noSales: true, noTips: true }), { capabilities: allCapabilities });
    assert.equal(unavailable.noSales, true);
    assert.equal(unavailable.noTips, true);
});

test("replacing a whole report retains other data and resets coverage flags", () => {
    const reports = [
        { coverage: "whole", strictWhole: true, afterWhole: false, foodSales: 100 },
        { coverage: "part", strictWhole: false, afterWhole: true, foodSales: 20 },
        { coverage: "part", strictWhole: true, afterWhole: true, foodSales: 200 },
    ];
    const original = structuredClone(reports);
    assert.deepEqual(selectCoverage(reports, 2, "whole"), [
        { coverage: "reference", strictWhole: false, afterWhole: false, foodSales: 100 },
        { coverage: "part", strictWhole: false, afterWhole: false, foodSales: 20 },
        { coverage: "whole", strictWhole: true, afterWhole: false, foodSales: 200 },
    ]);
    assert.deepEqual(reports, original);
});

test("part coverage checks other whole reports while reference preserves flags", () => {
    const reports = [
        { coverage: "whole", strictWhole: true, afterWhole: true },
        { coverage: "part", strictWhole: false, afterWhole: false },
    ];
    assert.equal(selectCoverage(reports, 1, "part")[1].afterWhole, true);
    assert.equal(selectCoverage(reports, 0, "part")[0].afterWhole, false);
    assert.deepEqual(selectCoverage(reports, 0, "reference"), [
        { coverage: "reference", strictWhole: true, afterWhole: true },
        reports[1],
    ]);
    assert.throws(() => selectCoverage(reports, -1, "part"), RangeError);
    assert.throws(() => selectCoverage(reports, 0, "unknown"), RangeError);
});
