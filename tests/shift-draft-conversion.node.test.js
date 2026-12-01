import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-normalization.js";
import "../assets/js/shift-draft-conversion.js";

const { prepare, legacySingleReport } = globalThis.ShiftDraftConversion;
const periods = [["lunch", "Lunch"], ["dinner", "Dinner"], ["whole", "Whole"]];

test("converts legacy double reports without altering the source draft", () => {
    const draft = { values: {
        "id:shift-meal-period": "Double",
        "id:shift-use-flexible-reports": false,
        "report:generic-old:label": "Stale",
        "report:lunch:enabled": true,
        "report:lunch:foodSales": "0",
        "report:dinner:enabled": true,
        "report:dinner:ccTips": "15.50",
        "report:whole:enabled": true,
        "report:whole:foodSales": "200",
    } };
    const original = structuredClone(draft);
    const result = prepare(draft, periods);
    assert.deepEqual(result.reportIds, ["generic-1", "generic-2", "generic-3"]);
    assert.equal(result.values["report:generic-1:foodSales"], "0");
    assert.equal(result.values["report:generic-2:ccTips"], "15.50");
    assert.equal(result.values["report:generic-3:coverage"], "reference");
    assert.equal(result.values["report:generic-3:foodSales"], "200");
    assert.equal(Object.hasOwn(result.values, "report:generic-3:strictWhole"), false);
    assert.equal(Object.hasOwn(result.values, "report:generic-old:label"), false);
    assert.equal(result.restoringLegacySingle, false);
    assert.deepEqual(draft, original);
});

test("infers legacy reports and keeps a whole report strict when a period is missing", () => {
    const result = prepare({ values: {
        "report:lunch:enabled": true,
        "report:whole:enabled": true,
        "report:whole:ccTips": "",
    } }, periods);
    assert.deepEqual(result.reportIds, ["generic-1", "generic-3"]);
    assert.equal(result.values["report:generic-3:label"], "Whole shift");
    assert.equal(result.values["report:generic-3:coverage"], "whole");
    assert.equal(result.values["report:generic-3:strictWhole"], true);
    assert.equal(result.values["report:generic-3:ccTips"], "");
});

test("prepares legacy single reports with exact amounts, labels, and missing-report flags", () => {
    const values = {
        "id:shift-meal-period": "Other",
        "id:shift-other-label": " Late ",
        "id:shift-food-sales": "0",
        "id:shift-cc-tips": "",
        "id:shift-cash-tips": false,
        "id:shift-has-sales-report-no": true,
        "id:shift-no-tips-report": true,
    };
    const result = prepare({ values }, periods);
    assert.deepEqual(result.reportIds, ["generic-1"]);
    assert.deepEqual(result.workedPeriodIds, ["worked-period-1"]);
    assert.equal(result.restoringLegacySingle, true);
    assert.deepEqual(legacySingleReport(result.values, result.legacyMealPeriod, " Late "), {
        label: "Late", coverage: "whole", strictWhole: true, foodSales: "0", ccTips: "", noSales: true, noTips: true,
    });
    assert.equal(legacySingleReport(values, "Other", "").label, " Late ");
});

test("keeps current report and worked-period identifiers instead of creating a legacy report", () => {
    const values = {
        "id:shift-use-flexible-reports": true,
        "id:shift-food-sales": "10",
        "report:lunch:enabled": true,
        "report:generic-7:label": "Brunch",
        "report:generic-7:foodSales": "0",
        "id:worked-period-2": "Overnight",
    };
    const result = prepare({ values, workedPeriodIds: ["worked-period-2"] }, periods);
    assert.deepEqual(result.values, values);
    assert.deepEqual(result.reportIds, ["generic-7"]);
    assert.deepEqual(result.workedPeriodIds, ["worked-period-2"]);
    assert.equal(result.restoringLegacySingle, false);
    assert.deepEqual(prepare({ values: { "id:shift-meal-period": "Double", "id:shift-food-sales": "10" } }, periods).reportIds, []);
});
