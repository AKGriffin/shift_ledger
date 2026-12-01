import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-normalization.js";
import "../assets/js/shift-csv.js";

const { getFilename, serialize } = globalThis.ShiftCsv;
const { toMinutes } = globalThis.ShiftMath;
const helpers = {
    reportPeriods: [["lunch", "Lunch"], ["dinner", "Dinner"], ["whole", "Whole"]],
    formatReportFieldName: (field) => field.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()),
    getWorkplaceName: (id) => id === "work-1" ? "The Cafe" : "",
    getReportStatus: () => "Report status",
    getWorkedPeriodLabels: (shift) => shift.workedPeriods || [],
    isOvernightShift: (shift) => Boolean(shift.clockIn && shift.clockOut && toMinutes(shift.clockOut) < toMinutes(shift.clockIn)),
    isOvernightBreak: (shift) => Boolean(shift.breakStart && shift.breakEnd && toMinutes(shift.breakEnd) < toMinutes(shift.breakStart)),
};

function parseLine(line) {
    return [...line.matchAll(/(?:^|,)"((?:[^"]|"")*)"/g)]
        .map((match) => match[1].replace(/""/g, '"'));
}

test("preserves CSV columns, report data, overnight times, and spreadsheet-safe text", () => {
    const reports = [{ id: "generic-1", label: "Dinner", coverage: "whole", foodSales: 125, ccTips: 25 }];
    const csv = serialize([{
        date: "2026-10-20",
        mealPeriod: "Dinner",
        job: "  =Server",
        workplaceId: "work-1",
        clockIn: "22:00",
        clockOut: "02:00",
        breakStart: "23:30",
        breakEnd: "00:00",
        foodSales: 125,
        ccTips: 25,
        notes: ['=SUM(1,2)', 'A "quote"'],
        workedPeriods: ["Dinner"],
        reports,
    }], helpers);
    const [header, row] = csv.split("\r\n").map(parseLine);
    assert.equal(header.length, 56);
    assert.equal(row.length, header.length);
    const field = (name) => row[header.indexOf(name)];
    assert.equal(field("Job"), "'  =Server");
    assert.equal(field("Workplace"), "The Cafe");
    assert.equal(field("Clock out"), "02:00 (+1 day)");
    assert.equal(field("Break end"), "00:00 (+1 day)");
    assert.equal(field("Hours worked"), "3.50");
    assert.equal(field("Dinner Food Sales"), "125");
    assert.equal(field("Total sales"), "125");
    assert.equal(field("Net tips"), "25");
    assert.equal(field("Notes"), '\'=SUM(1,2) | A "quote"');
    assert.deepEqual(JSON.parse(field("Worked periods (JSON)")), ["Dinner"]);
    assert.deepEqual(JSON.parse(field("Flexible reports (JSON)")), reports);
});

test("preserves legacy double and missing or ambiguous report columns", () => {
    const shifts = [{
        date: "2026-10-20",
        mealPeriod: "Double",
        foodSales: 100,
        ccTips: 20,
    }, {
        date: "2026-10-21",
        mealPeriod: "Dinner",
        reports: [
            { label: "Dinner", coverage: "part", foodSales: 10 },
            { label: "dinner", coverage: "part", foodSales: 20 },
        ],
    }, {
        date: "2026-10-22",
        mealPeriod: "Dinner",
        foodSales: 100,
        reports: [],
    }];
    const [header, ...rows] = serialize(shifts, helpers).split("\r\n").map(parseLine);
    const field = (row, name) => row[header.indexOf(name)];
    assert.equal(field(rows[0], "Food sales"), "");
    assert.equal(field(rows[0], "Whole Food Sales"), "100");
    assert.equal(field(rows[0], "Total sales"), "100");
    assert.equal(field(rows[1], "Dinner Food Sales"), "");
    assert.equal(field(rows[1], "Total sales"), "30");
    assert.equal(field(rows[2], "Total sales"), "");
    assert.equal(field(rows[2], "Net tips"), "");
    assert.equal(field(rows[2], "Flexible reports (JSON)"), "[]");
});

test("uses date range and a single sanitized job in export filenames", () => {
    assert.equal(getFilename([
        { date: "2026-10-22", job: " Server / Bar " },
        { date: "2026-10-20", job: "Server / Bar" },
    ], "2026-01-01"), "shift-ledger-shifts-2026-10-20-to-2026-10-22-server-bar.csv");
    assert.equal(getFilename([
        { date: "2026-10-20", job: "Server" },
        { date: "2026-10-20", job: "Expo" },
    ], "2026-01-01"), "shift-ledger-shifts-2026-10-20.csv");
    assert.equal(getFilename([{ date: "", job: "" }], "2026-01-01"), "shift-ledger-shifts-2026-01-01.csv");
});
