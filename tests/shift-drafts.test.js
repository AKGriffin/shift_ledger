import { describe, expect, test } from "./assert.js";
import { makeShift, SHIFT_DRAFT_STORAGE_KEY, withApp } from "./app-harness.js";

function createDraft(harness, date = "2026-10-28") {
    harness.openView("new-shift", { entryMode: "manual" });
    const dateField = harness.element("#shift-date");
    dateField.value = date;
    harness.fire(dateField, "input");
}

function reopenDraft(harness) {
    harness.openView("previous-shifts");
    harness.openView("new-shift", { entryMode: null });
}

describe("Unfinished shift drafts", () => {
    test("restores flexible report labels, coverage, and amounts", () => withApp((harness) => {
        createDraft(harness);
        harness.change("#shift-meal-period", "Double");
        harness.element("#add-flexible-report").click();
        const node = harness.element("#flexible-report-list").firstElementChild;
        const label = node.querySelector('[data-report-field="label"]');
        label.value = "Overnight";
        harness.fire(label, "input");
        const coverage = node.querySelector('[data-report-field="coverage"]');
        coverage.value = "whole";
        harness.fire(coverage, "change");
        const amount = node.querySelector('[data-report-field="ccTips"]');
        amount.value = "45.50";
        harness.fire(amount, "input");
        reopenDraft(harness);
        const restored = harness.element("#flexible-report-list").firstElementChild;
        expect(restored.querySelector('[data-report-field="label"]').value).toBe("Overnight");
        expect(restored.querySelector('[data-report-field="coverage"]').value).toBe("whole");
        expect(restored.querySelector('[data-report-field="ccTips"]').value).toBe("45.50");
    }));

    test("round-trips multiple custom worked periods independently from an empty report array", () => withApp((harness) => {
        createDraft(harness);
        const first = harness.element("#shift-other-label");
        first.value = "Private event";
        harness.fire(first, "input");
        harness.element("#add-worked-period").click();
        const second = harness.element("#worked-period-list").lastElementChild.querySelector("[data-worked-period]");
        second.value = "Overnight";
        harness.fire(second, "input");

        reopenDraft(harness);
        expect(harness.elements("#worked-period-list [data-worked-period]").map((input) => input.value))
            .toEqual(["Private event", "Overnight"]);
        expect(harness.element("#flexible-report-list").children).toHaveLength(0);
    }));

    test("resumes a version-one single-shift draft into one flexible whole report", () => withApp((harness) => {
        const draft = {
            version: 1,
            mode: "manual",
            values: {
                "id:shift-date": "2026-10-28",
                "id:shift-meal-period": "Dinner",
                "id:shift-other-label": "",
                "id:shift-food-sales": "125.50",
                "id:shift-cc-tips": "40",
                "id:shift-no-sales-report": false,
                "id:shift-no-tips-report": false,
            },
            notes: [],
            step: { id: "", index: 0, review: false },
        };
        localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
        reopenDraft(harness);
        const report = harness.element("#flexible-report-list").firstElementChild;
        expect(harness.element("#shift-other-label").value).toBe("Dinner");
        expect(report.querySelector('[data-report-field="coverage"]').value).toBe("whole");
        expect(report.querySelector('[data-report-field="foodSales"]').value).toBe("125.50");
        expect(report.querySelector('[data-report-field="ccTips"]').value).toBe("40");
    }));

    test("restores legacy missing-report flags and zero amounts without rewriting the draft", () => withApp((harness) => {
        const draft = JSON.stringify({
            version: 1,
            mode: "manual",
            values: {
                "id:shift-meal-period": "Other",
                "id:shift-other-label": "Late shift",
                "id:shift-food-sales": "0",
                "id:shift-cc-tips": "0",
                "id:shift-no-sales-report": true,
                "id:shift-has-tips-report-no": true,
            },
            notes: [],
            step: { id: "", index: 0, review: false },
        });
        harness.win.localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, draft);
        reopenDraft(harness);
        const report = harness.element("#flexible-report-list").firstElementChild;
        expect(report.querySelector('[data-report-field="label"]').value).toBe("Late shift");
        expect(report.querySelector('[data-report-field="foodSales"]').value).toBe("0");
        expect(report.querySelector('[data-report-field="ccTips"]').value).toBe("0");
        expect(report.querySelector('[data-report-field="noSales"]').checked).toBe(true);
        expect(report.querySelector('[data-report-field="noTips"]').checked).toBe(true);
        expect(harness.win.localStorage.getItem(SHIFT_DRAFT_STORAGE_KEY)).toBe(draft);
    }));

    test("autosaves entry separately from saved shifts", () => withApp(({ savedDraft, savedShifts, element, fire, openView }) => {
        openView("new-shift", { entryMode: "manual" });
        const dateField = element("#shift-date");
        dateField.value = "2026-10-28";
        fire(dateField, "input");

        expect(savedDraft().version).toBe(1);
        expect(savedDraft().mode).toBe("manual");
        expect(savedDraft().values["id:shift-date"]).toBe("2026-10-28");
        expect(savedShifts()).toHaveLength(0);
    }));

    test("does not warn before reload when the new-shift draft is safely stored", () => withApp((harness) => {
        createDraft(harness);
        const event = new harness.win.Event("beforeunload", { cancelable: true });
        harness.win.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(false);
    }));

    test("automatically resumes saved form values when returning to shift entry", () => withApp((harness) => {
        createDraft(harness);
        reopenDraft(harness);

        expect(harness.element("#shift-draft-dialog").open).toBe(false);
        expect(harness.doc.querySelector("#entry-mode-chooser")).toBe(null);
        expect(harness.element("#shift-date").value).toBe("2026-10-28");
        expect(harness.savedDraft().values["id:shift-date"]).toBe("2026-10-28");
    }));

    test("canceling a resumed draft discards it and starts the next shift empty", () => withApp(async (harness) => {
        createDraft(harness);
        reopenDraft(harness);
        harness.element("#cancel-form").click();
        await harness.respondToConfirmDialog();
        await Promise.resolve();

        expect(harness.savedDraft()).toBeNull();
        harness.openView("new-shift", { entryMode: "guided" });
        expect(harness.element("#guided-progress").textContent).toContain("Step 1");
        expect(harness.element("#shift-date").value).toBe("");
    }));

    test("Not now keeps an unreadable draft and returns to the previous view", () => withApp({ expectConsoleErrors: true }, (harness) => {
        harness.win.localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, "{");
        harness.openView("previous-shifts");
        harness.openView("new-shift", { entryMode: "guided" });
        expect(harness.element("#shift-draft-dialog").open).toBe(true);
        harness.element("#dismiss-shift-draft").click();

        expect(harness.element("#previous-shifts").hidden).toBe(false);
        expect(harness.win.localStorage.getItem(SHIFT_DRAFT_STORAGE_KEY)).toBe("{");
        expect(harness.consoleErrors).toHaveLength(1);
    }));

    test("successful shift save clears its draft", () => withApp((harness) => {
        createDraft(harness);
        harness.fillForm({
            mealPeriod: "Dinner",
            job: "Server",
            clockIn: "16:00",
            clockOut: "22:00",
        });
        harness.fire(harness.element("#shift-clock-out"), "input");
        harness.submitForm();

        expect(harness.savedShifts()).toHaveLength(1);
        expect(harness.savedDraft()).toBeNull();
    }));

    test("canceling an edit does not remove a separate new-shift draft", () => withApp(
        { shifts: [makeShift()] },
        async (harness) => {
            harness.win.localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, JSON.stringify({
                version: 1,
                mode: "manual",
                values: { "id:shift-date": "2026-10-28" },
                notes: [],
                step: { id: "", index: 0, review: false },
            }));
            harness.openView("previous-shifts");
            harness.element(".edit-shift").click();
            harness.element("#cancel-form").click();
            harness.element("#confirm-ok").click();
            await Promise.resolve();

            expect(harness.savedDraft().values["id:shift-date"]).toBe("2026-10-28");
        },
    ));

    test("converts legacy double-report drafts without losing amounts", () => withApp((harness) => {
        harness.win.localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, JSON.stringify({
            version: 1,
            mode: "manual",
            values: {
                "id:shift-meal-period": "Double",
                "id:shift-use-flexible-reports": false,
                "report:lunch:enabled": true,
                "report:lunch:foodSales": "123.45",
                "report:whole:enabled": true,
                "report:whole:foodSales": "300",
            },
            notes: [],
            step: { id: "", index: 0, review: false },
        }));
        harness.openView("new-shift", { entryMode: null });
        const [lunch, whole] = harness.element("#flexible-report-list").children;
        expect(lunch.querySelector('[data-report-field="label"]').value).toBe("Lunch");
        expect(lunch.querySelector('[data-report-field="foodSales"]').value).toBe("123.45");
        expect(whole.querySelector('[data-report-field="coverage"]').value).toBe("whole");
        expect(whole.querySelector('[data-report-field="strictWhole"]').checked).toBe(true);
        expect(whole.querySelector('[data-report-field="foodSales"]').value).toBe("300");
    }));

    test("unreadable drafts can be explicitly discarded", () => withApp({ expectConsoleErrors: true }, (harness) => {
        harness.win.localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, "{");
        harness.openView("new-shift", { entryMode: null });

        expect(harness.element("#resume-shift-draft").disabled).toBe(true);
        expect(harness.element("#shift-draft-dialog").open).toBe(true);
        harness.element("#discard-shift-draft").click();

        expect(harness.savedDraft()).toBeNull();
        expect(harness.consoleErrors).toHaveLength(1);
    }));
});
