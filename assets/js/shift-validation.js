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

    function validateShift(shift, context) {
        const issues = [];

        if (!shift.date) {
            return [{ field: "date", message: "Date is required." }];
        }

        if (context.allowPartial && getIncompleteFields(shift, context.workplaceMode).length > 0) {
            return validatePartialShiftData(shift);
        }

        if (context.workplaceMode && !context.legacyEdit) {
            if (!context.workplace || context.workplace.archived) {
                return [{ field: "workplace", message: "Choose a workplace." }];
            }
            if (context.hasActiveRoles && context.roleWorkplaceId !== context.workplace.id) {
                return [{ field: "role", message: "Choose a role for this workplace." }];
            }
        } else if (!shift.job) {
            return [{ field: "job", message: "Job is required." }];
        }

        if (!hasWorkedPeriodOrLegacyDouble(shift)) {
            issues.push({ field: "workedPeriods", message: "Add at least one worked period." });
        }
        if (!shift.clockIn) issues.push({ field: "clockIn", message: "Clock in is required." });
        if (!shift.clockOut) issues.push({ field: "clockOut", message: "Clock out is required." });

        issues.push(...validateTimePairs(shift));
        if (context.guided && !context.breakAnswer) {
            issues.push({ field: "hadBreak", message: "Choose whether you had a break." });
        }
        if (context.requireSalesAnswer && !context.salesAnswer) {
            issues.push({ field: "salesReport", message: "Choose whether you have a sales report." });
        }
        if (context.requireTipsAnswer && !context.tipsAnswer) {
            issues.push({ field: "tipsReport", message: "Choose whether you have a tips report." });
        }
        if (context.breakAnswer === "yes") {
            if (!shift.breakStart) {
                issues.push({ field: "breakStart", message: "Break start is required when you had a break." });
            }
            if (!shift.breakEnd) {
                issues.push({ field: "breakEnd", message: "Break end is required when you had a break." });
            }
        }

        issues.push(...validateBreakRange(shift));
        return issues;
    }

    global.ShiftValidation = Object.freeze({
        getIncompleteFields, hasWorkedPeriodOrLegacyDouble, validatePartialShiftData, validateShift,
    });
})(globalThis);
