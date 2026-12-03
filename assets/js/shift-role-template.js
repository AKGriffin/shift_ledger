(function exposeShiftRoleTemplate(global) {
    function getPrefill(template, current) {
        const updates = {};
        [
            ["clockIn", template.useTimes === false ? "" : template.clockIn],
            ["clockOut", template.useTimes === false ? "" : template.clockOut],
            ["breakStart", template.useBreak === false ? "" : template.breakStart],
            ["breakEnd", template.useBreak === false ? "" : template.breakEnd],
            ["mealPeriod", template.mealPeriod],
        ].forEach(([field, value]) => {
            if (value && !current[field]) {
                updates[field] = value;
            }
        });
        return updates;
    }

    global.ShiftRoleTemplate = Object.freeze({ getPrefill });
})(globalThis);
