import assert from "node:assert/strict";
import { describe, test } from "node:test";
import "../assets/js/shift-math.js";

const { getAutoGratuity, getDurationMinutes, getFinancialBreakdown, getNetTips, getSalesTotal, hasReport, hasSalesReport, hasTipReport, inferMissingReport, toMinutes } = globalThis.ShiftMath;

describe("report coverage", () => {
    test("adds later reports to a whole report without counting its earlier parts twice", () => {
        const reports = [
            { coverage: "part", foodSales: 30, ccTips: 5 },
            { coverage: "whole", foodSales: 100, ccTips: 20 },
            { coverage: "part", afterWhole: true, foodSales: 50, ccTips: 10 },
        ];
        assert.strictEqual(getSalesTotal({ reports }), 150);
        assert.strictEqual(getNetTips({ reports }), 30);
        assert.strictEqual(inferMissingReport(reports).report.foodSales, 70);
    });

    test("counts later reports when a strict whole report is missing that category", () => {
        const reports = [
            { coverage: "whole", strictWhole: true, noSales: true, ccTips: 20 },
            { coverage: "part", afterWhole: true, foodSales: 50, ccTips: 10 },
        ];
        assert.strictEqual(getSalesTotal({ reports }), 50);
        assert.strictEqual(getNetTips({ reports }), 30);
    });

    test("includes later periods in separate-report calculations after removing the whole report", () => {
        const reports = [
            { coverage: "part", foodSales: 30, ccTips: 5 },
            { coverage: "part", afterWhole: true, foodSales: 50, ccTips: 10 },
        ];
        assert.strictEqual(getSalesTotal({ reports }), 80);
        assert.strictEqual(inferMissingReport(reports).report.foodSales, 80);
    });

    test("covers sales and tips independently on single shifts", () => {
        const noSales = { mealPeriod: "Dinner", noSales: true, foodSales: 99, ccTips: 20, tipsPaidOut: 5 };
        assert.strictEqual(hasSalesReport(noSales), false);
        assert.strictEqual(hasTipReport(noSales), true);
        assert.strictEqual(getSalesTotal(noSales), 0);
        assert.strictEqual(getNetTips(noSales), 15);

        const noTips = { mealPeriod: "Dinner", noTips: true, foodSales: 99, ccTips: 20, autoGratuity: 4 };
        assert.strictEqual(hasSalesReport(noTips), true);
        assert.strictEqual(hasTipReport(noTips), false);
        assert.strictEqual(getSalesTotal(noTips), 99);
        assert.strictEqual(getNetTips(noTips), 0);
        assert.strictEqual(getAutoGratuity(noTips), 0);
        assert.strictEqual(getFinancialBreakdown(noTips).ccTips, 0);
        assert.strictEqual(getFinancialBreakdown(noTips).foodSales, 99);
    });

    test("treats single shifts as reported unless marked without a report", () => {
        assert.strictEqual(hasReport({ mealPeriod: "Dinner", foodSales: 0 }), true);
        assert.strictEqual(hasReport({ mealPeriod: "Dinner", noReport: true }), false);
    });

    test("ignores amounts on a single shift that has no report", () => {
        const shift = { mealPeriod: "Lunch", noReport: true, foodSales: 99, ccTips: 20 };
        assert.strictEqual(getSalesTotal(shift), 0);
        assert.strictEqual(getNetTips(shift), 0);
        assert.strictEqual(getFinancialBreakdown(shift).foodSales, 0);
    });

    test("treats a flexible reports array as authoritative over legacy top-level flags and totals", () => {
        const reported = {
            mealPeriod: "Dinner",
            reports: [{ id: "generic-1", label: "Dinner", coverage: "whole", foodSales: 0, ccTips: 12 }],
            noReport: true,
            foodSales: 99,
            ccTips: 99,
        };
        assert.strictEqual(hasReport(reported), true);
        assert.strictEqual(hasSalesReport(reported), true);
        assert.strictEqual(hasTipReport(reported), true);
        assert.strictEqual(getSalesTotal(reported), 0);
        assert.strictEqual(getNetTips(reported), 12);

        const noReports = { mealPeriod: "Dinner", reports: [], foodSales: 99 };
        assert.strictEqual(hasReport(noReports), false);
        assert.strictEqual(getSalesTotal(noReports), 0);
    });

    test("tells a zero-value report apart from no report on doubles", () => {
        const zero = { lunch: { foodSales: 0 }, dinner: null, whole: null };
        assert.strictEqual(hasReport({ mealPeriod: "Double", reports: zero }), true);
        assert.strictEqual(hasReport({ mealPeriod: "Double", reports: { lunch: null, dinner: null, whole: null } }), false);
    });

    test("tracks sales and tips coverage independently across double reports", () => {
        const shift = {
            mealPeriod: "Double",
            reports: {
                lunch: { foodSales: 100, ccTips: 10, noSales: true },
                dinner: { foodSales: 200, tipsPaidOut: 5, noTips: true },
                whole: null,
            },
        };
        assert.strictEqual(hasSalesReport(shift), true);
        assert.strictEqual(hasTipReport(shift), true);
        assert.strictEqual(getSalesTotal(shift), 200);
        assert.strictEqual(getNetTips(shift), 10);
        assert.strictEqual(getFinancialBreakdown(shift).tipsPaidOut, 0);
    });

    test("counts legacy combined doubles as reported", () => {
        assert.strictEqual(hasReport({ mealPeriod: "Double", foodSales: 50 }), true);
    });
});

describe("financial breakdown", () => {
    test("uses the reports that count toward double totals", () => {
        const breakdown = getFinancialBreakdown({
            reports: {
                lunch: { foodSales: 100, ccTips: 10 },
                dinner: { foodSales: 200, tipsPaidOut: 5 },
                whole: { foodSales: 500 },
            },
        });
        assert.strictEqual(breakdown.foodSales, 300);
        assert.strictEqual(breakdown.ccTips, 10);
        assert.strictEqual(breakdown.tipsPaidOut, 5);
    });

    test("reads fields directly from single shifts", () => {
        assert.strictEqual(getFinancialBreakdown({ liquorSales: 12.5 }).liquorSales, 12.5);
    });
});

describe("sales totals", () => {
    test("adds all sales categories", () => {
        assert.strictEqual(getSalesTotal({
            foodSales: 100.1,
            bawSales: 25.25,
            liquorSales: 50,
            naBevSales: 10,
            additionalSales: 4.5,
        }), 189.85);
    });

    test("treats missing sales amounts as zero and rounds to cents", () => {
        assert.strictEqual(getSalesTotal({ foodSales: 10.105 }), 10.11);
        assert.strictEqual(getSalesTotal({}), 0);
    });

    test("adds both individual double reports when available", () => {
        assert.strictEqual(getSalesTotal({
            reports: {
                lunch: { foodSales: 100 },
                dinner: { foodSales: 200 },
                whole: { foodSales: 500 },
            },
        }), 300);
    });
});

describe("net tips", () => {
    test("adds tips received and subtracts tip outs paid", () => {
        assert.strictEqual(getNetTips({
            ccTips: 30,
            cashTips: 10,
            tipOutReceived: 5,
            tipsPaidOut: 12.5,
        }), 32.5);
    });

    test("adds auto-gratuity to net tips", () => {
        const shift = {
            ccTips: 30,
            cashTips: 10,
            autoGratuity: 4,
            tipOutReceived: 5,
            tipsPaidOut: 12.5,
        };

        assert.strictEqual(getAutoGratuity(shift), 4);
        assert.strictEqual(getNetTips(shift), 36.5);
    });

    test("uses the same report precedence for separate double auto-gratuity totals", () => {
        assert.strictEqual(getAutoGratuity({
            reports: {
                lunch: { autoGratuity: 5 },
                dinner: { autoGratuity: 8 },
                whole: { autoGratuity: 99 },
            },
        }), 13);
        assert.strictEqual(getAutoGratuity({
            reports: {
                lunch: { autoGratuity: 5 },
                dinner: null,
                whole: { autoGratuity: 99 },
            },
        }), 99);
        assert.strictEqual(getAutoGratuity({}), 0);
    });

    test("defaults missing tip amounts to zero", () => {
        assert.strictEqual(getNetTips({}), 0);
    });

    test("uses a whole-double report when an individual report is missing", () => {
        assert.strictEqual(getNetTips({
            reports: {
                lunch: { ccTips: 20 },
                dinner: null,
                whole: { ccTips: 60, autoGratuity: 10, tipsPaidOut: 5 },
            },
        }), 65);
    });

    test("returns zero for an explicit double with no reports", () => {
        assert.strictEqual(getNetTips({ ccTips: 50, reports: { lunch: null, dinner: null, whole: null } }), 0);
        assert.strictEqual(getSalesTotal({ foodSales: 100, reports: { lunch: null, dinner: null, whole: null } }), 0);
    });
});

describe("shift duration", () => {
    test("converts a 24-hour clock time to minutes", () => {
        assert.strictEqual(toMinutes("16:30"), 990);
        assert.strictEqual(toMinutes("00:00"), 0);
    });

    test("subtracts a recorded break from shift time", () => {
        assert.strictEqual(getDurationMinutes({
            clockIn: "16:00",
            clockOut: "22:00",
            breakStart: "19:00",
            breakEnd: "19:30",
        }), 330);
    });

    test("returns the full shift duration when there is no break", () => {
        assert.strictEqual(getDurationMinutes({
            clockIn: "09:15",
            clockOut: "17:45",
        }), 510);
    });

    test("returns zero when a clock time is missing", () => {
        assert.strictEqual(getDurationMinutes({ clockIn: "09:00" }), 0);
    });

    test("counts a clock-out on the next day as an overnight shift", () => {
        assert.strictEqual(getDurationMinutes({ clockIn: "22:00", clockOut: "06:00" }), 480);
    });

    test("subtracts an overnight break from an overnight shift", () => {
        assert.strictEqual(getDurationMinutes({
            clockIn: "22:00",
            clockOut: "06:00",
            breakStart: "01:00",
            breakEnd: "01:30",
        }), 450);
    });

    test("counts a break that crosses midnight", () => {
        assert.strictEqual(getDurationMinutes({
            clockIn: "20:00",
            clockOut: "04:00",
            breakStart: "23:30",
            breakEnd: "00:30",
        }), 420);
    });
});

describe("report inference", () => {
    test("adds any number of separate generic reports and derives their total", () => {
        const reports = [1, 2, 3, 4].map((amount) => ({
            coverage: "part", foodSales: amount * 10, ccTips: amount,
        }));
        const shift = { mealPeriod: "Double", reports };
        assert.strictEqual(getSalesTotal(shift), 100);
        assert.strictEqual(getNetTips(shift), 10);
        const inferred = inferMissingReport(reports);
        assert.strictEqual(inferred.period, "whole");
        assert.strictEqual(inferred.report.foodSales, 100);
        assert.strictEqual(inferred.report.ccTips, 10);
    });

    test("uses a whole-shift report once and derives the remainder from separate reports", () => {
        const reports = [
            { coverage: "part", foodSales: 100, ccTips: 10 },
            { coverage: "part", foodSales: 40, ccTips: 5 },
            { coverage: "whole", foodSales: 300, ccTips: 50 },
        ];
        const shift = { mealPeriod: "Double", reports };
        assert.strictEqual(getSalesTotal(shift), 300);
        assert.strictEqual(getNetTips(shift), 50);
        assert.strictEqual(getFinancialBreakdown(shift).foodSales, 300);
        const inferred = inferMissingReport(reports);
        assert.strictEqual(inferred.period, "remainder");
        assert.strictEqual(inferred.report.foodSales, 160);
        assert.strictEqual(inferred.report.ccTips, 35);
    });

    test("preserves missing report kinds and rejects inconsistent subtraction", () => {
        const parts = [{ coverage: "part", foodSales: 100, noTips: true }];
        const whole = { coverage: "whole", foodSales: 80, ccTips: 50 };
        const result = inferMissingReport([...parts, whole]);
        assert.strictEqual(result.report, null);
        assert.ok(result.inconsistentFields.includes("foodSales"));
        whole.foodSales = 150;
        const valid = inferMissingReport([...parts, whole]);
        assert.strictEqual(valid.report.foodSales, 50);
        assert.strictEqual(valid.report.noTips, true);
        assert.strictEqual(valid.report.ccTips, undefined);
    });

    test("does not mistake missing whole-shift sales for a zero or double-count tips", () => {
        const shift = { mealPeriod: "Double", reports: [
            { coverage: "part", foodSales: 80, ccTips: 20 },
            { coverage: "whole", noSales: true, ccTips: 50 },
        ] };
        assert.strictEqual(hasSalesReport(shift), true);
        assert.strictEqual(getSalesTotal(shift), 80);
        assert.strictEqual(getNetTips(shift), 50);
        assert.strictEqual(getFinancialBreakdown(shift).foodSales, 80);
    });

    test("rejects multiple whole-shift generic reports rather than double-counting", () => {
        const reports = [{ coverage: "whole" }, { coverage: "whole" }];
        assert.throws(() => getSalesTotal({ mealPeriod: "Double", reports }), /only one/);
        assert.throws(() => inferMissingReport(reports), /only one/);
    });

    test("infers dinner from lunch and whole reports", () => {
        const reports = {
            lunch: { foodSales: 100, ccTips: 20, bawSales: 25, cashTips: 15, autoGratuity: 5 },
            dinner: null,
            whole: { foodSales: 300, ccTips: 50, bawSales: 75, cashTips: 40, autoGratuity: 12 },
        };
        const result = inferMissingReport(reports);
        assert.strictEqual(result.period, "dinner");
        assert.strictEqual(result.report.foodSales, 200);
        assert.strictEqual(result.report.ccTips, 30);
        assert.strictEqual(result.report.bawSales, 50);
        assert.strictEqual(result.report.cashTips, 25);
        assert.strictEqual(result.report.autoGratuity, 7);
    });

    test("infers lunch from dinner and whole reports", () => {
        const reports = {
            lunch: null,
            dinner: { foodSales: 150, liquorSales: 50, ccTips: 25 },
            whole: { foodSales: 350, liquorSales: 100, ccTips: 55 },
        };
        const result = inferMissingReport(reports);
        assert.strictEqual(result.period, "lunch");
        assert.strictEqual(result.report.foodSales, 200);
        assert.strictEqual(result.report.liquorSales, 50);
        assert.strictEqual(result.report.ccTips, 30);
    });

    test("returns null when reports object is invalid or missing", () => {
        assert.strictEqual(inferMissingReport(null), null);
        assert.strictEqual(inferMissingReport(undefined), null);
        assert.strictEqual(inferMissingReport({}), null);
    });

    test("returns null when fewer than two reports are present", () => {
        assert.strictEqual(inferMissingReport({ lunch: { foodSales: 100 }, dinner: null, whole: null }), null);
        assert.strictEqual(inferMissingReport({ lunch: null, dinner: null, whole: null }), null);
    });

    test("returns null when all three reports are present", () => {
        const reports = {
            lunch: { foodSales: 100 },
            dinner: { foodSales: 200 },
            whole: { foodSales: 300 },
        };
        assert.strictEqual(inferMissingReport(reports), null);
    });

    test("infers report with zero values when amounts result in zero", () => {
        const reports = {
            lunch: { foodSales: 100, ccTips: 20 },
            dinner: null,
            whole: { foodSales: 100, ccTips: 20 },
        };
        const result = inferMissingReport(reports);
        assert.strictEqual(result.period, "dinner");
        assert.strictEqual(result.report.foodSales, 0);
        assert.strictEqual(result.report.ccTips, 0);
    });

    test("handles tipsPaidOut subtraction correctly (subtracts in reverse)", () => {
        const reports = {
            lunch: { tipsPaidOut: 3 },
            dinner: null,
            whole: { tipsPaidOut: 10 },
        };
        const result = inferMissingReport(reports);
        assert.strictEqual(result.report.tipsPaidOut, 7);
    });

    test("preserves noSales and noTips flags from either report", () => {
        const reports = {
            lunch: { foodSales: 100, noTips: true },
            dinner: null,
            whole: { foodSales: 300, noTips: true },
        };
        const result = inferMissingReport(reports);
        assert.strictEqual(result.report.noTips, true);
        assert.strictEqual(result.report.noSales, undefined);
    });

    test("includes all report fields in the inferred report", () => {
        const reports = {
            lunch: { foodSales: 50, bawSales: 10, liquorSales: 5, naBevSales: 2, additionalSales: 3, ccTips: 10, cashTips: 5, autoGratuity: 2, tipsPaidOut: 1, tipOutReceived: 1 },
            dinner: null,
            whole: { foodSales: 150, bawSales: 30, liquorSales: 20, naBevSales: 5, additionalSales: 10, ccTips: 30, cashTips: 15, autoGratuity: 5, tipsPaidOut: 3, tipOutReceived: 3 },
        };
        const result = inferMissingReport(reports);
        assert.strictEqual(result.report.foodSales, 100);
        assert.strictEqual(result.report.bawSales, 20);
        assert.strictEqual(result.report.liquorSales, 15);
        assert.strictEqual(result.report.naBevSales, 3);
        assert.strictEqual(result.report.additionalSales, 7);
        assert.strictEqual(result.report.ccTips, 20);
        assert.strictEqual(result.report.cashTips, 10);
        assert.strictEqual(result.report.autoGratuity, 3);
        assert.strictEqual(result.report.tipsPaidOut, 2);
        assert.strictEqual(result.report.tipOutReceived, 2);
    });
});

describe("incomplete shifts", () => {
    test("handles shifts with missing clock times without crashing", () => {
        assert.strictEqual(getDurationMinutes({ clockIn: "16:00" }), 0);
        assert.strictEqual(getDurationMinutes({ clockOut: "22:00" }), 0);
        assert.strictEqual(getDurationMinutes({}), 0);
    });

    test("calculates sales from incomplete single shifts with partial data", () => {
        assert.strictEqual(getSalesTotal({ foodSales: 100 }), 100);
        assert.strictEqual(getSalesTotal({ foodSales: 100, ccTips: 50 }), 100);
        assert.strictEqual(getSalesTotal({}), 0);
    });

    test("calculates tips from incomplete single shifts with partial data", () => {
        assert.strictEqual(getNetTips({ ccTips: 25 }), 25);
        assert.strictEqual(getNetTips({ cashTips: 15 }), 15);
        assert.strictEqual(getNetTips({ ccTips: 25, tipsPaidOut: 10 }), 15);
        assert.strictEqual(getNetTips({}), 0);
    });

    test("handles incomplete double shifts with only one meal period reported", () => {
        const shift = {
            mealPeriod: "Double",
            reports: {
                lunch: { foodSales: 100 },
                dinner: null,
                whole: null,
            },
        };
        assert.strictEqual(hasReport(shift), true);
        assert.strictEqual(getSalesTotal(shift), 100);
    });

    test("treats incomplete shifts without any reports as not reported", () => {
        const shift = {
            mealPeriod: "Double",
            reports: {
                lunch: null,
                dinner: null,
                whole: null,
            },
        };
        assert.strictEqual(hasReport(shift), false);
        assert.strictEqual(getSalesTotal(shift), 0);
        assert.strictEqual(getNetTips(shift), 0);
    });

    test("handles auto-gratuity calculations for incomplete shifts", () => {
        assert.strictEqual(getAutoGratuity({ autoGratuity: 5 }), 5);
        assert.strictEqual(getAutoGratuity({ ccTips: 20, autoGratuity: 5 }), 5);
        assert.strictEqual(getAutoGratuity({}), 0);
    });

    test("ignores missing break times in duration calculation", () => {
        assert.strictEqual(getDurationMinutes({
            clockIn: "16:00",
            clockOut: "22:00",
            breakStart: "",
            breakEnd: "",
        }), 360);
        assert.strictEqual(getDurationMinutes({
            clockIn: "16:00",
            clockOut: "22:00",
            breakEnd: "19:30",
        }), 360);
    });
});
