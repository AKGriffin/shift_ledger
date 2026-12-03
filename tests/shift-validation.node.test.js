import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-validation.js";

const { getIncompleteFields, hasWorkedPeriodOrLegacyDouble, validatePartialShiftData, validateShift } = globalThis.ShiftValidation;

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

test("requires a date first and applies partial validation only to incomplete shifts", () => {
    const context = { workplaceMode: false, allowPartial: true, guided: true };
    assert.deepEqual(validateShift({ breakStart: "12:00" }, context), [
        { field: "date", message: "Date is required." },
    ]);
    assert.deepEqual(validateShift({ date: "2026-03-01", breakStart: "12:00" }, context), [
        { field: "breakEnd", message: "Break end is required when a break starts." },
    ]);
    assert.deepEqual(validateShift({
        date: "2026-03-01", job: "Server", mealPeriod: "Lunch", clockIn: "09:00", clockOut: "17:00",
    }, context), [{ field: "hadBreak", message: "Choose whether you had a break." }]);
});

test("validates workplace, role and legacy job using the UI's editing context", () => {
    const shift = { date: "2026-03-01", job: "Server", mealPeriod: "Lunch", clockIn: "09:00", clockOut: "17:00" };
    const context = { workplaceMode: true };
    assert.deepEqual(validateShift(shift, context), [{ field: "workplace", message: "Choose a workplace." }]);
    assert.deepEqual(validateShift(shift, { ...context, workplace: { id: "a", archived: true } }), [
        { field: "workplace", message: "Choose a workplace." },
    ]);
    const workplaceContext = { ...context, workplace: { id: "a" }, hasActiveRoles: true };
    assert.deepEqual(validateShift(shift, { ...workplaceContext, roleWorkplaceId: "b" }), [
        { field: "role", message: "Choose a role for this workplace." },
    ]);
    assert.deepEqual(validateShift(shift, { ...workplaceContext, roleWorkplaceId: "a" }), []);
    assert.deepEqual(validateShift(shift, { ...context, workplace: { id: "a" }, hasActiveRoles: false }), []);
    assert.deepEqual(validateShift(shift, { ...context, legacyEdit: true }), []);
    assert.deepEqual(validateShift({ ...shift, job: "" }, { ...context, legacyEdit: true }), [
        { field: "job", message: "Job is required." },
    ]);
});

test("preserves full-validation issue ordering and guided question requirements", () => {
    const shift = { date: "2026-03-01", job: "Server", clockIn: "09:00", clockOut: "09:00", breakStart: "10:00" };
    assert.deepEqual(validateShift(shift, {
        workplaceMode: false, guided: true, breakAnswer: "yes", requireSalesAnswer: true,
    }), [
        { field: "workedPeriods", message: "Add at least one worked period." },
        { field: "clockOut", message: "Clock out must differ from clock in; an earlier time means the next day." },
        { field: "breakEnd", message: "Break end is required when a break starts." },
        { field: "salesReport", message: "Choose whether you have a sales report." },
        { field: "breakEnd", message: "Break end is required when you had a break." },
    ]);
    const complete = { date: "2026-03-01", job: "Server", mealPeriod: "Lunch", clockIn: "22:00", clockOut: "06:00", breakStart: "23:30", breakEnd: "00:00" };
    assert.deepEqual(validateShift(complete, { workplaceMode: false, guided: true, breakAnswer: "yes", requireTipsAnswer: true }), [
        { field: "tipsReport", message: "Choose whether you have a tips report." },
    ]);
    assert.deepEqual(validateShift(complete, { workplaceMode: false, breakAnswer: "yes" }), []);
    assert.deepEqual(validateShift({ ...complete, breakStart: "", breakEnd: "" }, { workplaceMode: false, breakAnswer: "yes" }).map((issue) => issue.field), [
        "breakStart", "breakEnd",
    ]);
});
