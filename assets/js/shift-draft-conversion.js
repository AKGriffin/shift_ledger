(function exposeShiftDraftConversion(global) {
    const { reportAmountFields } = global.ShiftNormalization;

    function prepare(draft, reportPeriods) {
        const values = { ...draft.values };
        const legacyMode = values["id:shift-use-flexible-reports"] === false
            || (!Object.hasOwn(values, "id:shift-use-flexible-reports")
                && reportPeriods.some(([period]) => values[`report:${period}:enabled`] === true));
        if (legacyMode) {
            Object.keys(values).filter((key) => key.startsWith("report:generic-")).forEach((key) => delete values[key]);
            const enabled = Object.fromEntries(reportPeriods.map(([period]) => [
                period, values[`report:${period}:enabled`] === true,
            ]));
            reportPeriods.forEach(([period, label], index) => {
                if (!enabled[period]) return;
                const prefix = `report:generic-${index + 1}:`;
                values[`${prefix}label`] = label === "Whole" ? "Whole shift" : label;
                values[`${prefix}coverage`] = period === "whole"
                    ? (enabled.lunch && enabled.dinner ? "reference" : "whole") : "part";
                if (period === "whole" && !(enabled.lunch && enabled.dinner)) {
                    values[`${prefix}strictWhole`] = true;
                }
                reportAmountFields.forEach((field) => {
                    const oldKey = `report:${period}:${field}`;
                    if (Object.hasOwn(values, oldKey)) values[`${prefix}${field}`] = values[oldKey];
                });
            });
        }

        const reportIds = [...new Set(Object.keys(values)
            .map((key) => /^report:(generic-[^:]+):/.exec(key)?.[1])
            .filter(Boolean))];
        const workedPeriodIds = Array.isArray(draft.workedPeriodIds)
            ? draft.workedPeriodIds
            : [
                ...(Object.hasOwn(values, "id:shift-other-label") ? ["worked-period-1"] : []),
                ...Object.keys(values).map((key) => /^id:(worked-period-\d+)$/.exec(key)?.[1]).filter(Boolean),
            ];
        const legacyMealPeriod = values["id:shift-meal-period"];
        const hasLegacySingleFields = Object.keys(values).some((key) => (
            /^id:shift-(?:food-sales|baw-sales|liquor-sales|na-sales|additional-sales|cc-tips|cash-tips|auto-gratuity|tip-out-paid|tip-out-received|no-sales-report|no-tips-report|has-sales-report-no|has-tips-report-no)$/.test(key)
        ));
        const restoringLegacySingle = reportIds.length === 0
            && hasLegacySingleFields
            && legacyMealPeriod !== "Double";
        if (restoringLegacySingle) {
            reportIds.push("generic-1");
        }
        return { values, reportIds, workedPeriodIds, legacyMealPeriod, restoringLegacySingle };
    }

    function legacySingleReport(values, legacyMealPeriod, workedPeriod) {
        const legacyFields = {
            foodSales: "shift-food-sales",
            bawSales: "shift-baw-sales",
            liquorSales: "shift-liquor-sales",
            naBevSales: "shift-na-sales",
            additionalSales: "shift-additional-sales",
            ccTips: "shift-cc-tips",
            cashTips: "shift-cash-tips",
            autoGratuity: "shift-auto-gratuity",
            tipsPaidOut: "shift-tip-out-paid",
            tipOutReceived: "shift-tip-out-received",
        };
        const report = {
            label: workedPeriod.trim()
                || (legacyMealPeriod === "Other" ? values["id:shift-other-label"] || "" : legacyMealPeriod || ""),
            coverage: "whole",
            strictWhole: true,
        };
        Object.entries(legacyFields).forEach(([field, id]) => {
            if (typeof values[`id:${id}`] === "string") {
                report[field] = values[`id:${id}`];
            }
        });
        report.noSales = values["id:shift-no-sales-report"] === true
            || values["id:shift-has-sales-report-no"] === true;
        report.noTips = values["id:shift-no-tips-report"] === true
            || values["id:shift-has-tips-report-no"] === true;
        return report;
    }

    global.ShiftDraftConversion = Object.freeze({ prepare, legacySingleReport });
})(globalThis);
