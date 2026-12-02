import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-worked-periods.js";

const { getValues, getSuggestions } = globalThis.ShiftWorkedPeriods;

test("uses trimmed explicit worked periods before legacy meal-period values", () => {
    const values = [" Lunch ", "", " Brunch ", "   ", "Lunch"];
    assert.deepEqual(getValues(values, "Double", "unused"), ["Lunch", "Brunch", "Lunch"]);
    assert.deepEqual(values, [" Lunch ", "", " Brunch ", "   ", "Lunch"]);
});

test("preserves legacy fallback and empty Double semantics", () => {
    assert.deepEqual(getValues([" "], "Lunch", ""), ["Lunch"]);
    assert.deepEqual(getValues([], "Dinner", ""), ["Dinner"]);
    assert.deepEqual(getValues([], "Other", " Night "), ["Night"]);
    assert.deepEqual(getValues([], "Other", " "), []);
    assert.deepEqual(getValues([], "Double", "Night"), []);
    assert.deepEqual(getValues([], "", ""), []);
});

test("prioritizes saved and workplace suggestions and deduplicates without changing their spelling", () => {
    const shifts = [{ shiftLabel: " BRUNCH " }, { shiftLabel: "Brunch" }, { shiftLabel: "" }, {}];
    const workplace = { labelSuggestions: ["brunch", "Private", "private", "Lunch"] };
    const originalShifts = structuredClone(shifts);
    const originalWorkplace = structuredClone(workplace);
    assert.deepEqual(getSuggestions(shifts, workplace), [
        " BRUNCH ", "Private", "Lunch", "Dinner", "Overnight", "Late night", "Catering", "Event",
    ]);
    assert.deepEqual(shifts, originalShifts);
    assert.deepEqual(workplace, originalWorkplace);
    assert.deepEqual(getSuggestions([], null), [
        "Lunch", "Dinner", "Brunch", "Overnight", "Late night", "Catering", "Event",
    ]);
});
