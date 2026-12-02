import { describe, expect, test } from "./assert.js";
import { SHIFT_DRAFT_STORAGE_KEY, withApp } from "./app-harness.js";

function advanceToReports(app) {
    for (let i = 0; i < 20; i += 1) {
        if (app.element("#guided-question").textContent.includes("reports do you have")) return;
        app.element("#guided-next").click();
    }
    throw new Error("Guided entry did not reach reports.");
}

describe("Guided entry flow", () => {
    test("saves the next position before focusing it", () => withApp((app) => {
        app.openView("new-shift", { entryMode: "guided" });
        const workplace = app.element("#shift-workplace");
        const focus = workplace.focus;
        const draftsAtFocus = [];
        workplace.focus = function (...args) {
            draftsAtFocus.push(app.savedDraft());
            return focus.apply(this, args);
        };

        app.element("#guided-next").click();

        expect(draftsAtFocus).toHaveLength(1);
        expect(draftsAtFocus[0].step.id).toBe("shift-workplace-card");
        expect(app.doc.activeElement).toBe(workplace);
    }));

    test("coordinator progression reveals workplace and detail steps", () => withApp((app) => {
        app.openView("new-shift", { entryMode: "guided" });

        app.element("#guided-next").click();
        expect(app.element("#shift-workplace-card").hidden).toBe(false);
        expect(app.savedDraft().progress.workplace).toBe(true);

        app.element("#guided-next").click();
        expect(app.element("#shift-details").hidden).toBe(false);
        expect(app.savedDraft().progress.details).toBe(true);
    }));

    test("skips unanswered prompts and opens edit with validation errors", () => withApp((app) => {
        app.openView("new-shift", { entryMode: "guided" });
        for (let i = 0; i < 20 && !app.element("#guided-next").hidden; i += 1) {
            app.element("#guided-next").click();
        }
        expect(app.element("#form-actions").hidden).toBe(false);
        expect(app.element("#shift-review").hidden).toBe(true);
        expect(app.element("#shift-date-error").textContent).toBe("Date is required.");
        expect(app.savedShifts()).toHaveLength(0);
    }));

    test("opens preview directly when the guided shift is valid", () => withApp(async (app) => {
        app.openView("new-shift", { entryMode: "guided" });
        for (let i = 0; i < 20 && app.element("#shift-review").hidden; i += 1) {
            const prompt = app.element("#guided-question").textContent;
            if (prompt.includes("date did")) app.fillForm({ date: "2026-10-22" });
            if (prompt.includes("worked periods")) app.fillForm({ workedPeriods: ["Dinner"] });
            if (prompt.includes("clock in")) app.fillForm({ clockIn: "16:00" });
            if (prompt.includes("shift end")) app.fillForm({ clockOut: "22:00" });
            if (prompt.includes("Did you have a break")) {
                app.element("#shift-had-break-no").checked = true;
            }
            app.element("#guided-next").click();
        }
        expect(app.element("#shift-review").hidden).toBe(false);
        expect(app.savedShifts()).toHaveLength(0);
        const loaded = new Promise((resolve) => app.frame.addEventListener("load", resolve, { once: true }));
        app.win.location.reload();
        await loaded;
        const doc = app.frame.contentDocument;
        expect(doc.querySelector("#shift-review").hidden).toBe(false);
        doc.querySelector("#edit-shift").click();
        expect(doc.querySelector("#form-actions").hidden).toBe(false);
    }));

    test("guided reports preserve values, availability, and coverage", () => withApp((app) => {
        app.openView("new-shift", { entryMode: "guided" });
        advanceToReports(app);
        app.element("#add-flexible-report").click();
        expect(app.element("#add-report-dialog").open).toBe(true);
        app.element("#add-report-label").value = "Lunch";
        app.fire(app.element("#add-report-label"), "input");
        app.element("#add-report-next").click();
        app.change("#add-report-coverage", "part");
        app.element("#add-report-next").click();
        app.element("#add-report-next").click();
        app.element("#add-report-baw-sales").value = "12.34";
        app.fire(app.element("#add-report-baw-sales"), "input");
        expect(app.savedDraft().reportEntry.values["add-report-baw-sales"]).toBe("12.34");
        for (let i = 0; i < 20 && app.element("#add-report-submit").hidden; i += 1) {
            if (app.element("#add-report-dialog-title").textContent.includes("tips numbers")) {
                app.element("#add-report-no-tips").checked = true;
                app.fire(app.element("#add-report-no-tips"), "change");
            }
            app.element("#add-report-next").click();
        }
        app.fire(app.element("#add-report-form"), "submit");
        const report = app.win.readFormValues().reports[0];
        expect(report.label).toBe("Lunch");
        expect(report.coverage).toBe("part");
        expect(report.bawSales).toBe(12.34);
        expect(report.noTips).toBe(true);
        expect(app.element("#add-report-dialog").open).toBe(false);
    }));

    test("restores an unfinished report and its current question on refresh", () => withApp(async (app) => {
        app.openView("new-shift", { entryMode: "guided" });
        advanceToReports(app);
        app.element("#add-flexible-report").click();
        app.element("#add-report-label").value = "Dinner";
        app.fire(app.element("#add-report-label"), "input");
        app.element("#add-report-next").click();
        app.element("#add-report-next").click();
        app.element("#add-report-next").click();
        app.element("#add-report-baw-sales").value = "17.50";
        app.fire(app.element("#add-report-baw-sales"), "input");
        const loaded = new Promise((resolve) => app.frame.addEventListener("load", resolve, { once: true }));
        app.win.location.reload();
        await loaded;
        const doc = app.frame.contentDocument;
        expect(doc.querySelector("#add-report-dialog").open).toBe(true);
        expect(doc.querySelector("#add-report-dialog-title").textContent).toContain("beer");
        expect(doc.querySelector("#add-report-label").value).toBe("Dinner");
        expect(doc.querySelector("#add-report-baw-sales").value).toBe("17.50");
    }));

    test("restores a guided question by id when the saved index no longer matches", () => withApp(async (app) => {
        app.openView("new-shift", { entryMode: "guided" });
        advanceToReports(app);
        const draft = app.savedDraft();
        draft.step = { id: "guided-notes-question", index: 0, review: false };
        app.win.localStorage.setItem(SHIFT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
        const loaded = new Promise((resolve) => app.frame.addEventListener("load", resolve, { once: true }));
        app.win.location.reload();
        await loaded;
        const doc = app.frame.contentDocument;
        expect(doc.querySelector("#guided-question").textContent).toContain("notes for this shift");
        expect(doc.querySelector("#guided-notes-question").classList.contains("guided-current")).toBe(true);
    }));

    test("restores the report question after skipped sales and can navigate back", () => withApp(async (app) => {
        app.openView("new-shift", { entryMode: "guided" });
        advanceToReports(app);
        app.element("#add-flexible-report").click();
        app.element("#add-report-next").click();
        app.element("#add-report-next").click();
        app.element("#add-report-no-sales").checked = true;
        app.fire(app.element("#add-report-no-sales"), "change");
        app.element("#add-report-next").click();
        app.element("#add-report-next").click();
        app.element("#add-report-cc-tips").value = "17.50";
        app.fire(app.element("#add-report-cc-tips"), "input");
        const loaded = new Promise((resolve) => app.frame.addEventListener("load", resolve, { once: true }));
        app.win.location.reload();
        await loaded;
        const doc = app.frame.contentDocument;
        expect(doc.querySelector("#add-report-dialog-title").textContent).toContain("cc tips");
        expect(doc.querySelector("#add-report-no-sales").checked).toBe(true);
        expect(doc.querySelector("#add-report-cc-tips").value).toBe("17.50");
        doc.querySelector("#add-report-back").click();
        expect(doc.querySelector("#add-report-dialog-title").textContent).toContain("tips numbers");
    }));

    test("counts later reports and replaces earlier whole-shift reports", () => withApp((app) => {
        app.openView("new-shift", { entryMode: "guided" });
        advanceToReports(app);
        const addReport = (coverage) => {
            app.element("#add-flexible-report").click();
            app.element("#add-report-next").click();
            app.change("#add-report-coverage", coverage);
            app.element("#add-report-next").click();
            app.element("#add-report-no-sales").checked = true;
            app.fire(app.element("#add-report-no-sales"), "change");
            app.element("#add-report-next").click();
            app.element("#add-report-no-tips").checked = true;
            app.fire(app.element("#add-report-no-tips"), "change");
            expect(app.element("#add-report-submit").hidden).toBe(false);
            app.fire(app.element("#add-report-form"), "submit");
        };
        addReport("whole");
        addReport("part");
        let reports = app.win.readFormValues().reports;
        expect(reports[1].afterWhole).toBe(true);
        addReport("whole");
        reports = app.win.readFormValues().reports;
        expect(reports.map((report) => report.coverage)).toEqual(["reference", "part", "whole"]);
        expect(reports[1].afterWhole).toBeUndefined();
    }));
});
