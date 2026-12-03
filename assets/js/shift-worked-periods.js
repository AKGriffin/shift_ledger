(function exposeShiftWorkedPeriods(global) {
    function getValues(values, mealPeriod, shiftLabel) {
        const labels = values.map((value) => value.trim()).filter(Boolean);
        if (labels.length) return labels;
        if (mealPeriod === "Double") return [];
        if (mealPeriod === "Other") {
            const label = shiftLabel.trim();
            return label ? [label] : [];
        }
        return ["Lunch", "Dinner"].includes(mealPeriod) ? [mealPeriod] : [];
    }

    function getSuggestions(shifts, workplace) {
        const defaults = ["Lunch", "Dinner", "Brunch", "Overnight", "Late night", "Catering", "Event"];
        const used = shifts.map((shift) => shift.shiftLabel)
            .filter((label) => typeof label === "string" && label.trim());
        const seen = new Set();
        return [...used, ...(workplace?.labelSuggestions || []), ...defaults].filter((label) => {
            const key = label.trim().toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    global.ShiftWorkedPeriods = Object.freeze({ getValues, getSuggestions });
})(globalThis);
