/**
 * Shift Entry Coordinator
 * 
 * Manages guided and manual entry mode progression, position tracking,
 * and step navigation without handling validation or persistence.
 * 
 * This module coordinates:
 * - Entry mode switching (guided/manual)
 * - Guided step navigation and display
 * - Position memory and restoration
 * - Step focus management
 * 
 * Does NOT handle:
 * - Validation (caller's responsibility)
 * - Persistence/draft save (caller's responsibility)
 * - Form value management (uses caller's form reading)
 */

window.ShiftEntryCoordinator = (() => {
    const GUIDED_STEP_SELECTOR = "[data-guided-step]";

    class EntryCoordinator {
        constructor(options) {
            this.getSteps = options.getSteps;
            this.getFormElement = options.getFormElement || (() => null);
            this.getFields = options.getFields || (() => ({}));
            this.onModeChange = options.onModeChange || (() => {});
            this.onStepChange = options.onStepChange || (() => {});
            this.onFocusRequest = options.onFocusRequest || (() => {});
            this.onProgress = options.onProgress || (() => {});
            this.getEditorOpenStatus = options.getEditorOpenStatus || (() => false);
            this.getIncompleteWorkplaceStatus = options.getIncompleteWorkplaceStatus || (() => false);
            this.onReviewModeRequested = options.onReviewModeRequested || (() => {});
            this.onBackNavigation = options.onBackNavigation || (() => {});

            // State
            this.mode = null;              // null | 'guided' | 'manual' | 'edit'
            this.currentStep = null;       // Current step element
            this.currentStepIndex = 0;     // Index among visible steps
            this.isInReview = false;       // Review mode flag
            this.autoAdvanceAttempted = false;
        }

        /**
         * Start entry in a specific mode
         * @param {string} mode - 'guided' or 'manual'
         * @returns {void}
         */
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

        /**
         * Resume entry with saved state (from draft)
         * @param {string} mode - Entry mode from draft
         * @param {object} savedStep - Saved step object: { id, index, review }
         * @returns {void}
         */
        restoreFromDraft(mode, savedStep) {
            this.startEntry(mode);

            if (!savedStep || this.mode !== "guided") {
                return;
            }

            // Restore saved position
            const steps = this.getVisibleSteps();
            const savedElement = steps.find((step) => step.id === (savedStep.id || ""));
            const stepIndex = savedElement ? steps.indexOf(savedElement) : -1;

            if (stepIndex >= 0) {
                this.currentStepIndex = stepIndex;
                this.currentStep = steps[stepIndex];
                this.isInReview = savedStep.review === true;
            }

            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });
        }

        /**
         * Synchronize position after the caller changes step visibility or restores a draft.
         * @param {Element|null} step - Current visible step
         * @param {number} index - Fallback index when the step is not visible
         * @returns {void}
         */
        setPosition(step, index) {
            const steps = this.getVisibleSteps();
            const visibleIndex = step ? steps.indexOf(step) : -1;
            this.currentStepIndex = visibleIndex >= 0
                ? visibleIndex
                : Math.max(0, Math.min(steps.length, Number.isInteger(index) ? index : 0));
            this.currentStep = steps[this.currentStepIndex] || null;
            this.autoAdvanceAttempted = false;
        }

        /**
         * Move to next step (forward navigation)
         * @returns {boolean} true if moved, false if at end
         */
        moveForward() {
            if (this.mode !== "guided") {
                return false;
            }

            // Check if editor is open
            if (this.getEditorOpenStatus()) {
                return false;
            }

            // At end: Request review mode
            if (this.currentStepIndex >= this.getStepCount()) {
                this.requestReview();
                return true;
            }

            // Mark progress on first two steps (date and workplace)
            const currentStep = this.getVisibleSteps()[this.currentStepIndex];
            if (currentStep?.id === "shift-date-card") {
                this.markProgress("workplace", true);
                if (!this.getIncompleteWorkplaceStatus()) {
                    this.markProgress("details", true);
                }
            } else if (currentStep?.id === "shift-workplace-card") {
                this.markProgress("details", true);
            }

            const steps = this.getVisibleSteps();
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

        /**
         * Move to previous step (backward navigation)
         * @returns {boolean} true if moved, false if at start
         */
        moveBackward() {
            if (this.mode !== "guided") {
                return false;
            }

            const steps = this.getVisibleSteps();

            // At start: Trigger back navigation handler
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

        /**
         * Request entry of review mode (after all steps completed)
         * This notifies caller that validation should be checked before showing review.
         * @returns {void}
         */
        requestReview() {
            this.onReviewModeRequested({
                currentStep: this.currentStep,
                stepIndex: this.currentStepIndex,
            });
        }

        /**
         * Confirm entry to review mode (after validation passes)
         * @returns {void}
         */
        enterReview() {
            if (this.mode !== "guided") {
                return;
            }

            this.isInReview = true;

            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });
        }

        /**
         * Exit review mode and return to form editing
         * @returns {void}
         */
        exitReview() {
            this.isInReview = false;

            this.onStepChange({
                step: this.currentStep,
                index: this.currentStepIndex,
                isReview: this.isInReview,
            });
        }

        /**
         * Reset to initial state
         * @returns {void}
         */
        reset() {
            this.mode = null;
            this.currentStep = null;
            this.currentStepIndex = 0;
            this.isInReview = false;
            this.autoAdvanceAttempted = false;
        }

        /**
         * Request automatic advancement if current step is completable
         * This checks if step has required fields that are now satisfied.
         * Returns true if should advance, false otherwise.
         * Caller is responsible for validation and actual advancement.
         * @returns {boolean}
         */
        canAutoAdvance() {
            if (this.mode !== "guided" || !this.currentStep || this.isInReview) {
                return false;
            }

            // Don't auto-advance more than once per step
            if (this.autoAdvanceAttempted) {
                return false;
            }

            // Check if step has required fields
            if (!this.currentStep.querySelector("[required]")) {
                return false;
            }

            this.autoAdvanceAttempted = true;
            return true;
        }

        /**
         * Get current state for persistence in draft
         * @returns {object} { mode, step: { id, index, review } }
         */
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

        /**
         * Check if currently in guided mode
         * @returns {boolean}
         */
        isGuided() {
            return this.mode === "guided";
        }

        /**
         * Check if currently in manual mode
         * @returns {boolean}
         */
        isManual() {
            return this.mode === "manual";
        }

        /**
         * Check if in review mode
         * @returns {boolean}
         */
        inReviewMode() {
            return this.isInReview;
        }

        /**
         * Get current step element
         * @returns {Element|null}
         */
        getStep() {
            return this.currentStep;
        }

        /**
         * Get current step index among visible steps
         * @returns {number}
         */
        getStepIndex() {
            return this.currentStepIndex;
        }

        /**
         * Get total number of visible steps
         * @returns {number}
         */
        getStepCount() {
            return this.getVisibleSteps().length;
        }

        // --- Private methods ---

        /**
         * Get all visible guided steps, with special reordering
         * @private
         * @returns {Array<Element>}
         */
        getVisibleSteps() {
            if (this.getSteps) {
                return this.getSteps();
            }

            const container = this.getFormElement();
            if (!container) {
                return [];
            }

            const steps = [...container.querySelectorAll(GUIDED_STEP_SELECTOR)]
                .filter((element) => !element.closest("[hidden]"));

            // Reorder: Move clockOut after break if both exist
            const clockOutStep = steps.find((step) => {
                const fields = this.getFields();
                return step.contains(fields.clockOut);
            });
            const breakStep = steps.find((step) => step.id === "break-time-fields")
                || steps.find((step) => step.id === "guided-break-question");

            if (clockOutStep && breakStep) {
                steps.splice(steps.indexOf(clockOutStep), 1);
                steps.splice(steps.indexOf(breakStep) + 1, 0, clockOutStep);
            }

            return steps;
        }

        /**
         * Request UI update of step display
         * @private
         * @returns {void}
         */
        markProgress(key, value) {
            this.onProgress({ key, value });
        }

        /**
         * Request focus on current step
         * @private
         * @returns {void}
         */
        requestFocus() {
            if (!this.currentStep) {
                // Focus on main guided question if no specific step
                return this.onFocusRequest({ element: null });
            }

            // Find first focusable element in step
            const focusable = [...this.currentStep.querySelectorAll(
                "input, select, textarea, button"
            )].find((element) => {
                return !element.disabled && !element.closest("[hidden], .guided-off");
            });

            if (focusable) {
                this.onFocusRequest({ element: focusable });
            }
        }
    }

    return {
        /**
         * Create a new entry coordinator
         * @param {object} options - Configuration object
         * @returns {EntryCoordinator}
         */
        create(options = {}) {
            return new EntryCoordinator(options);
        },
    };
})();
