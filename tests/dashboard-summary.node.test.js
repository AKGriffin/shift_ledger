import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/dashboard-summary.js";

const { getPeriodRanges, summarizeShifts, toLocalDateString } = globalThis.DashboardSummary;

test("calculates local week and month ranges across year and leap-day boundaries", () => {
    const today = new Date(2024, 0, 1, 23, 30);
    const originalTime = today.getTime();
    assert.deepEqual(getPeriodRanges(today, "monday"), {
        week: { from: "2024-01-01", to: "2024-01-07" },
        month: { from: "2024-01-01", to: "2024-01-31" },
    });
    assert.deepEqual(getPeriodRanges(today, "sunday"), {
        week: { from: "2023-12-31", to: "2024-01-06" },
        month: { from: "2024-01-01", to: "2024-01-31" },
    });
    assert.equal(today.getTime(), originalTime);
    assert.deepEqual(getPeriodRanges(new Date(2024, 1, 29), "monday"), {
        week: { from: "2024-02-26", to: "2024-03-03" },
        month: { from: "2024-02-01", to: "2024-02-29" },
    });
    assert.equal(toLocalDateString(today), "2024-01-01");
});

test("summarizes only complete shifts within inclusive date boundaries", () => {
    const shifts = [
        { date: "2024-02-25", clockIn: "09:00", clockOut: "10:00", foodSales: 100 },
        { date: "2024-02-26", clockIn: "09:00", clockOut: "11:00", foodSales: 50, ccTips: 10 },
        { date: "2024-03-03", clockIn: "22:00", clockOut: "01:00", foodSales: 75, ccTips: 20, tipsPaidOut: 5 },
        { date: "2024-02-28", isIncomplete: true, foodSales: 999, ccTips: 999 },
        { date: "2024-03-04", clockIn: "09:00", clockOut: "10:00", foodSales: 200 },
    ];
    assert.deepEqual(summarizeShifts(shifts, { from: "2024-02-26", to: "2024-03-03" }), {
        shifts: 2, hours: 300, sales: 125, tips: 25,
    });
    assert.deepEqual(summarizeShifts(shifts), {
        shifts: 4, hours: 420, sales: 425, tips: 25,
    });
    assert.deepEqual(summarizeShifts(shifts, { from: "2025-01-01", to: "2025-01-31" }), {
        shifts: 0, hours: 0, sales: 0, tips: 0,
    });
});

test("uses authoritative report coverage instead of top-level amounts", () => {
    const shifts = [{
        date: "2024-02-28",
        foodSales: 999,
        ccTips: 999,
        reports: [
            { coverage: "part", foodSales: 30, ccTips: 4 },
            { coverage: "whole", foodSales: 100, ccTips: 15 },
        ],
    }, {
        date: "2024-02-29",
        foodSales: 999,
        ccTips: 999,
        reports: [],
    }];
    assert.deepEqual(summarizeShifts(shifts), {
        shifts: 2, hours: 0, sales: 100, tips: 15,
    });
});
