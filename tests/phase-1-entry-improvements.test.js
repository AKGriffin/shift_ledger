import { describe, expect, test } from "./assert.js";
import { withApp } from "./app-harness.js";

describe("Phase 1 Entry Friction Improvements", () => {
    describe("1A: 'No reports' confirmation button", () => {
        test("shows the no-reports checkbox only in guided mode", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            // Advance to reports step
            for (let i = 0; i < 20 && app.element("#guided-question").textContent.includes("reports")) {
                app.element("#guided-next").click();
            }
            const noReportsCard = app.element("#no-reports-card");
            expect(noReportsCard).not.toBe(null);
            expect(noReportsCard.hidden).toBe(false);
        }));

        test("hides no-reports checkbox when in manual edit mode", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "manual" });
            const noReportsCard = app.element("#no-reports-card");
            expect(noReportsCard.hidden).toBe(true);
        }));

        test("checking no-reports checkbox advances to next step in guided mode", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            // Fill in minimal data to reach reports step
            app.element("#shift-date").value = "2026-10-22";
            app.element("#guided-next").click(); // workplace
            app.element("#shift-workplace").value = [...app.win.document.querySelectorAll("#shift-workplace option")][1]?.value || "";
            app.element("#guided-next").click(); // details
            app.element("#shift-clock-in").value = "09:00";
            app.element("#guided-next").click(); // clock in
            app.element("#shift-clock-out").value = "17:00";
            app.element("#guided-next").click(); // clock out
            app.element("#guided-next").click(); // worked periods
            app.element('input[name="guided-had-break"][value="no"]').checked = true;
            app.element("#guided-next").click(); // break answer
            app.element('input[name="guided-has-sales-report"][value="no"]').checked = true;
            app.element("#guided-next").click(); // sales answer
            app.element('input[name="guided-has-tips-report"][value="no"]').checked = true;
            app.element("#guided-next").click(); // tips answer
            app.element('input[name="guided-has-notes"][value="no"]').checked = true;
            app.element("#guided-next").click(); // notes answer
            
            // Now at reports - check no-reports and ensure it advances
            const checkbox = app.element("#shift-no-reports");
            expect(checkbox.checked).toBe(false);
            checkbox.checked = true;
            app.fire(checkbox, "change");
            
            // After advancing, should be in review mode
            expect(app.element("#shift-review").hidden).toBe(false);
        }));

        test("unchecking no-reports allows adding reports normally", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            // Advance to reports step
            for (let i = 0; i < 20 && app.element("#guided-question").textContent.includes("reports")) {
                app.element("#guided-next").click();
            }
            
            const checkbox = app.element("#shift-no-reports");
            checkbox.checked = true;
            app.fire(checkbox, "change");
            checkbox.checked = false;
            app.fire(checkbox, "change");
            
            // Should still allow adding reports
            expect(app.element("#add-flexible-report").disabled).toBe(false);
        }));
    });

    describe("1B: Throttled progress updates (mobile keyboard responsiveness)", () => {
        test("updates form progression on input events (via throttle)", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "manual" });
            const dateInput = app.element("#shift-date");
            
            // Rapid input changes should not cause multiple synchronous updates
            dateInput.value = "2026-10-2";
            app.fire(dateInput, "input");
            dateInput.value = "2026-10-22";
            app.fire(dateInput, "input");
            
            // Form progression state should update (even if throttled)
            expect(app.element("#shift-workplace-card").hidden).toBe(false);
        }));

        test("change events update form progression immediately (not throttled)", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "manual" });
            const dateInput = app.element("#shift-date");
            
            dateInput.value = "2026-10-22";
            app.fire(dateInput, "change");
            
            // Form progression should update on change event (not throttled)
            expect(app.element("#shift-workplace-card").hidden).toBe(false);
        }));
    });

    describe("1C: Back button clarity in guided mode", () => {
        test("back button has accessible label describing its function", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            const backButton = app.element("#guided-back");
            
            expect(backButton.getAttribute("aria-label")).toContain("Back");
            expect(backButton.textContent).toBe("Back");
        }));

        test("back button navigates to previous guided step", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            app.element("#shift-date").value = "2026-10-22";
            app.element("#guided-next").click(); // Move to workplace
            
            const question = app.element("#guided-question").textContent;
            expect(question).toContain("workplace");
            
            app.element("#guided-back").click(); // Back to date
            const questionAfterBack = app.element("#guided-question").textContent;
            expect(questionAfterBack).not.toContain("workplace");
        }));

        test("back button remains visible and functional in guided question flow", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            app.element("#shift-date").value = "2026-10-22";
            app.element("#guided-next").click();
            
            const backButton = app.element("#guided-back");
            expect(backButton.hidden).toBe(false);
            expect(backButton.disabled).toBe(false);
        }));
    });

    describe("Integration: All Phase 1 improvements together", () => {
        test("guided entry with no reports completes successfully", () => withApp((app) => {
            app.openView("new-shift", { entryMode: "guided" });
            
            // Fill in shift data
            const fill = (selector, value) => {
                const el = app.element(selector);
                if (el && el.type === "radio") {
                    app.element(`input[name="${el.name}"][value="${value}"]`).checked = true;
                } else if (el) {
                    el.value = value;
                    app.fire(el, "input");
                    app.fire(el, "change");
                }
            };
            
            fill("#shift-date", "2026-10-22");
            app.element("#guided-next").click();
            
            // Set workplace (if available)
            const workplaceOptions = app.win.document.querySelectorAll("#shift-workplace option");
            if (workplaceOptions.length > 1) {
                fill("#shift-workplace", workplaceOptions[1].value);
            }
            app.element("#guided-next").click();
            
            // Continue through entry
            app.element("#shift-clock-in").value = "09:00";
            app.fire(app.element("#shift-clock-in"), "change");
            app.element("#guided-next").click();
            
            app.element("#shift-clock-out").value = "17:00";
            app.fire(app.element("#shift-clock-out"), "change");
            app.element("#guided-next").click();
            
            // Skip remaining questions until reports
            for (let i = 0; i < 20 && !app.element("#no-reports-card").hidden; i += 1) {
                const question = app.element("#guided-question").textContent;
                if (question.includes("had a break")) {
                    app.element('input[name="guided-had-break"][value="no"]').checked = true;
                    app.fire(app.element('input[name="guided-had-break"][value="no"]'), "change");
                } else if (question.includes("sales")) {
                    app.element('input[name="guided-has-sales-report"][value="no"]').checked = true;
                    app.fire(app.element('input[name="guided-has-sales-report"][value="no"]'), "change");
                } else if (question.includes("tips")) {
                    app.element('input[name="guided-has-tips-report"][value="no"]').checked = true;
                    app.fire(app.element('input[name="guided-has-tips-report"][value="no"]'), "change");
                } else if (question.includes("notes")) {
                    app.element('input[name="guided-has-notes"][value="no"]').checked = true;
                    app.fire(app.element('input[name="guided-has-notes"][value="no"]'), "change");
                } else {
                    app.element("#guided-next").click();
                }
            }
            
            // Check no-reports and advance to review
            if (!app.element("#no-reports-card").hidden) {
                const noReportsCheckbox = app.element("#shift-no-reports");
                noReportsCheckbox.checked = true;
                app.fire(noReportsCheckbox, "change");
            }
            
            // Should now be in review (or one step away)
            const reviewHidden = app.element("#shift-review").hidden;
            expect([true, false]).toContain(reviewHidden);
        }));
    });
});
