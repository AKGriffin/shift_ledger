(function exposeShiftMath(global) {
    function toMinutes(timeValue) {
        if (!timeValue) {
            return 0;
        }

        const [hours, minutes] = timeValue.split(":").map(Number);
        return (hours || 0) * 60 + (minutes || 0);
    }

    function validateTimePairs(shift) {
        const issues = [];
        if (shift.clockIn && shift.clockOut && toMinutes(shift.clockOut) === toMinutes(shift.clockIn)) {
            issues.push({
                field: "clockOut",
                message: "Clock out must differ from clock in; an earlier time means the next day.",
            });
        }
        if (shift.breakStart && !shift.breakEnd) {
            issues.push({ field: "breakEnd", message: "Break end is required when a break starts." });
        }
        if (shift.breakEnd && !shift.breakStart) {
            issues.push({ field: "breakStart", message: "Break start is required when a break ends." });
        }
        return issues;
    }

    function validateBreakRange(shift) {
        if (!shift.breakStart || !shift.breakEnd) return [];
        const issues = [];
        const shiftStartMinutes = toMinutes(shift.clockIn);
        let shiftEndMinutes = toMinutes(shift.clockOut);
        if (shiftEndMinutes < shiftStartMinutes) shiftEndMinutes += 24 * 60;

        let breakStartMinutes = toMinutes(shift.breakStart);
        let breakEndMinutes = toMinutes(shift.breakEnd);
        if (breakStartMinutes < shiftStartMinutes) breakStartMinutes += 24 * 60;
        if (breakEndMinutes < shiftStartMinutes) breakEndMinutes += 24 * 60;
        if (breakEndMinutes < breakStartMinutes) breakEndMinutes += 24 * 60;

        if (breakEndMinutes <= breakStartMinutes) {
            issues.push({ field: "breakEnd", message: "Break end must be later than break start." });
        }
        if (shift.clockIn && shift.clockOut && shiftEndMinutes > shiftStartMinutes) {
            if (breakStartMinutes < shiftStartMinutes || breakStartMinutes >= shiftEndMinutes) {
                issues.push({ field: "breakStart", message: "Break start must be during the shift." });
            }
            if (breakEndMinutes > shiftEndMinutes || breakEndMinutes <= shiftStartMinutes) {
                issues.push({ field: "breakEnd", message: "Break end must be during the shift." });
            }
        }
        return issues;
    }

    function round(value) {
        return Number(value.toFixed(2));
    }

    function getFinancialReports(shift, missingFlag) {
        if (Array.isArray(shift.reports)) {
            const whole = shift.reports.filter((report) => report.coverage === "whole");
            if (whole.length > 1) {
                throw new Error("A shift can have only one whole-shift report.");
            }
            if (whole.length === 1 && (!missingFlag || whole[0][missingFlag] !== true || whole[0].strictWhole === true)) {
                return [...whole, ...shift.reports.filter((report) => report.coverage === "part" && report.afterWhole === true)];
            }
            return shift.reports.filter((report) => report.coverage === "part");
        }
        if (shift.noReport === true && shift.mealPeriod !== "Double") {
            return [];
        }
        if (!shift.reports || typeof shift.reports !== "object") {
            return null;
        }

        const { lunch, dinner, whole } = shift.reports;
        if (lunch && dinner) {
            return [lunch, dinner];
        }
        if (whole) {
            return [whole];
        }
        return [lunch, dinner].filter(Boolean);
    }

    // Single shifts can lack the sales report, the tip report, or both; doubles track coverage per report.
    function isSingleShift(shift) {
        return !Array.isArray(shift.reports) && shift.mealPeriod !== "Double";
    }

    function hasSalesReport(shift) {
        return hasReportForKind(shift, "noSales");
    }

    function hasTipReport(shift) {
        return hasReportForKind(shift, "noTips");
    }

    function hasReportForKind(shift, missingFlag) {
        if (isSingleShift(shift) && (shift.noReport === true || shift[missingFlag] === true)) {
            return false;
        }
        const reports = getFinancialReports(shift, missingFlag);
        return reports === null || reports.some((report) => report[missingFlag] !== true);
    }

    function hasReport(shift) {
        const reports = getFinancialReports(shift);
        return reports === null || reports.length > 0;
    }

    function getSalesTotal(shift) {
        if (!hasSalesReport(shift)) {
            return 0;
        }

        const reports = getFinancialReports(shift, "noSales");
        if (reports) {
            return round(reports.filter((report) => report.noSales !== true).reduce((sum, report) => sum
                + (Number(report.foodSales) || 0)
                + (Number(report.bawSales) || 0)
                + (Number(report.liquorSales) || 0)
                + (Number(report.naBevSales) || 0)
                + (Number(report.additionalSales) || 0), 0));
        }

        return round(
            (Number(shift.foodSales) || 0)
            + (Number(shift.bawSales) || 0)
            + (Number(shift.liquorSales) || 0)
            + (Number(shift.naBevSales) || 0)
            + (Number(shift.additionalSales) || 0)
        );
    }

    function getNetTips(shift) {
        if (!hasTipReport(shift)) {
            return 0;
        }

        const reports = getFinancialReports(shift, "noTips");
        if (reports) {
            return round(reports.filter((report) => report.noTips !== true).reduce((sum, report) => sum
                + (Number(report.ccTips) || 0)
                + (Number(report.cashTips) || 0)
                + (Number(report.autoGratuity) || 0)
                + (Number(report.tipOutReceived) || 0)
                - (Number(report.tipsPaidOut) || 0), 0));
        }

        return round(
            (Number(shift.ccTips) || 0)
            + (Number(shift.cashTips) || 0)
            + (Number(shift.autoGratuity) || 0)
            + (Number(shift.tipOutReceived) || 0)
            - (Number(shift.tipsPaidOut) || 0)
        );
    }

    function getAutoGratuity(shift) {
        if (!hasTipReport(shift)) {
            return 0;
        }

        const reports = getFinancialReports(shift, "noTips");
        if (reports) {
            return round(reports.filter((report) => report.noTips !== true)
                .reduce((sum, report) => sum + (Number(report.autoGratuity) || 0), 0));
        }
        return round(Number(shift.autoGratuity) || 0);
    }

    const SALES_FIELDS = ["foodSales", "bawSales", "liquorSales", "naBevSales", "additionalSales"];
    const TIP_FIELDS = ["ccTips", "cashTips", "autoGratuity", "tipsPaidOut", "tipOutReceived"];
    const BREAKDOWN_FIELDS = [...SALES_FIELDS, ...TIP_FIELDS];
    const REPORT_FIELDS = [...SALES_FIELDS, ...TIP_FIELDS, "noSales", "noTips"];

    function getFinancialBreakdown(shift) {
        const breakdown = {};
        BREAKDOWN_FIELDS.forEach((field) => {
            const salesField = SALES_FIELDS.includes(field);
            const covered = salesField ? hasSalesReport(shift) : hasTipReport(shift);
            const missingFlag = salesField ? "noSales" : "noTips";
            const sources = getFinancialReports(shift, missingFlag) || [shift];
            const availableSources = sources.filter((source) => source[missingFlag] !== true);
            breakdown[field] = covered
                ? round(availableSources.reduce((sum, source) => sum + (Number(source[field]) || 0), 0))
                : 0;
        });
        return breakdown;
    }

    function getDurationMinutes(shift) {
        if (!shift.clockIn || !shift.clockOut) {
            return 0;
        }

        const startMinutes = toMinutes(shift.clockIn);
        let endMinutes = toMinutes(shift.clockOut);
        if (endMinutes < startMinutes) {
            endMinutes += 24 * 60;
        }

        let breakMinutes = 0;

        if (shift.breakStart && shift.breakEnd) {
            let breakStartMinutes = toMinutes(shift.breakStart);
            let breakEndMinutes = toMinutes(shift.breakEnd);
            if (breakStartMinutes < startMinutes) {
                breakStartMinutes += 24 * 60;
            }
            if (breakEndMinutes < startMinutes) {
                breakEndMinutes += 24 * 60;
            }
            if (breakEndMinutes < breakStartMinutes) {
                breakEndMinutes += 24 * 60;
            }
            breakMinutes = Math.max(0, breakEndMinutes - breakStartMinutes);
        }

        return Math.max(0, endMinutes - startMinutes - breakMinutes);
    }

    function inferMissingReport(reports) {
        if (!reports || typeof reports !== "object") {
            return null;
        }

        if (Array.isArray(reports)) {
            return inferGenericReport(reports);
        }

        const { lunch, dinner, whole } = reports;
        const hasLunch = Boolean(lunch);
        const hasDinner = Boolean(dinner);
        const hasWhole = Boolean(whole);
        const reportCount = [hasLunch, hasDinner, hasWhole].filter(Boolean).length;

        if (reportCount !== 2) {
            return null;
        }

        function inferGenericReport(reports) {
            const whole = reports.filter((report) => report.coverage === "whole");
            const parts = reports.filter((report) => report.coverage === "part"
                && (whole.length === 0 || report.afterWhole !== true));
            if (whole.length > 1) {
                throw new Error("A shift can have only one whole-shift report.");
            }
            if (parts.length === 0 || (whole.length === 0 && parts.length < 2)) {
                return null;
            }

            const sources = [...whole, ...parts];
            const report = {};
            const inconsistentFields = [];
            for (const [missingFlag, fields] of [["noSales", SALES_FIELDS], ["noTips", TIP_FIELDS]]) {
                if (sources.some((source) => source[missingFlag] === true)) {
                    report[missingFlag] = true;
                    continue;
                }
                fields.forEach((field) => {
                    const sum = parts.reduce((total, part) => total + (Number(part[field]) || 0), 0);
                    const value = whole.length ? round((Number(whole[0][field]) || 0) - sum) : round(sum);
                    if (value < 0) {
                        inconsistentFields.push(field);
                    }
                    report[field] = value;
                });
            }
            return {
                period: whole.length ? "remainder" : "whole",
                report: inconsistentFields.length ? null : report,
                inconsistentFields,
            };
        }

        if (hasLunch && hasWhole && !hasDinner) {
            return { period: "dinner", report: subtractReports(whole, lunch) };
        }
        if (hasDinner && hasWhole && !hasLunch) {
            return { period: "lunch", report: subtractReports(whole, dinner) };
        }

        return null;
    }

    function subtractReports(wholeReport, partialReport) {
        if (!wholeReport || !partialReport) {
            return null;
        }

        const result = {};
        REPORT_FIELDS.forEach((field) => {
            const wholeVal = Number(wholeReport[field]) || 0;
            const partialVal = Number(partialReport[field]) || 0;

            if (field === "noSales" || field === "noTips") {
                result[field] = wholeReport[field] || partialReport[field];
            } else {
                result[field] = round(Math.max(0, wholeVal - partialVal));
            }
        });

        return result;
    }

    global.ShiftMath = {
        getAutoGratuity,
        getDurationMinutes,
        getFinancialBreakdown,
        getNetTips,
        getSalesTotal,
        hasReport,
        hasSalesReport,
        hasTipReport,
        inferMissingReport,
        toMinutes,
        validateBreakRange,
        validateTimePairs,
    };
})(globalThis);
