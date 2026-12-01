(function exposeShiftReportSteps(global) {
    function getSteps({ capabilities, noSales, noTips }) {
        const steps = [
            { field: "label", kind: "label" },
            { field: "coverage", kind: "coverage" },
        ];
        if (capabilities.tracksSales) {
            steps.push({ field: "no-sales", kind: "sales-availability" });
            if (!noSales) {
                ["baw-sales", "food-sales", "liquor-sales", "na-sales", "additional-sales"]
                    .forEach((field) => steps.push({ field, kind: "sales-amount" }));
            }
        }
        if (capabilities.receivesTips || capabilities.tipsOut || capabilities.receivesTipOut) {
            steps.push({ field: "no-tips", kind: "tips-availability" });
            if (!noTips) {
                [
                    ["cc-tips", capabilities.receivesTips], ["cash-tips", capabilities.receivesTips],
                    ["auto-gratuity", capabilities.receivesTips], ["tips-paid-out", capabilities.tipsOut],
                    ["tip-out-received", capabilities.receivesTipOut],
                ].filter(([, enabled]) => enabled)
                    .forEach(([field]) => steps.push({ field, kind: "tips-amount" }));
            }
        }
        return steps;
    }

    global.ShiftReportSteps = Object.freeze({ getSteps });
})(globalThis);
