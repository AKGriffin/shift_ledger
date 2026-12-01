import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-validation.js";

const { getIncompleteFields, hasWorkedPeriodOrLegacyDouble, validatePartialShiftData } = globalThis.ShiftValidation;

test("reports missing workplace or legacy job fields according to the active mode", () => {
    const shift = { mealPeriod: "Lunch", clockIn: "09:00", clockOut: "17:00" };
    assert.deepEqual(getIncompleteFields(shift, true), ["Workplace", "Role"]);
    assert.deepEqual(getIncompleteFields(shift, false), ["Job"]);
    assert.deepEqual(getIncompleteFields({ ...shift, job: "Server" }, true), []);
    assert.deepEqual(getIncompleteFields({ ...shift, job: "Server", workplaceId: "work-1" }, true), ["Role"]);
    assert.deepEqual(getIncompleteFields({ ...shift, roleId: "role-1" }, true), ["Workplace"]);
});

test("preserves worked-period, legacy double, clock, and paired-break completeness rules", () => {
    assert.equal(hasWorkedPeriodOrLegacyDouble({ mealPeriod: "Double", workedPeriods: [] }), true);
    assert.equal(hasWorkedPeriodOrLegacyDouble({ mealPeriod: "Double" }), true);
    assert.equal(hasWorkedPeriodOrLegacyDouble({ mealPeriod: "Double", workedPeriods: [" "] }), false);
    assert.equal(hasWorkedPeriodOrLegacyDouble({ mealPeriod: "Lunch", workedPeriods: [] }), false);
    assert.equal(hasWorkedPeriodOrLegacyDouble({ workedPeriods: [" ", "Dinner"] }), true);
    assert.deepEqual(getIncompleteFields({ job: "Server", breakStart: "12:00" }, false), [
        "Worked period", "Clock in", "Clock out", "Break end",
    ]);
    assert.deepEqual(getIncompleteFields({ job: "Server", mealPeriod: "Lunch", breakEnd: "12:30" }, false), [
        "Clock in", "Clock out", "Break start",
    ]);
});

test("validates partial shift time pairs without requiring absent clock times", () => {
    assert.deepEqual(validatePartialShiftData({ breakStart: "12:00", breakEnd: "12:00" }), []);
    assert.deepEqual(validatePartialShiftData({ breakStart: "12:00" }).map((issue) => issue.field), ["breakEnd"]);
    assert.deepEqual(validatePartialShiftData({
        clockIn: "09:00", clockOut: "17:00", breakStart: "12:00", breakEnd: "12:00",
    }).map((issue) => issue.field), ["breakEnd"]);
    assert.deepEqual(validatePartialShiftData({
        clockIn: "22:00", clockOut: "06:00", breakStart: "23:30", breakEnd: "00:00",
    }), []);
});
