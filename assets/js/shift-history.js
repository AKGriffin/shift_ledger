(function exposeShiftHistory(global) {
    const { getNetTips, getSalesTotal } = global.ShiftMath;

    function getFilteredShifts(shifts, {
        fromDate = "",
        toDate = "",
        job = "all",
        workplace = "all",
        incomplete = "all",
        sortBy = "date-desc",
    } = {}) {
        return shifts
            .filter((shift) => (!fromDate || shift.date >= fromDate)
                && (!toDate || shift.date <= toDate)
                && (workplace === "all" || shift.workplaceId === workplace)
                && (job === "all" || shift.job === job)
                && (incomplete === "all"
                    || (incomplete === "incomplete" && shift.isIncomplete)
                    || (incomplete === "complete" && !shift.isIncomplete)))
            .sort((a, b) => {
                switch (sortBy) {
                    case "date-asc":
                        return a.date.localeCompare(b.date);
                    case "sales-desc":
                        return getSalesTotal(b) - getSalesTotal(a);
                    case "tips-desc":
                        return getNetTips(b) - getNetTips(a);
                    case "date-desc":
                    default:
                        return b.date.localeCompare(a.date);
                }
            });
    }

    global.ShiftHistory = Object.freeze({ getFilteredShifts });
})(globalThis);
