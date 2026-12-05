(function exposeShiftCsv(global) {
    const { getDurationMinutes, getNetTips, getSalesTotal, hasSalesReport, hasTipReport } = global.ShiftMath;
    const { getNotes, reportAmountFields } = global.ShiftNormalization;
    const { formatReportFieldName, getReportStatus, getWorkedPeriodLabels, isOvernightBreak, isOvernightShift } = global.ShiftPresentation;

    function getCsvReports(shift, reportPeriods) {
        if (Array.isArray(shift.reports)) {
            return Object.fromEntries(reportPeriods.map(([period]) => {
                const labels = period === "whole" ? ["whole", "whole shift"] : [period];
                const matches = shift.reports.filter((report) => labels.includes(report.label.trim().toLowerCase()));
                return [period, matches.length === 1 ? matches[0] : null];
            }));
        }
        if (shift.mealPeriod === "Double" && !Object.hasOwn(shift, "reports")) {
            return { lunch: null, dinner: null, whole: Object.fromEntries(
                reportAmountFields.map((field) => [field, Number(shift[field]) || 0])
            ) };
        }
        return shift.reports || {};
    }

    function escapeCsvValue(value) {
        let text = value === null || value === undefined ? "" : String(value);
        if (/^[\s]*[=+\-@]/.test(text)) {
            text = `'${text}`;
        }
        return `"${text.replace(/"/g, '""')}"`;
    }

    function serialize(shifts, { reportPeriods, getWorkplaceName }) {
        const headers = [
            "Date", "Meal period", "Job", "Workplace", "Clock in", "Clock out", "Break start", "Break end",
            "Hours worked", "Food sales", "Beer and wine sales", "Liquor sales", "NA beverage sales",
            "Additional sales", "Total sales", "CC tips", "Cash tips", "Auto-gratuity", "Tips paid out",
            "Tip out received", "Net tips", "Report coverage",
            ...reportPeriods.flatMap(([, label]) => reportAmountFields.map((field) => `${label} ${formatReportFieldName(field)}`)),
            "Notes",
            "Shift label", "Worked periods (JSON)", "Flexible reports (JSON)",
        ];
        const rows = shifts.map((shift) => {
            const isDouble = shift.mealPeriod === "Double";
            const reports = getCsvReports(shift, reportPeriods);
            return [
                shift.date,
                shift.mealPeriod,
                shift.job,
                getWorkplaceName(shift.workplaceId),
                shift.clockIn,
                `${shift.clockOut}${isOvernightShift(shift) ? " (+1 day)" : ""}`,
                shift.breakStart,
                `${shift.breakEnd}${isOvernightBreak(shift) ? " (+1 day)" : ""}`,
                (getDurationMinutes(shift) / 60).toFixed(2),
                ...(isDouble ? Array(5).fill("") : [
                    shift.foodSales, shift.bawSales, shift.liquorSales, shift.naBevSales, shift.additionalSales,
                ]),
                hasSalesReport(shift) ? getSalesTotal(shift) : "",
                ...(isDouble ? Array(5).fill("") : [
                    shift.ccTips, shift.cashTips, Number(shift.autoGratuity) || 0, shift.tipsPaidOut, shift.tipOutReceived,
                ]),
                hasTipReport(shift) ? getNetTips(shift) : "",
                getReportStatus(shift),
                ...reportPeriods.flatMap(([period]) => reportAmountFields.map((field) => (
                    reports[period] ? reports[period][field] : ""
                ))),
                getNotes(shift).join(" | "),
                shift.shiftLabel || "",
                JSON.stringify(getWorkedPeriodLabels(shift)),
                Array.isArray(shift.reports) ? JSON.stringify(shift.reports) : "",
            ];
        });
        return [headers, ...rows]
            .map((row) => row.map(escapeCsvValue).join(","))
            .join("\r\n");
    }

    function getFilename(shifts, today) {
        const dates = shifts.map((shift) => shift.date).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
        const dateRange = dates.length === 0
            ? today
            : dates[0] === dates[dates.length - 1]
                ? dates[0]
                : `${dates[0]}-to-${dates[dates.length - 1]}`;
        const jobs = [...new Set(shifts.map((shift) => String(shift.job || "").trim()).filter(Boolean))];
        const job = jobs.length === 1
            ? jobs[0].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
            : "";

        return `shift-ledger-shifts-${dateRange}${job ? `-${job}` : ""}.csv`;
    }

    global.ShiftCsv = Object.freeze({ getFilename, serialize });
})(globalThis);
