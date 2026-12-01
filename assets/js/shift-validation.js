(function exposeShiftValidation(global) {
    const { validateBreakRange, validateTimePairs } = global.ShiftMath;

    function hasWorkedPeriodOrLegacyDouble(shift) {
        if (Array.isArray(shift.workedPeriods)) {
            return shift.workedPeriods.some((label) => typeof label === "string" && label.trim())
                || (shift.mealPeriod === "Double" && shift.workedPeriods.length === 0);
        }
        return Boolean(shift.mealPeriod);
    }

    function getIncompleteFields(shift, workplaceMode) {
        const missing = [];

        if (workplaceMode && (shift.workplaceId || shift.roleId || !shift.job)) {
            if (!shift.workplaceId) missing.push("Workplace");
            if (!shift.roleId) missing.push("Role");
        } else if (!shift.job) {
            missing.push("Job");
        }

        if (!hasWorkedPeriodOrLegacyDouble(shift)) missing.push("Worked period");
        if (!shift.clockIn) missing.push("Clock in");
        if (!shift.clockOut) missing.push("Clock out");

        if (shift.breakStart && !shift.breakEnd) missing.push("Break end");
        if (shift.breakEnd && !shift.breakStart) missing.push("Break start");

        return missing;
    }

    function validatePartialShiftData(shift) {
        const issues = validateTimePairs(shift);
        if (shift.clockIn && shift.clockOut && shift.breakStart && shift.breakEnd) {
            issues.push(...validateBreakRange(shift));
        }
        return issues;
    }

    global.ShiftValidation = Object.freeze({
        getIncompleteFields, hasWorkedPeriodOrLegacyDouble, validatePartialShiftData,
    });
})(globalThis);
