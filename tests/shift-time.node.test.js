import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";

const { validateBreakRange, validateTimePairs } = globalThis.ShiftMath;

test("requires matching break times and distinct clock times", () => {
    assert.deepEqual(validateTimePairs({ clockIn: "12:00", clockOut: "12:00", breakStart: "13:00" }), [
        { field: "clockOut", message: "Clock out must differ from clock in; an earlier time means the next day." },
        { field: "breakEnd", message: "Break end is required when a break starts." },
    ]);
    assert.deepEqual(validateTimePairs({ breakEnd: "14:00" }), [
        { field: "breakStart", message: "Break start is required when a break ends." },
    ]);
    assert.deepEqual(validateTimePairs({ clockIn: "22:00", clockOut: "06:00" }), []);
});

test("validates breaks across midnight and rejects breaks outside a shift", () => {
    assert.deepEqual(validateBreakRange({
        clockIn: "22:00", clockOut: "06:00", breakStart: "23:30", breakEnd: "00:00",
    }), []);
    assert.deepEqual(validateBreakRange({
        clockIn: "22:00", clockOut: "06:00", breakStart: "07:00", breakEnd: "08:00",
    }).map(issue => issue.field), ["breakStart", "breakEnd"]);
    assert.deepEqual(validateBreakRange({
        clockIn: "09:00", clockOut: "17:00", breakStart: "12:00", breakEnd: "12:00",
    }).map(issue => issue.field), ["breakEnd"]);
});

test("does not enforce shift bounds when clock times are missing", () => {
    assert.deepEqual(validateBreakRange({ breakStart: "12:00", breakEnd: "12:30" }), []);
    assert.deepEqual(validateBreakRange({ breakStart: "12:00", breakEnd: "12:00" }).map(issue => issue.field), ["breakEnd"]);
    assert.deepEqual(validateBreakRange({ breakStart: "12:00" }), []);
});
