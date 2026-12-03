import { test, describe } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const context = {
    window: {},
};
const coordinatorSource = readFileSync(
    join(testDirectory, "../assets/js/shift-entry-coordinator.js"),
    "utf8",
);
vm.runInNewContext(coordinatorSource, context, {
    filename: "assets/js/shift-entry-coordinator.js",
});

const createCoordinator = (options = {}) => {
    const coordinator = context.window.ShiftEntryCoordinator.create(options);
    coordinator.requestFocus = () => {};
    return coordinator;
};

describe("ShiftEntryCoordinator", () => {
    describe("Mode Management", () => {
        test("starts in guided mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("guided");
            assert.strictEqual(coordinator.isGuided(), true);
            assert.strictEqual(coordinator.isManual(), false);
        });

        test("starts in manual mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("manual");
            assert.strictEqual(coordinator.isManual(), true);
            assert.strictEqual(coordinator.isGuided(), false);
        });

        test("throws on invalid mode", () => {
            const coordinator = createCoordinator();
            assert.throws(() => coordinator.startEntry("invalid"));
        });

        test("resets state when starting entry", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("guided");
            coordinator.isInReview = true;
            coordinator.currentStepIndex = 5;
            
            coordinator.startEntry("manual");
            assert.strictEqual(coordinator.isInReview, false);
            assert.strictEqual(coordinator.currentStepIndex, 0);
        });

        test("calls onModeChange callback when starting entry", () => {
            let callCount = 0;
            let lastMode = null;
            const coordinator = createCoordinator();
            coordinator.onModeChange = (data) => {
                callCount += 1;
                lastMode = data.mode;
            };

            coordinator.startEntry("guided");
            assert.strictEqual(callCount, 1);
            assert.strictEqual(lastMode, "guided");
        });
    });

    describe("Step Navigation - Forward", () => {
        test("uses provided visible steps and synchronizes its position", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];
            const coordinator = createCoordinator({ getSteps: () => steps });
            coordinator.startEntry("guided");

            coordinator.setPosition(step2, 0);

            assert.strictEqual(coordinator.getStep(), step2);
            assert.strictEqual(coordinator.getStepIndex(), 1);
            coordinator.setPosition(null, 9);
            assert.strictEqual(coordinator.getStep(), null);
            assert.strictEqual(coordinator.getStepIndex(), 2);
        });

        test("reports progress when advancing past date and workplace steps", () => {
            const progress = [];
            const steps = [
                { id: "shift-date-card", querySelector: () => null },
                { id: "shift-workplace-card", querySelector: () => null },
            ];
            const coordinator = createCoordinator({
                getSteps: () => steps,
                onProgress: (change) => progress.push(change),
            });
            coordinator.getIncompleteWorkplaceStatus = () => false;
            coordinator.startEntry("guided");
            coordinator.moveForward();

            assert.deepStrictEqual(
                progress.map(({ key, value }) => [key, value]),
                [["workplace", true], ["details", true]],
            );
        });

        test("reveals newly available steps before choosing the next position", () => {
            const step1 = { id: "shift-date-card", querySelector: () => null };
            const step2 = { id: "shift-workplace-card", querySelector: () => null };
            let workplaceVisible = false;
            const coordinator = createCoordinator({
                getSteps: () => workplaceVisible ? [step1, step2] : [step1],
                onProgress: ({ key, value }) => {
                    if (key === "workplace" && value) workplaceVisible = true;
                },
            });
            coordinator.getIncompleteWorkplaceStatus = () => true;
            coordinator.startEntry("guided");

            coordinator.moveForward();

            assert.strictEqual(coordinator.getStep(), step2);
            assert.strictEqual(coordinator.getStepIndex(), 1);
        });

        test("moves forward to next step", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");

            assert.strictEqual(coordinator.getStepIndex(), 0);
            const moved = coordinator.moveForward();
            assert.strictEqual(moved, true);
            assert.strictEqual(coordinator.getStepIndex(), 1);
            assert.strictEqual(coordinator.getStep(), step2);
        });

        test("does not move forward in manual mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("manual");
            const moved = coordinator.moveForward();
            assert.strictEqual(moved, false);
        });

        test("does not move forward if editor is open", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.getEditorOpenStatus = () => true;
            coordinator.startEntry("guided");

            const moved = coordinator.moveForward();
            assert.strictEqual(moved, false);
            assert.strictEqual(coordinator.getStepIndex(), 0);
        });

        test("calls onStepChange when moving forward", () => {
            let changeCount = 0;
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.onStepChange = () => { changeCount += 1; };
            coordinator.startEntry("guided");

            changeCount = 0;  // Reset count after startEntry
            coordinator.moveForward();
            assert.strictEqual(changeCount, 1);
        });

        test("resets auto-advance flag when moving forward", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");

            coordinator.autoAdvanceAttempted = true;
            coordinator.moveForward();
            assert.strictEqual(coordinator.autoAdvanceAttempted, false);
        });

        test("requests review when at end", () => {
            let reviewRequested = false;
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.onReviewModeRequested = () => { reviewRequested = true; };
            coordinator.startEntry("guided");

            coordinator.currentStepIndex = 1;  // Beyond last step
            const moved = coordinator.moveForward();
            assert.strictEqual(moved, true);
            assert.strictEqual(reviewRequested, true);
        });
    });

    describe("Step Navigation - Backward", () => {
        test("moves backward to previous step", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.currentStepIndex = 1;
            coordinator.currentStep = step2;

            const moved = coordinator.moveBackward();
            assert.strictEqual(moved, true);
            assert.strictEqual(coordinator.getStepIndex(), 0);
            assert.strictEqual(coordinator.getStep(), step1);
        });

        test("does not move backward in manual mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("manual");
            const moved = coordinator.moveBackward();
            assert.strictEqual(moved, false);
        });

        test("triggers back navigation at start", () => {
            let backNavigationTriggered = false;
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.onBackNavigation = () => { backNavigationTriggered = true; };
            coordinator.startEntry("guided");

            const moved = coordinator.moveBackward();
            assert.strictEqual(moved, false);
            assert.strictEqual(backNavigationTriggered, true);
        });

        test("resets auto-advance flag when moving backward", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.currentStepIndex = 1;
            coordinator.currentStep = step2;
            coordinator.autoAdvanceAttempted = true;

            coordinator.moveBackward();
            assert.strictEqual(coordinator.autoAdvanceAttempted, false);
        });
    });

    describe("Review Mode", () => {
        test("enters review mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("guided");
            assert.strictEqual(coordinator.inReviewMode(), false);

            coordinator.enterReview();
            assert.strictEqual(coordinator.inReviewMode(), true);
        });

        test("exits review mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("guided");
            coordinator.enterReview();
            assert.strictEqual(coordinator.inReviewMode(), true);

            coordinator.exitReview();
            assert.strictEqual(coordinator.inReviewMode(), false);
        });

        test("does not enter review in manual mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("manual");
            coordinator.enterReview();
            assert.strictEqual(coordinator.inReviewMode(), false);
        });

        test("calls onStepChange when entering review", () => {
            let changeCount = 0;
            const coordinator = createCoordinator();
            coordinator.onStepChange = () => { changeCount += 1; };
            coordinator.startEntry("guided");

            changeCount = 0;
            coordinator.enterReview();
            assert.strictEqual(changeCount, 1);
        });

        test("calls onStepChange when exiting review", () => {
            let changeCount = 0;
            const coordinator = createCoordinator();
            coordinator.onStepChange = () => { changeCount += 1; };
            coordinator.startEntry("guided");
            coordinator.enterReview();

            changeCount = 0;
            coordinator.exitReview();
            assert.strictEqual(changeCount, 1);
        });
    });

    describe("Draft Restoration", () => {
        test("restores guided mode from draft", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;

            coordinator.restoreFromDraft("guided", { id: "step2", index: 1, review: false });
            
            assert.strictEqual(coordinator.isGuided(), true);
            assert.strictEqual(coordinator.getStepIndex(), 1);
            assert.strictEqual(coordinator.inReviewMode(), false);
        });

        test("restores review mode from draft", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;

            coordinator.restoreFromDraft("guided", { id: "step1", index: 0, review: true });
            
            assert.strictEqual(coordinator.inReviewMode(), true);
        });

        test("handles manual mode restoration", () => {
            const coordinator = createCoordinator();
            coordinator.restoreFromDraft("manual", { id: "step1", index: 0, review: false });
            
            assert.strictEqual(coordinator.isManual(), true);
            assert.strictEqual(coordinator.getStepIndex(), 0);
        });

        test("calls onStepChange when restoring", () => {
            let changeCount = 0;
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.onStepChange = () => { changeCount += 1; };

            coordinator.restoreFromDraft("guided", { id: "step1", index: 0, review: false });
            assert.strictEqual(changeCount, 1);
        });
    });

    describe("State Capture", () => {
        test("captures current state for persistence", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");

            const state = coordinator.captureState();
            assert.strictEqual(state.mode, "guided");
            assert.strictEqual(state.step.index, 0);
            assert.strictEqual(state.step.review, false);
        });

        test("includes step id in captured state", () => {
            const step1 = { id: "my-step", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.currentStep = step1;  // Set current step

            const state = coordinator.captureState();
            assert.strictEqual(state.step.id, "my-step");
        });

        test("includes review flag in captured state", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.enterReview();

            const state = coordinator.captureState();
            assert.strictEqual(state.step.review, true);
        });
    });

    describe("Auto-Advance Decision", () => {
        test("allows auto-advance with required fields in guided mode", () => {
            const step1 = { 
                id: "step1", 
                querySelector: (selector) => selector === "[required]" ? {} : null 
            };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.currentStep = step1;  // Set current step

            const canAdvance = coordinator.canAutoAdvance();
            assert.strictEqual(canAdvance, true);
        });

        test("prevents auto-advance without required fields", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");

            const canAdvance = coordinator.canAutoAdvance();
            assert.strictEqual(canAdvance, false);
        });

        test("prevents duplicate auto-advance in same step", () => {
            const step1 = { 
                id: "step1", 
                querySelector: (selector) => selector === "[required]" ? {} : null 
            };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");

            coordinator.canAutoAdvance();  // First call
            const secondCall = coordinator.canAutoAdvance();  // Second call same step
            assert.strictEqual(secondCall, false);
        });

        test("prevents auto-advance in manual mode", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("manual");
            const canAdvance = coordinator.canAutoAdvance();
            assert.strictEqual(canAdvance, false);
        });

        test("prevents auto-advance in review mode", () => {
            const step1 = { 
                id: "step1", 
                querySelector: (selector) => selector === "[required]" ? {} : null 
            };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.enterReview();

            const canAdvance = coordinator.canAutoAdvance();
            assert.strictEqual(canAdvance, false);
        });
    });

    describe("Reset", () => {
        test("resets all state", () => {
            const coordinator = createCoordinator();
            coordinator.startEntry("guided");
            coordinator.currentStepIndex = 5;
            coordinator.isInReview = true;
            coordinator.autoAdvanceAttempted = true;

            coordinator.reset();

            assert.strictEqual(coordinator.mode, null);
            assert.strictEqual(coordinator.currentStepIndex, 0);
            assert.strictEqual(coordinator.isInReview, false);
            assert.strictEqual(coordinator.autoAdvanceAttempted, false);
            assert.strictEqual(coordinator.currentStep, null);
        });
    });

    describe("Helpers", () => {
        test("reads visible steps from the form and requests focus through the production module", () => {
            const focusable = {
                disabled: false,
                closest: () => null,
            };
            const firstStep = {
                id: "first-step",
                closest: () => null,
                contains: () => false,
                querySelectorAll: () => [],
            };
            const secondStep = {
                id: "second-step",
                closest: () => null,
                contains: () => false,
                querySelectorAll: () => [focusable],
            };
            let requestedElement = null;
            const coordinator = context.window.ShiftEntryCoordinator.create({
                getFormElement: () => ({
                    querySelectorAll: () => [firstStep, secondStep],
                }),
                onFocusRequest: ({ element }) => {
                    requestedElement = element;
                },
            });

            coordinator.startEntry("guided");
            coordinator.moveForward();

            assert.strictEqual(coordinator.getStepCount(), 2);
            assert.strictEqual(coordinator.getStep(), secondStep);
            assert.strictEqual(requestedElement, focusable);
        });

        test("getStepCount returns number of visible steps", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const step2 = { id: "step2", querySelector: () => null };
            const steps = [step1, step2];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;

            assert.strictEqual(coordinator.getStepCount(), 2);
        });

        test("getStep returns current step", () => {
            const step1 = { id: "step1", querySelector: () => null };
            const steps = [step1];

            const coordinator = createCoordinator();
            coordinator.getFormElement = () => ({ visibleSteps: steps });
            coordinator.getVisibleSteps = () => steps;
            coordinator.startEntry("guided");
            coordinator.currentStep = step1;  // Set current step

            assert.strictEqual(coordinator.getStep(), step1);
        });
    });
});
