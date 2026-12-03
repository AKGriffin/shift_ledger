(function exposeShiftPresentation(global) {
    const { hasSalesReport, hasTipReport, toMinutes } = global.ShiftMath;

    function getWorkedPeriodLabels(shift) {
        if (Array.isArray(shift.workedPeriods)) {
            return shift.workedPeriods.filter((label) => typeof label === "string" && label.trim())
                .map((label) => label.trim());
        }
        if (!shift.mealPeriod || shift.mealPeriod === "Double") {
            return [];
        }
        if (shift.mealPeriod === "Other") {
            return typeof shift.shiftLabel === "string" && shift.shiftLabel.trim()
                ? [shift.shiftLabel.trim()] : ["Other"];
        }
        return [shift.mealPeriod];
    }

    function getShiftLabel(shift) {
        const periods = getWorkedPeriodLabels(shift);
        if (periods.length) return periods.join(", ");
        return shift.mealPeriod === "Double" ? "Double" : shift.mealPeriod || "Shift";
    }

    function getReportStatus(shift) {
        if (Array.isArray(shift.reports)) {
            if (!shift.reports.length) {
                return "No sales or tip report";
            }
            if (shift.reports.some((report) => report.coverage !== "reference")
                && !hasSalesReport(shift) && !hasTipReport(shift)) {
                return "No sales or tip report";
            }
            const status = getDoubleReportStatus(shift);
            if (status === "Whole-shift report") {
                return "";
            }
            return status.replace(/^Whole-shift report; /, "");
        }
        if (shift.mealPeriod === "Double") {
            return getDoubleReportStatus(shift);
        }
        const hasSales = hasSalesReport(shift);
        const hasTips = hasTipReport(shift);
        if (!hasSales && !hasTips) {
            return "No sales or tip report";
        }
        if (!hasSales) {
            return "No sales report";
        }
        return hasTips ? "" : "No tip report";
    }

    function getDoubleReportStatus(shift) {
        if (!Object.hasOwn(shift, "reports")) {
            return "Whole-double report (legacy combined data)";
        }

        if (Array.isArray(shift.reports)) {
            const count = shift.reports.filter((report) => report.coverage === "part").length;
            if (!shift.reports.length) return "No sales or tip report";
            const whole = shift.reports.find((report) => report.coverage === "whole");
            if (!whole) return count
                ? `${count} separate ${count === 1 ? "report" : "reports"}`
                : "Reference reports only";
            const notes = [];
            if (whole.noSales) notes.push(hasSalesReport(shift) ? "sales from separate periods only" : "No sales report");
            if (whole.noTips) notes.push(hasTipReport(shift) ? "tips from separate periods only" : "No tip report");
            return ["Whole-shift report", ...notes].join("; ");
        }
        const reports = shift.reports || {};
        const hasLunch = Boolean(reports.lunch);
        const hasDinner = Boolean(reports.dinner);
        const hasWhole = Boolean(reports.whole);

        if (hasLunch && hasDinner) {
            return hasWhole
                ? "Lunch and dinner reports (whole-double report also saved)"
                : "Lunch and dinner reports";
        }
        if (hasWhole && hasLunch) return "Whole-double totals; lunch detail also saved";
        if (hasWhole && hasDinner) return "Whole-double totals; dinner detail also saved";
        if (hasWhole) return "Whole-double report";
        if (hasLunch) return "Partial report: lunch only";
        if (hasDinner) return "Partial report: dinner only";
        return "No sales or tip reports";
    }

    function formatReportFieldName(field) {
        return field.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
    }

    function isOvernightShift(shift) {
        return Boolean(shift.clockIn && shift.clockOut
            && toMinutes(shift.clockOut) < toMinutes(shift.clockIn));
    }

    function isOvernightBreak(shift) {
        return Boolean(shift.breakStart && shift.breakEnd
            && toMinutes(shift.breakEnd) < toMinutes(shift.breakStart));
    }

    global.ShiftPresentation = Object.freeze({
        formatReportFieldName, getReportStatus, getShiftLabel, getWorkedPeriodLabels,
        isOvernightBreak, isOvernightShift,
    });
})(globalThis);
