(function exposeShiftReportSerialization(global) {
    const { capabilityForField, reportAmountFields } = global.ShiftNormalization;

    function serialize(input, { capabilities, existing }) {
        const report = {
            id: input.id,
            label: input.label.trim(),
            coverage: input.coverage,
        };
        if (report.coverage === "whole" && input.strictWhole) {
            report.strictWhole = true;
        }
        if (report.coverage === "part" && input.afterWhole) {
            report.afterWhole = true;
        }
        reportAmountFields.forEach((field) => {
            const value = input.amounts[field];
            if (!capabilityForField(field, capabilities)) {
                if (existing && Object.hasOwn(existing, field)) {
                    report[field] = existing[field];
                }
            } else if (existing && value === "" && !Object.hasOwn(existing, field)) {
                return;
            } else if (existing && value === "" && existing[field] === "") {
                report[field] = "";
            } else {
                const parsed = Number.parseFloat(value);
                report[field] = Number.isFinite(parsed) ? parsed : 0;
            }
        });
        const noSales = capabilities.tracksSales
            ? input.noSales : existing ? existing.noSales === true : true;
        const hasTipFields = capabilities.receivesTips || capabilities.tipsOut || capabilities.receivesTipOut;
        const noTips = hasTipFields
            ? input.noTips : existing ? existing.noTips === true : true;
        if (noSales || (existing && Object.hasOwn(existing, "noSales"))) {
            report.noSales = noSales;
        }
        if (noTips || (existing && Object.hasOwn(existing, "noTips"))) {
            report.noTips = noTips;
        }
        return report;
    }

    function selectCoverage(reports, selectedIndex, coverage) {
        if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= reports.length) {
            throw new RangeError("Selected report index is out of range.");
        }
        if (!["part", "whole", "reference"].includes(coverage)) {
            throw new RangeError("Invalid report coverage.");
        }
        return reports.map((report, index) => {
            if (index === selectedIndex) {
                const selected = { ...report, coverage };
                if (coverage === "part") {
                    selected.afterWhole = reports.some((other, otherIndex) =>
                        otherIndex !== selectedIndex && other.coverage === "whole");
                } else if (coverage === "whole") {
                    selected.afterWhole = false;
                }
                return selected;
            }
            if (coverage !== "whole") return { ...report };
            const other = { ...report, afterWhole: false };
            if (other.coverage === "whole") {
                other.coverage = "reference";
                other.strictWhole = false;
            }
            return other;
        });
    }

    global.ShiftReportSerialization = Object.freeze({ serialize, selectCoverage });
})(globalThis);
