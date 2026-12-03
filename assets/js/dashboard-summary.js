(function exposeDashboardSummary(global) {
    const { getDurationMinutes, getNetTips, getSalesTotal } = global.ShiftMath;

    function toLocalDateString(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function getPeriodRanges(today, weekStartsOn) {
        const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const firstDay = weekStartsOn === "sunday" ? 0 : 1;
        const daysSinceWeekStart = (weekStart.getDay() - firstDay + 7) % 7;
        weekStart.setDate(weekStart.getDate() - daysSinceWeekStart);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        return {
            week: { from: toLocalDateString(weekStart), to: toLocalDateString(weekEnd) },
            month: { from: toLocalDateString(monthStart), to: toLocalDateString(monthEnd) },
        };
    }

    function summarizeShifts(shifts, { from, to } = {}) {
        const complete = shifts.filter((shift) => !shift.isIncomplete
            && (!from || shift.date >= from)
            && (!to || shift.date <= to));
        return {
            shifts: complete.length,
            hours: complete.reduce((sum, shift) => sum + getDurationMinutes(shift), 0),
            sales: complete.reduce((sum, shift) => sum + getSalesTotal(shift), 0),
            tips: complete.reduce((sum, shift) => sum + getNetTips(shift), 0),
        };
    }

    global.DashboardSummary = Object.freeze({ getPeriodRanges, summarizeShifts, toLocalDateString });
})(globalThis);
