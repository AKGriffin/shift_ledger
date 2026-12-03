(function exposeShiftRecord(global) {
    const { getFinancialBreakdown, hasSalesReport, hasTipReport } = global.ShiftMath;
    const { capabilityForField, reportAmountFields } = global.ShiftNormalization;
    const { getIncompleteFields } = global.ShiftValidation;

    function getMealPeriodCompatibilityValue(periods) {
        if (periods.length > 1) return "Double";
        if (!periods.length) return "";
        return ["Lunch", "Dinner"].includes(periods[0]) ? periods[0] : "Other";
    }

    function create(input, { editing, workplaceMode, workplace, roleMatch, legacyRoleSelected, capabilities }) {
        const { workedPeriods } = input;
        const legacyDouble = editing?.mealPeriod === "Double" && !Array.isArray(editing.workedPeriods);
        const preserveLegacyDouble = legacyDouble || editing?.legacyDoubleDesignation === true;
        const mealPeriod = preserveLegacyDouble
            ? "Double"
            : input.mealPeriod === "Double" && !workedPeriods.length
                ? "Double"
                : getMealPeriodCompatibilityValue(workedPeriods);
        const shift = {
            ...(editing || {}),
            id: input.id,
            date: input.date.trim(),
            mealPeriod,
            workedPeriods,
            ...(preserveLegacyDouble ? { legacyDoubleDesignation: true } : {}),
            job: input.job,
            clockIn: input.clockIn,
            clockOut: input.clockOut,
            breakStart: input.breakStart,
            breakEnd: input.breakEnd,
            notes: input.notes,
        };
        if (workedPeriods.length === 1 && mealPeriod === "Other") {
            shift.shiftLabel = workedPeriods[0];
        } else if (!preserveLegacyDouble) {
            delete shift.shiftLabel;
        }

        delete shift.workplaceId;
        delete shift.roleId;
        if (workplaceMode) {
            if (roleMatch) {
                shift.workplaceId = roleMatch.workplace.id;
                shift.roleId = roleMatch.role.id;
                shift.job = editing?.roleId === roleMatch.role.id ? editing.job : roleMatch.role.name;
            } else {
                if (workplace) {
                    shift.workplaceId = workplace.id;
                }
                shift.job = legacyRoleSelected && editing ? editing.job : "";
            }
        }

        shift.reports = input.reports;
        const breakdown = getFinancialBreakdown({ ...shift, noReport: false, noSales: false, noTips: false });
        reportAmountFields.forEach((field) => {
            shift[field] = capabilityForField(field, capabilities)
                ? breakdown[field]
                : editing && Object.hasOwn(editing, field) ? editing[field] : "";
        });
        delete shift.noReport;
        delete shift.noSales;
        delete shift.noTips;
        const hasSales = hasSalesReport(shift);
        const hasTips = hasTipReport(shift);
        if (!hasSales && !hasTips) {
            shift.noReport = true;
        } else if (!hasSales) {
            shift.noSales = true;
        } else if (!hasTips) {
            shift.noTips = true;
        }
        shift.isIncomplete = getIncompleteFields(shift, workplaceMode).length > 0;
        return shift;
    }

    global.ShiftRecord = Object.freeze({ create });
})(globalThis);
