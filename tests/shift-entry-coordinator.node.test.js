import { test, describe } from "node:test";
import assert from "node:assert";

// Mock the coordinator module for Node testing
const createCoordinator = () => {
    const GUIDED_STEP_SELECTOR = "[data-guided-step]";

    class EntryCoordinator {
        constructor(options) {
            this.getSteps = options.getSteps || (() => []);
            this.getFormElement = options.getFormElement || (() => null);
            this.getFields = options.getFields || (() => ({}));
            this.onModeChange = options.onModeChange || (() => {});
            this.onStepChange = options.onStepChange || (() => {});
            this.onFocusRequest = options.onFocusRequest || (() => {});
            this.getEditorOpenStatus = options.getEditorOpenStatus || (() => false);
            this.getIncompleteWorkplaceStatus = options.getIncompleteWorkplaceStatus || (() => false);
            this.onReviewModeRequested = options.onReviewModeRequested || (() => {});
            this.onBackNavigation = options.onBackNavigation || (() => {});

            this.mode = null;
            this.currentStep = null;
            this.currentStepIndex = 0;
            this.isInReview = false;
            this.autoAdvanceAttempted = false;
        }

        startEntry(mode) {
            if (mode !== "guided" && mode !== "manual") {
                throw new Error(`Invalid entry mode: ${mode}`);
            }
            this.mode = mode;
            this.currentStep = null;
            this.currentStepIndex = 0;
            this.isInReview = false;
            this.autoAdvanceAttempted = false;
            this.onModeChange({
                mode: this.mode,
                isGuided: mode === "guided",
            });
        }

        restoreFromDraft(mode, savedStep) {
            this.startEntry(mode);
            if (!savedStep || this.mode !== "guided") {
                return;
            }
            const steps = this.getVisibleSteps();
            if (savedStep.id && savedStep.index >= 0 && savedStep.index < steps.length) {
                this.currentStepIndex = savedStep.index;
                this.currentStep = steps[savedStep.index];
                this.isInReview = savedStep.review === true;
            }
            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });
        }

        moveForward() {
            if (this.mode !== "guided") return false;
            if (this.getEditorOpenStatus()) return false;

            const steps = this.getVisibleSteps();
            if (this.currentStepIndex >= steps.length) {
                this.requestReview();
                return true;
            }

            const currentStep = steps[this.currentStepIndex];
            if (currentStep?.id === "shift-date-card") {
                if (!this.getIncompleteWorkplaceStatus()) {
                    // mark progress
                }
            }

            this.autoAdvanceAttempted = false;
            this.currentStepIndex = Math.max(0, Math.min(steps.length, this.currentStepIndex + 1));
            this.currentStep = steps[this.currentStepIndex] || null;

            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });

            this.requestFocus();
            return true;
        }

        moveBackward() {
            if (this.mode !== "guided") return false;
            const steps = this.getVisibleSteps();
            if (this.currentStepIndex === 0) {
                this.onBackNavigation();
                return false;
            }

            this.autoAdvanceAttempted = false;
            this.currentStepIndex = Math.max(0, this.currentStepIndex - 1);
            this.currentStep = steps[this.currentStepIndex];

            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });

            this.requestFocus();
            return true;
        }

        requestReview() {
            this.onReviewModeRequested({
                currentStep: this.currentStep,
                stepIndex: this.currentStepIndex,
            });
        }

        enterReview() {
            if (this.mode !== "guided") return;
            this.isInReview = true;
            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });
        }

        exitReview() {
            this.isInReview = false;
            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });
        }

        reset() {
            this.mode = null;
            this.currentStep = null;
            this.currentStepIndex = 0;
            this.isInReview = false;
            this.autoAdvanceAttempted = false;
        }

        canAutoAdvance() {
            if (this.mode !== "guided" || !this.currentStep || this.isInReview) return false;
            if (this.autoAdvanceAttempted) return false;
            if (!this.currentStep.querySelector?.("[required]")) return false;
            this.autoAdvanceAttempted = true;
            return true;
        }

        captureState() {
            return {
                mode: this.mode,
                step: {
                    id: this.currentStep?.id || "",
                    index: this.currentStepIndex,
                    review: this.isInReview,
                },
            };
        }

        isGuided() { return this.mode === "guided"; }
        isManual() { return this.mode === "manual"; }
        inReviewMode() { return this.isInReview; }
        getStep() { return this.currentStep; }
        getStepIndex() { return this.currentStepIndex; }

        getStepCount() {
            return this.getVisibleSteps().length;
        }

        getVisibleSteps() {
            const container = this.getFormElement();
            if (!container) return [];
            return container.visibleSteps || [];
        }

        requestFocus() {
            if (!this.currentStep) return this.onFocusRequest({ element: null });
            const focusable = this.currentStep.focusableElement || null;
            if (focusable) this.onFocusRequest({ element: focusable });
        }
    }

    return new EntryCoordinator({});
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
