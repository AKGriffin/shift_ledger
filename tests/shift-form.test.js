import { describe, expect, test } from "./assert.js";
import { makeShift, SHIFT_STORAGE_KEY, withApp } from "./app-harness.js";

function revealShiftDetails(harness) {
    harness.openView("new-shift");
    harness.element("#shift-date").value = "2026-10-22";
    harness.fire(harness.element("#shift-date"), "input");
    // Notes sit behind a Yes/No question on the shared Edit screen.
    harness.element("#shift-has-notes-yes").click();
}

describe("Shift form validation", () => {
    describe("Full shift validation (submitForm)", () => {
        test("manual entry shows the whole form while the date still gets the first error", () => withApp(({ doc, element, elements, openView, submitForm, savedShifts }) => {
            openView("new-shift");
            expect(element("#shift-workplace-card").hidden).toBe(false);
            expect(element("#shift-details").hidden).toBe(false);
            submitForm();

            expect(element("#shift-date").getAttribute("aria-invalid")).toBe("true");
            expect(element("#shift-date-error").textContent).toBe("Date is required.");
            expect(element("#shift-meal-period-error").textContent).toBe("");
            expect(element("#shift-clock-in-error").textContent).toBe("");
            expect(element("#form-errors").hidden).toBe(false);
            expect(element("#form-errors").textContent).toContain("Please fix the following before saving:");
            expect(elements("#form-errors a").map((link) => link.getAttribute("href"))).toEqual(["#shift-date"]);
            expect(doc.activeElement.id).toBe("shift-date");
            expect(savedShifts()).toHaveLength(0);
        }));

        test("drops an error once its field is corrected while keeping the others", () => withApp(({ element, elements, fire, openView, submitForm }) => {
            openView("new-shift");
            submitForm();

            element("#shift-date").value = "2026-10-19";
            fire(element("#shift-date"), "change");

            expect(element("#form-errors").hidden).toBe(false);
            expect(element("#shift-date").hasAttribute("aria-invalid")).toBe(false);
            expect(element("#shift-clock-in").getAttribute("aria-invalid")).toBe("true");
            expect(elements("#form-errors a").map((link) => link.getAttribute("href"))).not.toContain("#shift-date");
        }));

        test("rejects identical clock-in and clock-out times", () => withApp(({ element, fillForm, openView, submitForm, savedShifts }) => {
            openView("new-shift");
            fillForm({ date: "2026-10-19", mealPeriod: "Dinner", job: "Server", clockIn: "16:00", clockOut: "16:00" });
            submitForm();

            expect(element("#shift-clock-out").getAttribute("aria-invalid")).toBe("true");
            expect(element("#shift-clock-out-error").textContent)
                .toBe("Clock out must differ from clock in; an earlier time means the next day.");
            expect(savedShifts()).toHaveLength(0);
        }));
    });

    describe("Required field validation for all shift types", () => {
        test("requires both ends of a break", () => withApp(({ element, saveShift, savedShifts }) => {
            saveShift({ breakStart: "18:00" });

            expect(element("#shift-break-end-error").textContent).toBe("Break end is required when a break starts.");
            expect(savedShifts()).toHaveLength(0);
        }));

        test("rejects a break outside the shift", () => withApp(({ element, saveShift, savedShifts }) => {
            saveShift({ clockIn: "22:00", clockOut: "06:00", breakStart: "07:00", breakEnd: "08:00" });

            expect(element("#shift-break-start").getAttribute("aria-invalid")).toBe("true");
            expect(element("#form-errors").textContent).toContain("Break start must be during the shift.");
            expect(savedShifts()).toHaveLength(0);
        }));
    });

    describe("Partial validation for incomplete shifts", () => {
        test("incomplete shifts can be reviewed and saved with only a date", () => withApp(({ openView, element, fire, savedShifts }) => {
            openView("new-shift");
            element("#shift-date").value = "2026-10-20";
            fire(element("#shift-date"), "input");
            fire(element("#shift-form"), "submit");

            expect(element("#shift-review").hidden).toBe(false);
            expect(element("#save-incomplete-shift").hidden).toBe(false);
            element("#save-incomplete-shift").click();

            const saved = savedShifts();
            expect(saved).toHaveLength(1);
            expect(saved[0].isIncomplete).toBe(true);
        }));

        test("still validates break consistency for incomplete shifts", () => withApp(({ openView, element, fire, savedShifts }) => {
            openView("new-shift");
            element("#shift-date").value = "2026-10-20";
            fire(element("#shift-date"), "input");
            element("#shift-break-start").value = "18:00";
            fire(element("#shift-break-start"), "input");
            fire(element("#shift-form"), "submit");

            expect(savedShifts()).toHaveLength(0);
            expect(element("#shift-break-end-error").textContent).toContain("Break end is required");
        }));

        test("still validates clock time consistency for incomplete shifts", () => withApp(({ openView, element, fire, savedShifts }) => {
            openView("new-shift");
            element("#shift-date").value = "2026-10-20";
            fire(element("#shift-date"), "input");
            element("#shift-clock-in").value = "16:00";
            fire(element("#shift-clock-in"), "input");
            element("#shift-clock-out").value = "16:00";
            fire(element("#shift-clock-out"), "input");
            fire(element("#shift-form"), "submit");

            expect(savedShifts()).toHaveLength(0);
            expect(element("#shift-clock-out-error").textContent).toContain("Clock out must differ");
        }));
    });
});

describe("Guided and manual entry", () => {
    const activeGuidedSteps = (elements) => elements("#shift-entry-fields [data-guided-step]")
        .filter((step) => !step.classList.contains("guided-off") && !step.closest("[hidden]"));

    const activeGuidedQuestion = (harness) => harness.element("#shift-entry-fields .guided-step-question");

    function chooseMode(harness, mode) {
        harness.openView("new-shift", { entryMode: mode });
    }

    function answerGuidedStep(harness) {
        const prompt = harness.element("#guided-question").textContent;
        if (prompt.includes("date did your shift start")) {
            harness.fillForm({ date: "2026-10-22" });
            harness.fire(harness.element("#shift-date"), "input");
        } else if (prompt.includes("Where did you work")) {
            if (harness.element("#shift-workplace").value !== "test-workplace") {
                harness.change("#shift-workplace", "test-workplace");
            }
        } else if (prompt.includes("worked periods")) {
            const period = harness.element("#shift-other-label");
            period.value = "Dinner";
            harness.fire(period, "input");
        } else if (prompt.includes("clock in")) {
            harness.fillForm({ clockIn: "16:00" });
            harness.fire(harness.element("#shift-clock-in"), "input");
        } else if (prompt.includes("Did you have a break")) {
            chooseBreakAnswer(harness, "no");
        } else if (prompt.includes("sales report")) {
            const noReport = harness.element("#shift-has-sales-report-no");
            noReport.checked = true;
            harness.fire(noReport, "change");
        } else if (prompt.includes("tips report")) {
            const noReport = harness.element("#shift-has-tips-report-no");
            noReport.checked = true;
            harness.fire(noReport, "change");
        } else if (prompt.includes("shift end")) {
            harness.fillForm({ clockOut: "22:00" });
            harness.fire(harness.element("#shift-clock-out"), "input");
        }
    }

    function answerAndAdvance(harness) {
        const before = harness.element("#guided-question").textContent;
        answerGuidedStep(harness);
        // Radio answers auto-advance, so only press Next when the step did not move.
        if (harness.element("#guided-question").textContent === before) {
            harness.element("#guided-next").click();
        }
    }

    function advanceGuidedUntil(harness, targetPrompt) {
        for (let guard = 0; guard < 30; guard += 1) {
            if (harness.element("#guided-question").textContent.includes(targetPrompt)) {
                return;
            }
            answerAndAdvance(harness);
        }
        throw new Error(`Guided entry did not reach "${targetPrompt}".`);
    }

    function advanceGuidedToReview(harness) {
        for (let guard = 0; guard < 30 && !harness.element("#guided-next").hidden; guard += 1) {
            answerAndAdvance(harness);
        }
        if (!harness.element("#shift-review").hidden) {
            harness.element("#edit-shift").click();
        }
    }

    function chooseBreakAnswer(harness, answer) {
        const radio = harness.element(`#shift-had-break-${answer}`);
        radio.checked = true;
        harness.fire(radio, "change");
    }

    function completeReportDialog(harness, { label = "", coverage = "part", noSales = true, noTips = true, foodSales = "" } = {}) {
        harness.element("#add-flexible-report").click();
        expect(harness.element("#add-report-dialog").open).toBe(true);
        if (label) {
            harness.element("#add-report-label").value = label;
            harness.fire(harness.element("#add-report-label"), "input");
        }
        harness.element("#add-report-next").click();
        harness.change("#add-report-coverage", coverage);
        for (let guard = 0; guard < 20; guard += 1) {
            const prompt = harness.element("#add-report-dialog-title").textContent;
            if (prompt.includes("sales numbers") && noSales) {
                harness.element("#add-report-no-sales").checked = true;
                harness.fire(harness.element("#add-report-no-sales"), "change");
            } else if (prompt.includes("tips numbers") && noTips) {
                harness.element("#add-report-no-tips").checked = true;
                harness.fire(harness.element("#add-report-no-tips"), "change");
            } else if (prompt.includes("food sales") && foodSales) {
                harness.element("#add-report-food-sales").value = foodSales;
                harness.fire(harness.element("#add-report-food-sales"), "input");
            }
            if (!harness.element("#add-report-submit").hidden) break;
            harness.element("#add-report-next").click();
        }
        expect(harness.element("#add-report-submit").hidden).toBe(false);
        harness.fire(harness.element("#add-report-form"), "submit");
        expect(harness.element("#add-report-dialog").open).toBe(false);
    }

    test("shows flexible reports during guided entry independently of worked-period count", () => withApp((harness) => {
        chooseMode(harness, "guided");
        for (let guard = 0; guard < 30; guard += 1) {
            const prompt = harness.element("#guided-question").textContent;
            if (prompt.includes("reports do you have")) break;
            if (prompt.includes("worked periods")) {
                harness.fillForm({ workedPeriods: ["Lunch", "Dinner"] });
                harness.fire(harness.element("#shift-other-label"), "input");
                harness.element("#guided-next").click();
            } else {
                answerAndAdvance(harness);
            }
        }
        expect(harness.element("#guided-question").textContent).toContain("reports do you have");
        harness.element("#add-flexible-report").click();
        expect(harness.element("#add-report-dialog").open).toBe(true);
        expect(harness.element("#add-report-step-label").hidden).toBe(false);
        harness.element("#add-report-label").value = "Dinner";
        harness.fire(harness.element("#add-report-label"), "input");
        harness.change("#add-report-coverage", "part");
        harness.element("#add-report-next").click();
        expect(harness.elements("#add-report-dialog .add-report-step").some((step) => !step.hidden)).toBe(true);
        expect(harness.savedDraft().reportEntry.values["add-report-label"]).toBe("Dinner");
        harness.element("#add-report-cancel").click();
    }));

    test("allows flexible report entry during the guided report question", () => withApp((harness) => {
        chooseMode(harness, "guided");
        for (let guard = 0; guard < 30; guard += 1) {
            const prompt = harness.element("#guided-question").textContent;
            if (prompt.includes("reports do you have")) break;
            if (prompt.includes("worked periods")) {
                harness.fillForm({ workedPeriods: ["Brunch"] });
                harness.fire(harness.element("#shift-other-label"), "input");
                harness.element("#guided-next").click();
            } else {
                answerAndAdvance(harness);
            }
        }
        harness.element("#add-flexible-report").click();
        expect(harness.element("#add-report-dialog").open).toBe(true);
        harness.element("#add-report-label").value = "Brunch";
        harness.fire(harness.element("#add-report-label"), "input");
        harness.element("#add-report-next").click();
        harness.element("#add-report-next").click();
        harness.element("#add-report-no-sales").checked = true;
        harness.fire(harness.element("#add-report-no-sales"), "change");
        harness.element("#add-report-next").click();
        harness.element("#add-report-cc-tips").value = "15";
        harness.fire(harness.element("#add-report-cc-tips"), "input");
        harness.fire(harness.element("#add-report-form"), "submit");
        const report = harness.element("#flexible-report-list").firstElementChild;
        expect(report.querySelector('[data-report-field="label"]').value).toBe("Brunch");
        expect(report.querySelector('[data-report-field="ccTips"]').value).toBe("15");
    }));

    test("allows a custom single-shift label in guided entry", () => withApp((harness) => {
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "worked periods");
        const label = harness.element("#shift-other-label");
        expect(label.getBoundingClientRect().height).toBeGreaterThan(0);
        label.value = "Overnight";
        harness.fire(label, "input");
        harness.element("#guided-next").click();
        expect(harness.element("#guided-question").textContent).not.toContain("worked periods");
    }));

    test("suggests previously used custom labels without duplicates", () => withApp({
        shifts: [makeShift({ mealPeriod: "Other", shiftLabel: "Banquet" }), makeShift({ mealPeriod: "Other", shiftLabel: "banquet" })],
    }, (harness) => {
        chooseMode(harness, "manual");
        harness.change("#shift-meal-period", "Other");
        const values = harness.elements("#shift-label-suggestions option").map((option) => option.value);
        expect(harness.element("#shift-other-label").getAttribute("list")).toBe("shift-label-suggestions");
        expect(values[0]).toBe("Banquet");
        expect(values.filter((value) => value.toLowerCase() === "banquet")).toHaveLength(1);
        expect(values).toContain("Brunch");
    }));

    test("suggests labels from the selected workplace alongside defaults", () => withApp({
        workplaces: {
            version: 1,
            setupDismissed: true,
            workplaces: [
                {
                    id: "wp-1",
                    name: "Bistro",
                    archived: false,
                    roles: [{ id: "r-1", name: "Server", archived: false }],
                    labelSuggestions: ["Private event"],
                },
                {
                    id: "wp-2",
                    name: "Cafe",
                    archived: false,
                    roles: [{ id: "r-2", name: "Host", archived: false }],
                    labelSuggestions: ["Patio service"],
                },
            ],
        },
    }, (harness) => {
        chooseMode(harness, "manual");
        harness.change("#shift-workplace", "wp-1");
        harness.change("#shift-meal-period", "Other");
        let values = harness.elements("#shift-label-suggestions option").map((option) => option.value);
        expect(values).toContain("Private event");
        expect(values).not.toContain("Patio service");
        expect(values).toContain("Brunch");

        harness.change("#shift-workplace", "wp-2");
        values = harness.elements("#shift-label-suggestions option").map((option) => option.value);
        expect(values).toContain("Patio service");
        expect(values).not.toContain("Private event");
        expect(values).toContain("Brunch");
    }));

    test("saves and restores a custom single-shift label", () => withApp((harness) => {
        harness.openView("new-shift");
        harness.fillForm({ date: "2026-10-23", mealPeriod: "Other", clockIn: "22:00", clockOut: "06:00" });
        harness.fire(harness.element("#shift-meal-period"), "change");
        harness.element("#shift-other-label").value = "Overnight";
        harness.fire(harness.element("#shift-other-label"), "input");
        harness.submitForm();
        expect(harness.savedShifts()[0].shiftLabel).toBe("Overnight");
        harness.openView("previous-shifts");
        expect(harness.element(".card-meal").textContent).toBe("Overnight");
        harness.element(".edit-shift").click();
        expect(harness.element("#shift-other-label").value).toBe("Overnight");
    }));

    test("clearing an existing worked period does not restore the old meal-period value", () => withApp({
        shifts: [makeShift({ mealPeriod: "Lunch" })],
    }, ({ element, openView, fire }) => {
        openView("previous-shifts");
        element(".edit-shift").click();
        element("#shift-other-label").value = "";
        fire(element("#shift-other-label"), "input");
        element("#review-shift").click();
        expect(element("#shift-incomplete-warning").hidden).toBe(false);
    }));

    test("worked period suggestions remain available after adding and removing rows", () => withApp((harness) => {
        harness.openView("new-shift");
        harness.element("#add-worked-period").click();
        expect(harness.elements("#shift-label-suggestions")).toHaveLength(1);
        harness.element('#worked-period-list [data-remove-worked-period]').click();
        expect(harness.elements("#shift-label-suggestions")).toHaveLength(1);
        expect(harness.element("#worked-period-list input").getAttribute("list")).toBe("shift-label-suggestions");
        expect(harness.elements("#shift-label-suggestions option").map((option) => option.value)).toContain("Lunch");
    }));

    test("worked period values preserve entry order and ignore blank rows", () => withApp((harness) => {
        harness.openView("new-shift");
        harness.element("#shift-other-label").value = " Brunch ";
        harness.element("#add-worked-period").click();
        harness.element("#worked-period-2").value = " ";
        harness.element("#add-worked-period").click();
        harness.element("#worked-period-3").value = " Closing ";
        expect(harness.win.readFormValues().workedPeriods).toEqual(["Brunch", "Closing"]);
    }));

    test("retains the designation when editing an older Other shift without a label", () => withApp({
        shifts: [makeShift({ mealPeriod: "Other" })],
    }, ({ element, openView, submitForm, savedShifts }) => {
        openView("previous-shifts");
        element(".edit-shift").click();
        expect(element("#shift-other-label").value).toBe("Other");
        submitForm();
        expect(savedShifts()[0].workedPeriods).toEqual(["Other"]);
    }));

    test("new entry starts with the guided questions and offers Cancel", () => withApp({
        width: 390,
        height: 800,
    }, async ({ element, openView, win, doc, respondToConfirmDialog }) => {
        openView("new-shift", { entryMode: null });
        expect(doc.querySelector("#clear-form")).toBe(null);
        expect(doc.querySelector("#entry-mode-chooser")).toBe(null);
        expect(doc.querySelector("#switch-entry-mode")).toBe(null);
        expect(element("#shift-entry-fields").hidden).toBe(false);
        expect(element("#guided-controls").hidden).toBe(false);
        expect(element("#guided-progress").textContent).toContain("Step 1");
        expect(element("#guided-cancel").hidden).toBe(false);
        expect(element("#new-shift .view-header").getBoundingClientRect().top < 100).toBe(true);
        expect(element(".mobile-bottom-nav").getBoundingClientRect().height).toBe(0);

        element("#guided-cancel").click();
        await respondToConfirmDialog(true);
        expect(element("#new-shift").classList.contains("is-visible")).toBe(false);
        expect(element("#previous-shifts").classList.contains("is-visible")
            || element("#dashboard").classList.contains("is-visible")).toBe(true);
    }));

    test("manual entry uses the same Edit screen as guided once the role is chosen", () => withApp((harness) => {
        chooseMode(harness, "manual");
        expect(harness.element("#shift-workplace-card").hidden).toBe(false);
        expect(harness.element("#shift-details").hidden).toBe(false);
        harness.fillForm({ date: "2026-10-22" });
        harness.fire(harness.element("#shift-date"), "input");
        expect(harness.element("#shift-workplace-card").hidden).toBe(false);
        expect(harness.element("#guided-controls").hidden).toBe(false);
        expect(harness.element("#guided-progress").textContent).toBe("Edit");
        expect(harness.element("#guided-question").textContent).toContain("Edit your shift");
        expect(harness.element("#guided-buttons").hidden).toBe(true);
        expect(harness.element("#shift-had-break-no").checked).toBe(true);
        expect(harness.element("#shift-has-sales-report-yes").checked).toBe(true);
        expect(harness.element("#shift-has-tips-report-yes").checked).toBe(true);
        expect(harness.element("#shift-has-notes-no").checked).toBe(true);
        expect(harness.doc.querySelector("#switch-entry-mode")).toBe(null);
    }));

    test("editing a saved shift shows the Yes/No answers that match its data", () => withApp({
        shifts: [makeShift({ breakStart: "18:00", breakEnd: "18:30", notes: ["Busy"], noTips: true })],
    }, ({ element }) => {
        element(".main-nav [data-view=\"previous-shifts\"]").click();
        element(".edit-shift").click();
        expect(element("#shift-had-break-yes").checked).toBe(true);
        expect(element("#shift-has-notes-yes").checked).toBe(true);
        expect(element('#flexible-report-list [data-report-field="noTips"]').checked).toBe(true);
        expect(element('#flexible-report-list [data-report-field="noSales"]').checked).toBe(false);
        expect(element("#guided-progress").textContent).toBe("Edit");
    }));

    test("guided entry groups related fields into steps and moves with Next and Back", () => withApp((harness) => {
        const { element, elements } = harness;
        chooseMode(harness, "guided");
        expect(element("#guided-controls").hidden).toBe(false);
        expect(element("#guided-progress").textContent).toBe("Step 1");
        expect(element("#guided-back").disabled).toBe(false);
        expect(element("#guided-next").disabled).toBe(false);
        expect(element("#guided-next-hint").hidden).toBe(true);
        element("#guided-next").click();
        expect(element("#guided-next-hint").hidden).toBe(true);
        expect(activeGuidedSteps(elements).map((step) => step.id)).toEqual(["shift-workplace-card"]);
        expect(element("#guided-question").textContent).toContain("Where did you work");
        expect(element("#guided-question").hidden).toBe(true);
        expect(activeGuidedQuestion(harness).textContent).toContain("Where did you work");

        harness.fillForm({ date: "2026-10-22" });
        harness.fire(element("#shift-date"), "input");
        expect(element("#guided-next").disabled).toBe(false);
        element("#guided-next").click();

        expect(element("#guided-progress").textContent).toContain("Step 3 of");
        expect(element("#shift-date-card").classList.contains("guided-off")).toBe(true);
        expect(activeGuidedSteps(elements)).toHaveLength(1);

        element("#guided-back").click();
        expect(element("#guided-progress").textContent).toContain("Step 2 of");
    }));

    test("guided entry defers validation when submitting an unanswered step", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        harness.submitForm();

        expect(element("#guided-progress").textContent).toBe("Step 2 of 9");
        expect(element("#shift-date-error").textContent).toBe("");
        expect(element("#shift-date").getAttribute("aria-invalid")).toBe(null);
        expect(harness.elements("#form-errors li")).toHaveLength(0);
        expect(element("#shift-workplace-error").hidden).toBe(true);
    }));

    test("Next skips unanswered guided questions", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        harness.submitForm();

        expect(element("#guided-progress").textContent).toBe("Step 2 of 9");
        expect(element("#shift-date-error").textContent).toBe("");
    }));

    test("mobile guided entry stacks step, question, input and buttons at the bottom of the page", () => withApp({
        width: 390,
        height: 800,
    }, async (harness) => {
        const { element, win, doc, frame, style } = harness;
        chooseMode(harness, "guided");

        const top = (selector) => element(selector).getBoundingClientRect().top;
        expect(top("#guided-progress") < top(".guided-step-question")).toBe(true);
        expect(top(".guided-step-question") < top("#shift-date")).toBe(true);
        expect(top("#shift-date") < top("#guided-buttons")).toBe(true);
        expect(element("#guided-cancel").hidden).toBe(false);
        expect(element("#guided-buttons").getBoundingClientRect().height).toBeGreaterThan(0);
        expect(top("#guided-progress") > top("#new-shift .view-header")).toBe(true);
        expect(element("#shift-date-card").closest("#shift-entry-fields") !== null).toBe(true);
        expect(doc.documentElement.scrollHeight).toBeLessThanOrEqual(win.innerHeight);

        frame.style.height = "680px";
        await new Promise((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
        expect(doc.documentElement.scrollHeight).toBeLessThanOrEqual(win.innerHeight);

        frame.style.height = "480px";
        await new Promise((resolve) => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
        expect(style(element(".app-content")).overflowY).toBe("auto");

        element("#shift-date").value = "2026-10-22";
        harness.fire(element("#shift-date"), "change");
        expect(element("#guided-question").textContent).toContain("Where did you work");
    }));

    test("guided entry auto-advances after a required answer is valid", () => withApp((harness) => {
        const { element, fire } = harness;
        chooseMode(harness, "guided");
        element("#shift-date").value = "2026-10-22";
        fire(element("#shift-date"), "change");

        expect(element("#guided-question").textContent).toContain("Where did you work");
        expect(element("#guided-progress").textContent).toContain("Step 2 of");
    }));

    test("guided entry auto-advances break choices and completed break times", () => withApp((harness) => {
        const { element, fire } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "Did you have a break");

        chooseBreakAnswer(harness, "yes");
        expect(element("#guided-question").textContent).toContain("break start and end");

        element("#shift-break-start").value = "18:00";
        fire(element("#shift-break-start"), "change");
        expect(element("#guided-question").textContent).toContain("break start and end");

        element("#shift-break-end").value = "18:15";
        fire(element("#shift-break-end"), "change");
        expect(element("#guided-question").textContent).toContain("shift end");
    }));

    test("guided entry offers one optional flexible report editor for all report types", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "reports do you have");
        expect(element("#double-report-fields").hidden).toBe(false);
        expect(activeGuidedQuestion(harness).textContent).toContain("reports do you have");
        element("#guided-next").click();
        expect(element("#guided-question").textContent).toContain("Do you have notes");
    }));

    test("guided reports support separate sales and tips availability", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "reports do you have");
        expect(element("#flexible-report-list").children).toHaveLength(0);
        element("#add-flexible-report").click();
        const noSales = element("#add-report-no-sales");
        noSales.checked = true;
        harness.fire(noSales, "change");
        expect(element("#add-report-food-sales").disabled).toBe(true);
        expect(element("#add-report-cc-tips").disabled).toBe(false);
        element("#add-report-cancel").click();
    }));

    test("guided report entry supports whole, separate, reference, and no-report choices", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "reports do you have");
        element("#add-flexible-report").click();
        const coverage = element("#add-report-coverage");
        expect([...coverage.options].map((option) => option.value)).toEqual(["part", "whole", "reference"]);
        coverage.value = "reference";
        harness.fire(coverage, "change");
        element("#add-report-cancel").click();
        expect(element("#flexible-report-list").children).toHaveLength(0);
    }));

    test("guided report editor respects sales and tip-out-only role capabilities", () => withApp({
        workplaces: {
            workplaces: [{
                id: "test-workplace",
                name: "Test Workplace",
                archived: false,
                roles: [{
                    id: "test-server",
                    name: "Server",
                    archived: false,
                    tracksSales: true,
                    receivesTips: false,
                    tipsOut: true,
                    receivesTipOut: false,
                }],
            }],
        },
    }, (harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "reports do you have");
        harness.change("#shift-workplace", "test-workplace");
        harness.change("#shift-role", "test-server");
        element("#add-flexible-report").click();
        const prompts = [];
        for (let guard = 0; guard < 20; guard += 1) {
            prompts.push(element("#add-report-dialog-title").textContent);
            if (!element("#add-report-submit").hidden) break;
            element("#add-report-next").click();
        }
        expect(prompts.some((prompt) => prompt.includes("food sales"))).toBe(true);
        expect(prompts.some((prompt) => prompt.includes("paid out"))).toBe(true);
        expect(prompts.some((prompt) => prompt.includes("cc tips"))).toBe(false);
        expect(prompts.some((prompt) => prompt.includes("cash tips"))).toBe(false);
        expect(prompts.some((prompt) => prompt.includes("tip out received"))).toBe(false);
        element("#add-report-cancel").click();
    }));

    test("guided break question can be skipped and reveals break times", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "Did you have a break");
        expect(element("#guided-next-hint").hidden).toBe(true);
        expect(activeGuidedQuestion(harness).textContent).toBe("Did you have a break?");
        element("#guided-next").click();
        expect(element("#guided-question").textContent).not.toBe("Did you have a break?");

        chooseBreakAnswer(harness, "yes");
        expect(element("#break-time-fields").hidden).toBe(false);
        expect(element("#guided-next-hint").hidden).toBe(true);
        harness.fillForm({ breakStart: "18:00", breakEnd: "18:15" });
        harness.fire(element("#shift-break-end"), "input");
        expect(element("#guided-next-hint").hidden).toBe(true);
        element("#guided-next").click();
        expect(element("#guided-question").textContent).toContain("reports do you have");
    }));

    test("cancel confirms before discarding entry and returns to the shifts section", () => withApp(async (harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        harness.fillForm({ date: "2026-10-22" });
        harness.fire(element("#shift-date"), "input");

        element("#guided-cancel").click();
        await harness.respondToConfirmDialog(false);
        expect(element("#guided-controls").hidden).toBe(false);
        expect(element("#shift-date").value).toBe("2026-10-22");

        element("#guided-cancel").click();
        await harness.respondToConfirmDialog(true);
        expect(element("#new-shift").classList.contains("is-visible")).toBe(false);
        expect(element("#shift-entry-fields").hidden).toBe(true);
        expect(element("#shift-date").value).toBe("");
        expect(element("#guided-controls").hidden).toBe(true);
    }));

    test("Back on the first guided step leaves entry without a prompt when nothing was entered", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        element("#guided-back").click();
        expect(element("#new-shift").classList.contains("is-visible")).toBe(false);
    }));

    test("guided notes ask yes or no first and review as no when blank", () => withApp((harness) => {
        const { element, fire, savedShifts } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "Do you have notes");
        expect(element("#notes-entry").hidden).toBe(true);

        element("#shift-has-notes-yes").checked = true;
        fire(element("#shift-has-notes-yes"), "change");
        expect(element("#notes-entry").hidden).toBe(false);
        expect(element("#guided-question").textContent).toContain("remember about this shift");
        element("#guided-next").click();
        expect(element("#guided-question").textContent).toContain("Edit your shift");
        expect(element("#shift-has-notes-no").checked).toBe(true);
        expect(element("#notes-entry").hidden).toBe(true);
        expect(savedShifts()).toHaveLength(0);
    }));

    test("guided notes keep valid notes and skip the entry when answered no", () => withApp((harness) => {
        const { element, fire, savedShifts } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "Do you have notes");
        element("#shift-has-notes-yes").checked = true;
        fire(element("#shift-has-notes-yes"), "change");
        element("#notes-list .note-input").value = "Slow night";
        fire(element("#notes-list .note-input"), "input");
        element("#guided-next").click();
        expect(element("#shift-has-notes-yes").checked).toBe(true);
        expect(element("#notes-entry").hidden).toBe(false);
        element("#review-shift").click();
        element("#save-shift").click();
        expect(savedShifts()[0].notes).toEqual(["Slow night"]);
    }));

    test("guided report entry leads through full edit and preview", () => withApp((harness) => {
        const { element, savedShifts } = harness;
        chooseMode(harness, "guided");
        expect(element("#form-actions").hidden).toBe(true);
        advanceGuidedUntil(harness, "reports do you have");
        completeReportDialog(harness, { noSales: false, foodSales: "75" });
        expect(element('#flexible-report-list [data-report-field="foodSales"]').value).toBe("75");
        expect(element("#guided-question").textContent).toContain("reports do you have");
        element("#guided-next").click();
        expect(element("#guided-question").textContent).toContain("Do you have notes");
        advanceGuidedToReview(harness);
        expect(element("#guided-question").textContent).toContain("Edit your shift");
        expect(element("#shift-entry-fields").querySelectorAll(".guided-off")).toHaveLength(0);
        expect(element("#form-actions").hidden).toBe(false);
        expect(element("#guided-buttons").hidden).toBe(true);
        element("#review-shift").click();
        expect(savedShifts()).toHaveLength(0);
        element("#save-shift").click();
        expect(savedShifts()).toHaveLength(1);
        expect(savedShifts()[0].foodSales).toBe(75);
    }));

    test("changing the break answer from the edit step stays on the edit step", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedToReview(harness);
        expect(element("#guided-question").textContent).toContain("Edit your shift");

        chooseBreakAnswer(harness, "yes");
        expect(element("#guided-question").textContent).toContain("Edit your shift");
        expect(element("#guided-progress").textContent).toContain("Edit");
        expect(element("#form-actions").hidden).toBe(false);

        chooseBreakAnswer(harness, "no");
        expect(element("#guided-question").textContent).toContain("Edit your shift");
        expect(element("#guided-progress").textContent).toContain("Edit");
    }));

    test("report labels, coverage, flags, and amounts remain editable in guided review", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "reports do you have");
        completeReportDialog(harness, { label: "Combined closeout", coverage: "whole", noSales: false, foodSales: "125" });
        const report = element("#flexible-report-list").firstElementChild;
        advanceGuidedToReview(harness);
        expect(element("#guided-question").textContent).toContain("Edit your shift");
        expect(report.querySelector('[data-report-field="label"]').value).toBe("Combined closeout");
        expect(report.querySelector('[data-report-field="coverage"]').value).toBe("whole");
        expect(report.querySelector('[data-report-field="foodSales"]').value).toBe("125");
        expect(report.querySelector('[data-report-field="noTips"]').checked).toBe(true);
        const foodSales = report.querySelector('[data-report-field="foodSales"]');
        foodSales.value = "130";
        harness.fire(foodSales, "change");
        expect(harness.win.readFormValues().reports[0].foodSales).toBe(130);
        expect(element("#review-shift").hidden).toBe(false);
    }));

    test("completed reports remain available when guided entry reaches review", () => withApp((harness) => {
        const { element } = harness;
        chooseMode(harness, "guided");
        advanceGuidedUntil(harness, "reports do you have");
        completeReportDialog(harness, { label: "Evening" });
        const report = element("#flexible-report-list").firstElementChild;
        advanceGuidedToReview(harness);

        expect(element("#guided-question").textContent).toContain("Edit your shift");
        expect(element("#flexible-report-list").children).toHaveLength(1);
        expect(report.querySelector('[data-report-field="label"]').value).toBe("Evening");
    }));

    test("review step previews the shift and Edit returns with values kept", () => withApp((harness) => {
        const { element, savedShifts, fillForm } = harness;
        chooseMode(harness, "manual");
        fillForm({ date: "2026-10-20", mealPeriod: "Dinner", job: "Server", clockIn: "16:00", clockOut: "22:00", foodSales: 55, ccTips: 12 });
        element("#shift-has-notes-yes").click();
        element("#notes-list .note-input").value = "Busy patio";
        harness.fire(element("#notes-list .note-input"), "input");
        element("#review-shift").click();
        expect(element("#shift-review").hidden).toBe(false);
        expect(element("#shift-review-card .card-food-sales").textContent).toBe("$55.00");
        expect(element("#shift-review-card .card-cc-tips").textContent).toBe("$12.00");
        expect(element("#shift-review-card .card-notes").textContent).toContain("Busy patio");
        expect(harness.doc.querySelector("#shift-review-card .edit-shift")).toBe(null);
        expect(element("#shift-entry-fields").hidden).toBe(true);
        expect(savedShifts()).toHaveLength(0);
        element("#edit-shift").click();
        expect(element("#shift-review").hidden).toBe(true);
        expect(element("#shift-entry-fields").hidden).toBe(false);
        expect(element('#flexible-report-list [data-report-field="foodSales"]').value).toBe("55");
    }));

    test("cancelling from the review step asks first and keeps the shift when declined", () => withApp(async (harness) => {
        const { element, fillForm, savedShifts } = harness;
        chooseMode(harness, "manual");
        fillForm({ date: "2026-10-20", mealPeriod: "Dinner", job: "Server", clockIn: "16:00", clockOut: "22:00" });
        harness.fire(element("#shift-date"), "input");
        element("#review-shift").click();
        element("#cancel-review").click();
        await harness.respondToConfirmDialog(false);
        expect(element("#shift-review").hidden).toBe(false);
        expect(element("#new-shift").classList.contains("is-visible")).toBe(true);
        element("#cancel-review").click();
        await harness.respondToConfirmDialog(true);
        expect(element("#new-shift").classList.contains("is-visible")).toBe(false);
        expect(savedShifts()).toHaveLength(0);
    }));

    test("back gesture steps back through guided questions without leaving or discarding", () => withApp(async (harness) => {
        const { element, win } = harness;
        const back = () => win.dispatchEvent(new win.PopStateEvent("popstate", { state: { shiftLedgerView: "new-shift" } }));
        chooseMode(harness, "guided");
        element("#shift-date").value = "2026-10-20";
        harness.fire(element("#shift-date"), "input");
        element("#guided-next").click();
        expect(element("#guided-progress").textContent).toContain("Step 2 of");

        back();
        expect(element("#guided-progress").textContent).toContain("Step 1 of");
        expect(element("#new-shift").classList.contains("is-visible")).toBe(true);
        expect(element("#shift-date").value).toBe("2026-10-20");
        expect(win.history.state.shiftLedgerEntryGuard).toBe(true);

        back();
        await harness.respondToConfirmDialog(false);
        expect(element("#guided-progress").textContent).toContain("Step 1 of");
        expect(element("#new-shift").classList.contains("is-visible")).toBe(true);
        expect(element("#shift-date").value).toBe("2026-10-20");
    }));

    test("back gesture on the review step returns to the edit step", () => withApp((harness) => {
        const { element, win, fillForm } = harness;
        chooseMode(harness, "manual");
        fillForm({ date: "2026-10-20", mealPeriod: "Dinner", job: "Server", clockIn: "16:00", clockOut: "22:00" });
        element("#review-shift").click();
        expect(element("#shift-review").hidden).toBe(false);

        win.dispatchEvent(new win.PopStateEvent("popstate", { state: { shiftLedgerView: "new-shift" } }));
        expect(element("#shift-review").hidden).toBe(true);
        expect(element("#shift-entry-fields").hidden).toBe(false);
        expect(element("#shift-date").value).toBe("2026-10-20");
    }));

    test("back gesture on an edited form asks before discarding", () => withApp(async (harness) => {
        const { element, win, fire } = harness;
        chooseMode(harness, "manual");
        element("#shift-date").value = "2026-10-22";
        fire(element("#shift-date"), "input");

        win.dispatchEvent(new win.PopStateEvent("popstate", { state: { shiftLedgerView: "new-shift" } }));
        await harness.respondToConfirmDialog(false);
        expect(element("#shift-date").value).toBe("2026-10-22");
        expect(element("#shift-entry-fields").hidden).toBe(false);
        expect(win.history.state.shiftLedgerEntryGuard).toBe(true);

        win.dispatchEvent(new win.PopStateEvent("popstate", { state: { shiftLedgerView: "new-shift" } }));
        await harness.respondToConfirmDialog(true);
        expect(element("#shift-date").value).toBe("");
    }));

    test("undo and redo step through committed edits on the edit phase", () => withApp((harness) => {
        const { element, win, doc, fire } = harness;
        const setValue = (selector, value) => {
            element(selector).value = value;
            fire(element(selector), "change");
        };
        chooseMode(harness, "manual");
        element("#shift-date").value = "2026-10-22";
        fire(element("#shift-date"), "input");
        expect(element("#edit-history").hidden).toBe(true);
        element("#add-flexible-report").click();
        expect(element("#add-report-dialog").open).toBe(false);
        const salesSelector = '#flexible-report-list [data-report-field="foodSales"]';
        const ccTipsSelector = '#flexible-report-list [data-report-field="ccTips"]';
        const cashTipsSelector = '#flexible-report-list [data-report-field="cashTips"]';
        const blankSales = element(salesSelector).value;

        setValue(salesSelector, "25");
        expect(element("#edit-history").hidden).toBe(false);
        setValue(ccTipsSelector, "10");
        element("#notes-list .note-input").value = "Slow night";
        fire(element("#notes-list .note-input"), "change");
        expect(element("#undo-edit").disabled).toBe(false);

        element("#undo-edit").click();
        expect(element("#edit-history-message").textContent).toBe("Undid: Notes");
        expect(element("#notes-list .note-input").value).toBe("");
        expect(element(ccTipsSelector).value).toBe("10");
        element("#undo-edit").click();
        expect(element("#edit-history-message").textContent).toContain("Undid: ");
        expect(element("#edit-history-message").textContent).not.toBe("Undid: Notes");
        expect(element(ccTipsSelector).value).not.toBe("10");
        expect(element(salesSelector).value).toBe("25");
        expect(element("#redo-edit").disabled).toBe(false);

        element("#redo-edit").click();
        expect(element("#edit-history-message").textContent).toContain("Redid: ");
        expect(element(ccTipsSelector).value).toBe("10");

        // A fresh edit discards the redo branch.
        setValue(cashTipsSelector, "7");
        expect(element("#redo-edit").disabled).toBe(true);
        element("#undo-edit").click();
        element("#undo-edit").click();
        element("#undo-edit").click();
        expect(element(salesSelector).value).toBe(blankSales);
        expect(element("#undo-edit").disabled).toBe(false);
        element("#undo-edit").click();
        expect(element("#flexible-report-list").children).toHaveLength(0);
        element("#redo-edit").click();
        expect(element("#flexible-report-list").children).toHaveLength(1);

        // Ctrl+Z works outside text fields and leaves text fields to the browser.
        setValue(salesSelector, "25");
        const press = (target, init) => {
            const keyEvent = new win.KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
            target.dispatchEvent(keyEvent);
            return keyEvent.defaultPrevented;
        };
        expect(press(element(salesSelector), { key: "z", ctrlKey: true })).toBe(false);
        expect(element(salesSelector).value).toBe("25");
        expect(press(doc.body, { key: "z", ctrlKey: true })).toBe(true);
        expect(element(salesSelector).value).toBe(blankSales);
        expect(press(doc.body, { key: "y", ctrlKey: true })).toBe(true);
        expect(element(salesSelector).value).toBe("25");
    }));

    test("undo restores the workplace and notes, and survives a trip to review", () => withApp((harness) => {
        const { element, fillForm, fire } = harness;
        chooseMode(harness, "manual");
        fillForm({ date: "2026-10-20", mealPeriod: "Dinner", job: "Server", clockIn: "16:00", clockOut: "22:00" });
        element("#notes-list .note-input").value = "First";
        fire(element("#notes-list .note-input"), "change");
        element("#shift-meal-period").value = "Lunch";
        fire(element("#shift-meal-period"), "change");
        element("#review-shift").click();
        expect(element("#edit-history").hidden).toBe(true);
        element("#edit-shift").click();
        expect(element("#edit-history").hidden).toBe(false);

        element("#undo-edit").click();
        expect(element("#shift-meal-period").value).toBe("Dinner");
        expect(element("#edit-history-message").textContent).toBe("Undid: Worked periods");
        expect(element("#notes-list .note-input").value).toBe("First");
        element("#undo-edit").click();
        expect(element("#notes-list .note-input").value).toBe("");
    }));

    test("undo and redo restore the workplace and its selected role", () => withApp({
        workplaces: {
            version: 1,
            setupDismissed: true,
            workplaces: [
                { id: "wp-1", name: "Cafe", archived: false, roles: [{ id: "r-1", name: "Server", archived: false }] },
                { id: "wp-2", name: "Bistro", archived: false, roles: [{ id: "r-2", name: "Host", archived: false }] },
            ],
        },
    }, ({ element, change, openView }) => {
        openView("new-shift");
        change("#shift-workplace", "wp-1");
        expect(element("#shift-role").value).toBe("r-1");
        change("#shift-workplace", "wp-2");
        expect(element("#shift-role").value).toBe("r-2");
        element("#undo-edit").click();
        expect(element("#shift-workplace").value).toBe("wp-1");
        expect(element("#shift-role").value).toBe("r-1");
        element("#redo-edit").click();
        expect(element("#shift-workplace").value).toBe("wp-2");
        expect(element("#shift-role").value).toBe("r-2");
    }));

    test("undo controls only appear in the guided edit phase once something changed", () => withApp((harness) => {
        const { element, fire } = harness;
        chooseMode(harness, "guided");
        expect(element("#edit-history").hidden).toBe(true);
        advanceGuidedToReview(harness);
        expect(element("#edit-history").hidden).toBe(true);
        element("#shift-date").value = "2026-10-23";
        fire(element("#shift-date"), "change");
        expect(element("#edit-history").hidden).toBe(false);
    }));

    test("editing a shift uses the manual layout without a mode prompt", () => withApp({ shifts: [makeShift()] }, ({ element, doc }) => {
        element(".main-nav [data-view=\"previous-shifts\"]").click();
        element(".edit-shift").click();

        expect(doc.querySelector("#entry-mode-chooser")).toBe(null);
        expect(element("#shift-entry-fields").hidden).toBe(false);
    }));
});

describe("Saving shifts", () => {
    test("rejects a duplicate generated id without replacing data and allows retry", () => withApp({
        shifts: [makeShift({ id: 501 })],
    }, (harness) => {
        const originalDateNow = harness.win.Date.now;
        const originalRandom = harness.win.Math.random;
        harness.win.Date.now = () => 501;
        harness.win.Math.random = () => 0;
        try {
            harness.saveShift({ foodSales: 100 });
            expect(harness.savedShifts()).toHaveLength(1);
            expect(harness.win.eval("state.shifts.length")).toBe(1);
            expect(harness.element("#shift-review").hidden).toBe(false);
            expect(harness.element("#form-status").textContent).toContain("already exists");
        } finally {
            harness.win.Date.now = originalDateNow;
            harness.win.Math.random = originalRandom;
        }
        harness.element("#save-shift").click();
        expect(harness.savedShifts()).toHaveLength(2);
        expect(harness.savedShifts()[1].reports[0].foodSales).toBe(100);
    }));

    test("keeps a new shift in review and out of totals when storage fails, then allows retry", () => withApp({
        expectConsoleErrors: true,
    }, (harness) => {
        const before = harness.win.eval("shiftRepository.store.getState()");
        const storage = harness.win.Storage.prototype;
        const original = storage.setItem;
        storage.setItem = function failShiftWrite(key, value) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key, value);
        };
        try {
            harness.saveShift({ foodSales: 100 });
            expect(harness.savedShifts()).toHaveLength(0);
            expect(harness.element("#summary-total-shifts").textContent).toBe("0");
            expect(harness.element("#shift-review").hidden).toBe(false);
            expect(harness.savedDraft()).not.toBeNull();
            expect(harness.element("#form-status").textContent).toContain("could not be saved");
            expect(harness.win.eval("shiftRepository.store.getState()")).toBe(before);
        } finally {
            storage.setItem = original;
        }
        harness.element("#save-shift").click();
        expect(harness.savedShifts()).toHaveLength(1);
        expect(harness.element("#summary-total-sales").textContent).toBe("$100.00");
        expect(harness.savedDraft()).toBeNull();
        expect(harness.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
    }));

    test("keeps the original shift and unsaved edit when storage fails, then allows retry", () => withApp({
        shifts: [makeShift({ id: 501, date: "2026-10-20" })],
        expectConsoleErrors: true,
    }, (harness) => {
        const before = harness.win.eval("shiftRepository.store.getState()");
        harness.openView("previous-shifts");
        harness.element(".edit-shift").click();
        harness.element("#shift-date").value = "2026-10-22";
        harness.fire(harness.element("#shift-date"), "input");
        const storage = harness.win.Storage.prototype;
        const original = storage.setItem;
        storage.setItem = function failShiftWrite(key, value) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key, value);
        };
        try {
            harness.submitForm();
            expect(harness.savedShifts()[0].date).toBe("2026-10-20");
            expect(harness.win.eval("state.shifts[0].date")).toBe("2026-10-20");
            expect(harness.element("#shift-review").hidden).toBe(false);
            expect(harness.element("#shift-date").value).toBe("2026-10-22");
            expect(harness.element("#form-status").textContent).toContain("could not be saved");
            expect(harness.win.eval("shiftRepository.store.getState()")).toBe(before);
        } finally {
            storage.setItem = original;
        }
        harness.element("#save-shift").click();
        expect(harness.savedShifts()).toHaveLength(1);
        expect(harness.savedShifts()[0].date).toBe("2026-10-22");
        expect(harness.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
    }));

    test("saves a valid shift and totals it on the dashboard", () => withApp(({ element, saveShift, savedShifts }) => {
        saveShift({ foodSales: 100, ccTips: 20, cashTips: 5, autoGratuity: 7, tipOutPaid: 3, tipOutReceived: 2 });

        expect(element("#form-errors").hidden).toBe(true);
        expect(element("#form-status").textContent).toBe("Shift saved.");
        expect(savedShifts()).toHaveLength(1);
        expect(element("#summary-total-shifts").textContent).toBe("1");
        expect(element("#summary-total-hours").textContent).toBe("6h 0m");
        expect(element("#summary-total-sales").textContent).toBe("$100.00");
        expect(element("#summary-total-tips").textContent).toBe("$31.00");
        expect(savedShifts()[0].autoGratuity).toBe(7);
    }));

    test("automatically clears a success notice after six seconds", () => withApp((harness) => {
        const originalSetTimeout = harness.win.setTimeout;
        const originalClearTimeout = harness.win.clearTimeout;
        let scheduledNotice = null;
        let nextTimeoutId = 0;
        const clearedTimeouts = [];
        harness.win.setTimeout = (callback, delay) => {
            scheduledNotice = { callback, delay, id: ++nextTimeoutId };
            return nextTimeoutId;
        };
        harness.win.clearTimeout = (id) => clearedTimeouts.push(id);

        try {
            harness.saveShift();
            const firstNotice = scheduledNotice;
            harness.saveShift({ job: "Expo" });

            expect(harness.element("#form-status").hidden).toBe(false);
            expect(scheduledNotice.delay).toBe(6000);
            expect(clearedTimeouts).toEqual([firstNotice.id]);

            firstNotice.callback();
            expect(harness.element("#form-status").hidden).toBe(false);

            scheduledNotice.callback();

            expect(harness.element("#form-status").hidden).toBe(true);
            expect(harness.element("#form-status").textContent).toBe("");
        } finally {
            harness.win.setTimeout = originalSetTimeout;
            harness.win.clearTimeout = originalClearTimeout;
        }
    }));

    test("clears a success notice when navigating to another view", () => withApp((harness) => {
        harness.saveShift();
        expect(harness.element("#form-status").hidden).toBe(false);

        harness.openView("previous-shifts");

        expect(harness.element("#form-status").hidden).toBe(true);
        expect(harness.element("#form-status").textContent).toBe("");
    }));

    test("clears an expired success notice when the app returns to the foreground", () => withApp((harness) => {
        const originalSetTimeout = harness.win.setTimeout;
        const originalClearTimeout = harness.win.clearTimeout;
        const originalNow = harness.win.Date.now;
        let currentTime = 1000;
        harness.win.setTimeout = () => 1;
        harness.win.clearTimeout = () => { };
        harness.win.Date.now = () => currentTime;
        Object.defineProperty(harness.doc, "hidden", { configurable: true, value: false });

        try {
            harness.saveShift();
            expect(harness.element("#form-status").hidden).toBe(false);

            currentTime += 6001;
            harness.fire(harness.doc, "visibilitychange");

            expect(harness.element("#form-status").hidden).toBe(true);
            expect(harness.element("#form-status").textContent).toBe("");
        } finally {
            harness.win.setTimeout = originalSetTimeout;
            harness.win.clearTimeout = originalClearTimeout;
            harness.win.Date.now = originalNow;
        }
    }));

    test("adds each new shift to the totals", () => withApp(({ element, saveShift, savedShifts }) => {
        saveShift({ date: "2026-10-20", foodSales: 100, ccTips: 20, cashTips: 5, tipOutPaid: 3, tipOutReceived: 2 });
        saveShift({ date: "2026-10-21", job: "Expo", foodSales: 200, ccTips: 50, cashTips: 10 });

        expect(savedShifts()).toHaveLength(2);
        expect(element("#summary-total-shifts").textContent).toBe("2");
        expect(element("#summary-total-sales").textContent).toBe("$300.00");
        expect(element("#summary-total-tips").textContent).toBe("$84.00");
    }));

    test("keeps an overnight shift under its start date", () => withApp(({ element, saveShift, savedShifts }) => {
        saveShift({
            date: "2026-10-22",
            clockIn: "22:00",
            clockOut: "06:00",
            breakStart: "23:30",
            breakEnd: "00:30",
        });

        expect(savedShifts()).toHaveLength(1);
        expect(savedShifts()[0].date).toBe("2026-10-22");
        expect(savedShifts()[0].clockOut).toBe("06:00");
        expect(element("#summary-total-hours").textContent).toBe("7h 0m");
    }));
});

describe("Editing and deleting shifts", () => {
    test("edits a saved shift in place", () => withApp(({ element, fillForm, openView, saveShift, savedShifts, submitForm }) => {
        saveShift({ foodSales: 100 });
        openView("previous-shifts");
        element(".edit-shift").click();

        expect(element("#form-title").textContent).toBe("Edit Shift");
        expect(element('#flexible-report-list [data-report-field="foodSales"]').value).toBe("100.00");

        fillForm({ foodSales: "125.50" });
        submitForm();

        expect(element("#form-status").textContent).toBe("Shift updated.");
        expect(savedShifts()).toHaveLength(1);
        expect(savedShifts()[0].foodSales).toBe(125.5);
        expect(element("#summary-total-sales").textContent).toBe("$125.50");
    }));

    test("keeps auto-gratuity separate when editing and includes it in net tips", () => withApp(({ element, fillForm, openView, saveShift, savedShifts, submitForm }) => {
        saveShift({ ccTips: 20, autoGratuity: 12 });
        openView("previous-shifts");
        element(".edit-shift").click();

        expect(element('#flexible-report-list [data-report-field="autoGratuity"]').value).toBe("12.00");
        fillForm({ autoGratuity: "18.50" });
        submitForm();

        expect(savedShifts()[0].ccTips).toBe(20);
        expect(savedShifts()[0].autoGratuity).toBe(18.5);
        expect(element("#summary-total-tips").textContent).toBe("$38.50");
    }));

    test("deletes a shift from history", () => withApp({
        shifts: [makeShift({ date: "2026-10-20" }), makeShift({ date: "2026-10-21", job: "Expo" })],
    }, ({ element, openView, savedShifts }) => {
        openView("previous-shifts");
        element(".shift-card .delete-shift").click();

        expect(savedShifts()).toHaveLength(1);
        expect(element("#summary-total-shifts").textContent).toBe("1");
    }));
});

describe("Shift notes", () => {
    const typeNote = (harness, index, text) => {
        const input = harness.elements(".note-input")[index];
        input.value = text;
        harness.fire(input, "input");
    };

    test("starts with one empty note and adds more only after one is filled in", () => withApp((harness) => {
        revealShiftDetails(harness);

        expect(harness.elements(".note-input")).toHaveLength(1);
        harness.element("#add-note").click();
        expect(harness.elements(".note-input")).toHaveLength(1);
        expect(harness.doc.activeElement).toBe(harness.element(".note-input"));

        typeNote(harness, 0, "One");
        harness.element("#add-note").click();
        expect(harness.elements(".note-input")).toHaveLength(2);
        typeNote(harness, 1, "Two");
        harness.element("#add-note").click();
        expect(harness.elements(".note-input")).toHaveLength(3);
        expect(harness.elements(".note-input")[2].getAttribute("aria-label")).toBe("Note 3");
    }));

    test("saves each note separately and ignores blank ones", () => withApp((harness) => {
        revealShiftDetails(harness);
        typeNote(harness, 0, "  Large party  ");
        harness.element("#add-note").click();
        harness.element("#add-note").click();
        typeNote(harness, 1, "   ");
        harness.element("#add-note").click();
        typeNote(harness, 1, "Slow close");
        harness.fillForm({ date: "2026-10-20", mealPeriod: "Dinner", job: "Server", clockIn: "16:00", clockOut: "22:00" });
        harness.submitForm();

        expect(harness.savedShifts()[0].notes).toEqual(["Large party", "Slow close"]);

        harness.openView("previous-shifts");
        const items = harness.elements(".card-note-list li").map((item) => item.textContent);
        expect(items).toEqual(["Large party", "Slow close"]);
    }));

    test("Enter adds the next note only when the current one has text, and Backspace on an empty note removes it", () => withApp((harness) => {
        revealShiftDetails(harness);
        const pressEnter = (target) => target.dispatchEvent(new harness.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        const first = harness.element(".note-input");
        first.focus();
        pressEnter(first);
        expect(harness.elements(".note-input")).toHaveLength(1);

        typeNote(harness, 0, "Something");
        pressEnter(first);

        expect(harness.elements(".note-input")).toHaveLength(2);
        expect(harness.doc.activeElement).toBe(harness.elements(".note-input")[1]);

        harness.doc.activeElement.dispatchEvent(new harness.win.KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));

        expect(harness.elements(".note-input")).toHaveLength(1);
        expect(harness.doc.activeElement).toBe(harness.element(".note-input"));
    }));

    test("removes a note with its button and keeps one empty row when all are removed", () => withApp((harness) => {
        revealShiftDetails(harness);
        typeNote(harness, 0, "One");
        harness.element("#add-note").click();
        typeNote(harness, 1, "Two");

        harness.elements(".note-remove")[0].click();
        expect(harness.elements(".note-input").map((input) => input.value)).toEqual(["Two"]);

        harness.element(".note-remove").click();
        expect(harness.elements(".note-input").map((input) => input.value)).toEqual([""]);
    }));

    test("restores notes when editing and shows legacy text notes as a single note", () => withApp({
        shifts: [makeShift({ id: 1, notes: ["First", "Second"] }), makeShift({ id: 2, date: "2026-10-21", notes: "Old single note" })],
    }, async (harness) => {
        harness.openView("previous-shifts");
        const cards = harness.elements(".shift-card");
        const legacy = cards.find((card) => card.textContent.includes("Old single note"));
        expect([...legacy.querySelectorAll(".card-note-list li")].map((item) => item.textContent)).toEqual(["Old single note"]);

        cards.find((card) => card.textContent.includes("Second")).querySelector(".edit-shift").click();
        expect(harness.elements(".note-input").map((input) => input.value)).toEqual(["First", "Second"]);

        harness.element("#cancel-form").click();
        await harness.respondToConfirmDialog(true);
        expect(harness.elements(".note-input").map((input) => input.value)).toEqual([""]);
    }));
});

describe("Number field focus", () => {
    test("selects a number field's contents when it receives focus", () => withApp({
        shifts: [makeShift()],
    }, ({ element, fire, openView }) => {
        openView("previous-shifts");
        element(".edit-shift").click();
        const foodSales = element('#flexible-report-list [data-report-field="foodSales"]');

        fire(foodSales, "focusin");

        expect(foodSales.dataset.selectedOnFocus).toBe("true");
    }));
});
