import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-role-template.js";

const { getPrefill } = globalThis.ShiftRoleTemplate;
const empty = { clockIn: "", clockOut: "", breakStart: "", breakEnd: "", mealPeriod: "" };
const template = {
    clockIn: "16:00", clockOut: "22:00", breakStart: "19:00", breakEnd: "19:30", mealPeriod: "Dinner",
};

test("fills only empty fields and leaves both inputs untouched", () => {
    const current = { ...empty, clockIn: "17:00", mealPeriod: "Lunch" };
    const beforeTemplate = structuredClone(template);
    const beforeCurrent = structuredClone(current);
    assert.deepEqual(getPrefill(template, current), {
        clockOut: "22:00", breakStart: "19:00", breakEnd: "19:30",
    });
    assert.deepEqual(template, beforeTemplate);
    assert.deepEqual(current, beforeCurrent);
});

test("honors disabled time groups while keeping meal-period defaults", () => {
    assert.deepEqual(getPrefill({ ...template, useTimes: false, useBreak: false }, empty), {
        mealPeriod: "Dinner",
    });
    assert.deepEqual(getPrefill({ ...template, useTimes: false, useBreak: true }, empty), {
        breakStart: "19:00", breakEnd: "19:30", mealPeriod: "Dinner",
    });
});

test("supports legacy missing switches and produces no changes for empty defaults", () => {
    assert.deepEqual(getPrefill(template, empty), template);
    assert.deepEqual(getPrefill({ useTimes: true, useBreak: true }, empty), {});
    assert.deepEqual(getPrefill(template, template), {});
});
