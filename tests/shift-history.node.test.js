import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-history.js";

const { getFilteredShifts } = globalThis.ShiftHistory;

const shifts = [
    {
        id: 1,
        date: "2026-10-20",
        job: "Server",
        workplaceId: "workplace-a",
        foodSales: 50,
        ccTips: 10,
    },
    {
        id: 2,
        date: "2026-10-21",
        job: "Expo",
        workplaceId: "workplace-b",
        foodSales: 100,
        ccTips: 30,
        tipsPaidOut: 5,
    },
    {
        id: 3,
        date: "2026-10-22",
        job: "Server",
        workplaceId: "workplace-a",
        foodSales: 100,
        ccTips: 5,
        isIncomplete: true,
    },
];

test("filters shifts inclusively by date, workplace, and job without changing the source list", () => {
    const result = getFilteredShifts(shifts, {
        fromDate: "2026-10-20",
        toDate: "2026-10-22",
        job: "Server",
        workplace: "workplace-a",
    });

    assert.deepEqual(result.map((shift) => shift.id), [3, 1]);
    assert.deepEqual(shifts.map((shift) => shift.id), [1, 2, 3]);
});

test("filters complete and incomplete shifts independently", () => {
    assert.deepEqual(
        getFilteredShifts(shifts, { incomplete: "incomplete" }).map((shift) => shift.id),
        [3],
    );
    assert.deepEqual(
        getFilteredShifts(shifts, { incomplete: "complete" }).map((shift) => shift.id),
        [2, 1],
    );
});

test("sorts by date, sales, and net tips while preserving the existing default", () => {
    assert.deepEqual(
        getFilteredShifts(shifts).map((shift) => shift.id),
        [3, 2, 1],
    );
    assert.deepEqual(
        getFilteredShifts(shifts, { sortBy: "date-asc" }).map((shift) => shift.id),
        [1, 2, 3],
    );
    assert.deepEqual(
        getFilteredShifts(shifts, { sortBy: "sales-desc" }).map((shift) => shift.id),
        [2, 3, 1],
    );
    assert.deepEqual(
        getFilteredShifts(shifts, { sortBy: "tips-desc" }).map((shift) => shift.id),
        [2, 1, 3],
    );
});
