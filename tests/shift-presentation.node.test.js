import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-presentation.js";

const {
    formatReportFieldName, getReportStatus, getShiftLabel, getWorkedPeriodLabels,
    isOvernightBreak, isOvernightShift,
} = globalThis.ShiftPresentation;

test("retains explicit worked periods and legacy shift-label fallbacks", () => {
    assert.deepEqual(getWorkedPeriodLabels({ workedPeriods: [" Lunch ", "", "Dinner"] }), ["Lunch", "Dinner"]);
    assert.equal(getShiftLabel({ workedPeriods: [" Lunch ", "Dinner"] }), "Lunch, Dinner");
    assert.deepEqual(getWorkedPeriodLabels({ workedPeriods: [], mealPeriod: "Lunch" }), []);
    assert.equal(getShiftLabel({ workedPeriods: [], mealPeriod: "Double" }), "Double");
    assert.deepEqual(getWorkedPeriodLabels({ mealPeriod: "Other", shiftLabel: " Brunch " }), ["Brunch"]);
    assert.deepEqual(getWorkedPeriodLabels({ mealPeriod: "Other", shiftLabel: "" }), ["Other"]);
    assert.deepEqual(getWorkedPeriodLabels({ mealPeriod: "Lunch" }), ["Lunch"]);
    assert.equal(getShiftLabel({}), "Shift");
});

test("describes flexible, missing, and legacy reports without changing their meaning", () => {
    assert.equal(getReportStatus({ reports: [] }), "No sales or tip report");
    assert.equal(getReportStatus({ reports: [{ coverage: "whole" }] }), "");
    assert.equal(getReportStatus({ reports: [{ coverage: "reference" }] }), "Reference reports only");
    assert.equal(getReportStatus({ reports: [{ coverage: "part" }, { coverage: "part" }] }), "2 separate reports");
    assert.equal(getReportStatus({ reports: [{ coverage: "whole", noSales: true, strictWhole: true }] }), "No sales report");
    assert.equal(getReportStatus({ reports: [
        { coverage: "part" }, { coverage: "whole", noSales: true },
    ] }), "sales from separate periods only");
    assert.equal(getReportStatus({ mealPeriod: "Dinner", noTips: true }), "No tip report");
    assert.equal(getReportStatus({ mealPeriod: "Dinner", noReport: true }), "No sales or tip report");
    assert.equal(getReportStatus({ mealPeriod: "Double" }), "Whole-double report (legacy combined data)");
    assert.equal(getReportStatus({ mealPeriod: "Double", reports: { lunch: {} } }), "Partial report: lunch only");
    assert.equal(formatReportFieldName("autoGratuity"), "Auto Gratuity");
});

test("marks overnight shift and break ends only when they cross midnight", () => {
    assert.equal(isOvernightShift({ clockIn: "22:00", clockOut: "02:00" }), true);
    assert.equal(isOvernightShift({ clockIn: "09:00", clockOut: "17:00" }), false);
    assert.equal(isOvernightShift({ clockIn: "09:00" }), false);
    assert.equal(isOvernightBreak({ breakStart: "23:30", breakEnd: "00:15" }), true);
    assert.equal(isOvernightBreak({ breakStart: "12:00", breakEnd: "12:00" }), false);
    assert.equal(isOvernightBreak({ breakEnd: "00:15" }), false);
});
