(function exposeShiftNormalization(global) {
    const { getFinancialBreakdown, hasSalesReport, hasTipReport } = global.ShiftMath;

    const MEAL_PERIODS = ["Lunch", "Dinner", "Double", "Other"];
    const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

    const reportAmountFields = [
        "foodSales", "bawSales", "liquorSales", "naBevSales", "additionalSales",
        "ccTips", "cashTips", "autoGratuity", "tipsPaidOut", "tipOutReceived",
    ];
    const salesAmountFields = reportAmountFields.slice(0, 5);
    const tipAmountFields = reportAmountFields.slice(5);

    function createShiftId() {
        return Date.now() + Math.random();
    }

    function getNotes(shift) {
        const notes = Array.isArray(shift.notes) ? shift.notes : [shift.notes];
        return notes
            .filter((note) => typeof note === "string")
            .map((note) => note.trim())
            .filter(Boolean);
    }

    function capabilityForField(field, capabilities) {
        if (salesAmountFields.includes(field)) {
            return capabilities.tracksSales;
        }
        if (["ccTips", "cashTips", "autoGratuity"].includes(field)) {
            return capabilities.receivesTips;
        }
        if (field === "tipsPaidOut") {
            return capabilities.tipsOut;
        }
        if (field === "tipOutReceived") {
            return capabilities.receivesTipOut;
        }
        return true;
    }

    function convertLegacyReports(reports) {
        const bothParts = Boolean(reports.lunch && reports.dinner);
        return [["lunch", "Lunch"], ["dinner", "Dinner"], ["whole", "Whole shift"]]
            .flatMap(([period, label], index) => {
                const report = reports[period];
                if (!report) return [];
                const coverage = period !== "whole" ? "part" : bothParts ? "reference" : "whole";
                return [{
                    ...report,
                    id: `generic-${index + 1}`,
                    label,
                    coverage,
                    ...(coverage === "whole" ? { strictWhole: true } : {}),
                }];
            });
    }

    function createSingleFlexibleReport(shift, existing = null, source = shift, capabilities = null) {
        const report = {
            id: existing?.id || "generic-1",
            label: existing?.label || (shift.mealPeriod === "Other" ? shift.shiftLabel || "Other" : shift.mealPeriod || "Shift"),
            coverage: existing?.coverage || "whole",
        };
        if (existing?.strictWhole === true || !existing) {
            report.strictWhole = true;
        }
        const noSales = shift.noReport === true || shift.noSales === true;
        const noTips = shift.noReport === true || shift.noTips === true;
        reportAmountFields.forEach((field) => {
            const missingReport = salesAmountFields.includes(field) ? noSales : noTips;
            if (existing && capabilities && !capabilityForField(field, capabilities)) {
                if (Object.hasOwn(existing, field)) {
                    report[field] = existing[field];
                }
                return;
            }
            if (existing && missingReport) {
                if (Object.hasOwn(existing, field)) {
                    report[field] = existing[field];
                }
                return;
            }
            if (Object.hasOwn(source, field) && Object.hasOwn(shift, field)) {
                report[field] = shift[field];
            }
        });
        if (noSales) {
            report.noSales = true;
        }
        if (noTips) {
            report.noTips = true;
        }
        return report;
    }

    function normalizeImportedShift(shift, index) {
        if (!shift || typeof shift !== "object" || Array.isArray(shift)
            || typeof shift.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(shift.date)) {
            throw new Error(`Backup shift ${index + 1} is missing a valid date.`);
        }
        if (Object.hasOwn(shift, "workedPeriods")
            && (!Array.isArray(shift.workedPeriods)
                || !shift.workedPeriods.every((label) => typeof label === "string" && label.trim()))) {
            throw new Error(`Backup shift ${index + 1} has invalid worked periods.`);
        }

        // For backward compatibility: old backups require these fields
        // New backups might have incomplete shifts (date only)
        const isFromOldBackup = !Object.hasOwn(shift, "isIncomplete");
        const isIncomplete = !isFromOldBackup && shift.isIncomplete === true;

        if (isFromOldBackup) {
            // Old backup - strict validation
            if (!MEAL_PERIODS.includes(shift.mealPeriod) || typeof shift.job !== "string"
                || !TIME_PATTERN.test(shift.clockIn) || !TIME_PATTERN.test(shift.clockOut)) {
                throw new Error(`Backup shift ${index + 1} is missing valid required fields.`);
            }
        }
        // New backup with partial shift - only validate what's provided
        // mealPeriod, job, clockIn, clockOut are all optional for incomplete shifts

        for (const field of ["breakStart", "breakEnd"]) {
            if (shift[field] !== undefined && shift[field] !== "" && !TIME_PATTERN.test(shift[field])) {
                throw new Error(`Backup shift ${index + 1} has an invalid ${field} time.`);
            }
            if (shift.shiftLabel !== undefined && typeof shift.shiftLabel !== "string") {
                throw new Error(`Backup shift ${index + 1} has an invalid shift label.`);
            }
        }

        const amountFields = reportAmountFields;
        const normalized = {
            ...shift,
            id: typeof shift.id === "number" && Number.isFinite(shift.id) ? shift.id : createShiftId(),
        };
        amountFields.forEach((field) => {
            if (!Object.hasOwn(shift, field)) {
                normalized[field] = 0;
                return;
            }
            if (shift[field] === "") {
                normalized[field] = "";
                return;
            }
            const amount = Number(shift[field] ?? 0);
            if (!Number.isFinite(amount) || amount < 0) {
                throw new Error(`Backup shift ${index + 1} has an invalid ${field} amount.`);
            }
            normalized[field] = amount;
        });

        if (Object.hasOwn(shift, "reports")) {
            if (Array.isArray(shift.reports)) {
                const ids = new Set();
                let wholeCount = 0;
                normalized.reports = shift.reports.map((report) => {
                    if (!report || typeof report !== "object" || Array.isArray(report)
                        || typeof report.id !== "string" || !/^generic-\d+(?:\.\d+)?$/.test(report.id)
                        || ids.has(report.id) || typeof report.label !== "string"
                        || !["part", "whole", "reference"].includes(report.coverage)
                        || (report.strictWhole !== undefined && typeof report.strictWhole !== "boolean")
                        || (report.afterWhole !== undefined && typeof report.afterWhole !== "boolean")
                        || (report.afterWhole === true && report.coverage !== "part")
                        || (report.strictWhole === true && report.coverage !== "whole")) {
                        throw new Error(`Backup shift ${index + 1} has invalid flexible report data.`);
                    }
                    ids.add(report.id);
                    if (report.coverage === "whole") wholeCount += 1;
                    const normalizedReport = { id: report.id, label: report.label, coverage: report.coverage };
                    if (report.strictWhole === true) normalizedReport.strictWhole = true;
                    if (report.afterWhole === true) normalizedReport.afterWhole = true;
                    reportAmountFields.forEach((field) => {
                        if (!Object.hasOwn(report, field)) {
                            return;
                        }
                        if (report[field] === "") {
                            normalizedReport[field] = "";
                            return;
                        }
                        const amount = Number(report[field] ?? 0);
                        if (!Number.isFinite(amount) || amount < 0) {
                            throw new Error(`Backup shift ${index + 1} has an invalid report ${field} amount.`);
                        }
                        normalizedReport[field] = amount;
                    });
                    if (report.noSales === true) normalizedReport.noSales = true;
                    if (report.noTips === true) normalizedReport.noTips = true;
                    return normalizedReport;
                });
                if (wholeCount > 1) {
                    throw new Error(`Backup shift ${index + 1} has multiple whole-shift reports.`);
                }
            } else {
                if (!shift.reports || typeof shift.reports !== "object") {
                    throw new Error(`Backup shift ${index + 1} has invalid report data.`);
                }
                const reports = {};
                for (const [period, report] of Object.entries(shift.reports)) {
                    if (!["lunch", "dinner", "whole"].includes(period)) {
                        throw new Error(`Backup shift ${index + 1} has an unknown report period.`);
                    }
                    if (report === null) {
                        reports[period] = null;
                        continue;
                    }
                    if (!report || typeof report !== "object" || Array.isArray(report)) {
                        throw new Error(`Backup shift ${index + 1} has invalid ${period} report data.`);
                    }
                    const normalizedReport = {};
                    reportAmountFields.forEach((field) => {
                        if (!Object.hasOwn(report, field)) {
                            return;
                        }
                        if (report[field] === "") {
                            normalizedReport[field] = "";
                            return;
                        }
                        const amount = Number(report[field] ?? 0);
                        if (!Number.isFinite(amount) || amount < 0) {
                            throw new Error(`Backup shift ${index + 1} has an invalid ${period} ${field} amount.`);
                        }
                        normalizedReport[field] = amount;
                    });
                    if (report.noSales === true) {
                        normalizedReport.noSales = true;
                    }
                    if (report.noTips === true) {
                        normalizedReport.noTips = true;
                    }
                    reports[period] = normalizedReport;
                }
                normalized.reports = convertLegacyReports(reports);
            }
        }

        normalized.notes = getNotes(shift);

        ["workplaceId", "roleId"].forEach((field) => {
            if (typeof shift[field] !== "string" || !shift[field]) {
                delete normalized[field];
            }
        });

        const single = shift.mealPeriod !== "Double";
        if (Array.isArray(normalized.reports)) {
            const reportsForTotals = { ...normalized };
            delete reportsForTotals.noReport;
            delete reportsForTotals.noSales;
            delete reportsForTotals.noTips;
            const hasSales = hasSalesReport(reportsForTotals);
            const hasTips = hasTipReport(reportsForTotals);
            const breakdown = getFinancialBreakdown(reportsForTotals);
            reportAmountFields.forEach((field) => {
                normalized[field] = breakdown[field];
            });
            delete normalized.noReport;
            delete normalized.noSales;
            delete normalized.noTips;
            if (!hasSales && !hasTips) normalized.noReport = true;
            else if (!hasSales) normalized.noSales = true;
            else if (!hasTips) normalized.noTips = true;
        }
        const noSales = single && (shift.noReport === true || shift.noSales === true);
        const noTips = single && (shift.noReport === true || shift.noTips === true);
        if (!Array.isArray(normalized.reports)) {
            delete normalized.noReport;
            delete normalized.noSales;
            delete normalized.noTips;
            if (noSales && noTips) {
                normalized.noReport = true;
            } else if (noSales) {
                normalized.noSales = true;
            } else if (noTips) {
                normalized.noTips = true;
            }
            salesAmountFields.filter(() => noSales).concat(tipAmountFields.filter(() => noTips)).forEach((field) => {
                if (normalized[field] !== "") {
                    normalized[field] = 0;
                }
            });
        }

        if (normalized.mealPeriod === "Double" && !Object.hasOwn(normalized, "reports")) {
            normalized.reports = convertLegacyReports({ whole: Object.fromEntries(
                reportAmountFields.map((field) => [field, normalized[field]])
            ) });
        } else if (single && !Array.isArray(normalized.reports)) {
            normalized.reports = [createSingleFlexibleReport(normalized, null, shift)];
        }
        return normalized;
    }

    function dedupeShiftIds(shifts) {
        const seen = new Set();
        return shifts.map((shift) => {
            let id = shift.id;
            while (seen.has(id)) {
                id = createShiftId();
            }
            seen.add(id);
            return id === shift.id ? shift : { ...shift, id };
        });
    }

    global.ShiftNormalization = Object.freeze({
        createShiftId, getNotes, normalizeImportedShift, dedupeShiftIds, capabilityForField,
        reportAmountFields, salesAmountFields, tipAmountFields,
    });
})(globalThis);
