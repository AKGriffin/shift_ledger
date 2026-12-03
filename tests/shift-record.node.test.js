import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-normalization.js";
import "../assets/js/shift-validation.js";
import "../assets/js/shift-record.js";

const { create } = globalThis.ShiftRecord;
const capabilities = { tracksSales: true, receivesTips: true, tipsOut: true, receivesTipOut: true };
const context = { editing: null, workplaceMode: false, capabilities };

function input(overrides = {}) {
    return {
        id: 1,
        date: " 2026-10-20 ",
        mealPeriod: "Dinner",
        workedPeriods: ["Dinner"],
        job: "Server",
        clockIn: "16:00",
        clockOut: "22:00",
        breakStart: "",
        breakEnd: "",
        notes: ["Closing"],
        reports: [{ id: "generic-1", label: "Dinner", coverage: "whole", foodSales: 100, ccTips: 25 }],
        ...overrides,
    };
}

test("builds a complete shift from form data and report totals", () => {
    const form = input();
    const shift = create(form, context);
    assert.equal(shift.date, "2026-10-20");
    assert.equal(shift.mealPeriod, "Dinner");
    assert.deepEqual(shift.workedPeriods, ["Dinner"]);
    assert.equal(shift.foodSales, 100);
    assert.equal(shift.ccTips, 25);
    assert.equal(shift.isIncomplete, false);
    assert.equal(Object.hasOwn(shift, "noReport"), false);
    assert.equal(form.date, " 2026-10-20 ");
});

test("preserves worked-period compatibility and legacy double designations", () => {
    const custom = create(input({ workedPeriods: ["Brunch"] }), context);
    assert.equal(custom.mealPeriod, "Other");
    assert.equal(custom.shiftLabel, "Brunch");
    const multiple = create(input({ workedPeriods: ["Lunch", "Dinner"] }), {
        ...context, editing: { shiftLabel: "Old label", mealPeriod: "Other", workedPeriods: ["Old label"] },
    });
    assert.equal(multiple.mealPeriod, "Double");
    assert.equal(Object.hasOwn(multiple, "shiftLabel"), false);
    const emptyDouble = create(input({ mealPeriod: "Double", workedPeriods: [] }), context);
    assert.equal(emptyDouble.mealPeriod, "Double");
    assert.equal(emptyDouble.isIncomplete, false);
    const editing = { mealPeriod: "Double", shiftLabel: "Historical", extra: { preserved: true } };
    const legacy = create(input({ workedPeriods: ["Dinner"] }), { ...context, editing });
    assert.equal(legacy.mealPeriod, "Double");
    assert.equal(legacy.legacyDoubleDesignation, true);
    assert.equal(legacy.shiftLabel, "Historical");
    assert.deepEqual(legacy.extra, { preserved: true });
    assert.deepEqual(editing, { mealPeriod: "Double", shiftLabel: "Historical", extra: { preserved: true } });
});

test("preserves historical role names and links a newly selected role", () => {
    const editing = { roleId: "r-1", workplaceId: "wp-1", job: "Old role name" };
    const workplace = { id: "wp-1" };
    const roleMatch = { workplace, role: { id: "r-1", name: "Renamed role" } };
    const unchanged = create(input(), { ...context, editing, workplaceMode: true, workplace, roleMatch });
    assert.equal(unchanged.job, "Old role name");
    assert.equal(unchanged.workplaceId, "wp-1");
    assert.equal(unchanged.roleId, "r-1");
    const newRole = create(input(), {
        ...context, editing, workplaceMode: true, workplace,
        roleMatch: { workplace, role: { id: "r-2", name: "Host" } },
    });
    assert.equal(newRole.job, "Host");
    assert.equal(newRole.roleId, "r-2");
    const legacy = create(input(), { ...context, editing, workplaceMode: true, workplace, legacyRoleSelected: true });
    assert.equal(legacy.job, "Old role name");
    assert.equal(legacy.workplaceId, "wp-1");
    assert.equal(Object.hasOwn(legacy, "roleId"), false);
    const noRole = create(input(), { ...context, editing, workplaceMode: true, workplace });
    assert.equal(noRole.job, "");
    assert.equal(noRole.isIncomplete, true);
    const jobMode = create(input(), { ...context, editing });
    assert.equal(jobMode.job, "Server");
    assert.equal(Object.hasOwn(jobMode, "workplaceId"), false);
    assert.equal(Object.hasOwn(jobMode, "roleId"), false);
});

test("preserves hidden historical values and recomputes report availability", () => {
    const editing = { foodSales: 40, ccTips: 0, tipsPaidOut: "", noReport: true, other: "kept" };
    const limited = { tracksSales: false, receivesTips: false, tipsOut: false, receivesTipOut: false };
    const shift = create(input(), { ...context, editing, capabilities: limited });
    assert.equal(shift.foodSales, 40);
    assert.equal(shift.ccTips, 0);
    assert.equal(shift.tipsPaidOut, "");
    assert.equal(shift.cashTips, "");
    assert.equal(shift.other, "kept");
    assert.equal(Object.hasOwn(shift, "noReport"), false);
    assert.equal(editing.noReport, true);

    const noReports = create(input({ reports: [] }), context);
    assert.equal(noReports.noReport, true);
    assert.equal(Object.hasOwn(noReports, "noSales"), false);
    assert.equal(Object.hasOwn(noReports, "noTips"), false);
    const tipsOnly = create(input({ reports: [{ coverage: "whole", noSales: true, ccTips: 10 }] }), context);
    assert.equal(tipsOnly.noSales, true);
    assert.equal(Object.hasOwn(tipsOnly, "noTips"), false);
    const salesOnly = create(input({ reports: [{ coverage: "whole", noTips: true, foodSales: 10 }] }), context);
    assert.equal(salesOnly.noTips, true);
    assert.equal(Object.hasOwn(salesOnly, "noSales"), false);
});
