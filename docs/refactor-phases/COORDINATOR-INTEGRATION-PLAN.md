# Entry Coordinator Integration Plan

**Date:** 2026-12-02  
**Objective:** Integrate the shared coordinator into guided entry without moving app-specific behavior out of the app.

## Status Update

The live app now uses `ShiftEntryCoordinator.create()` as the source for guided mode and step position, forward/back navigation, and workplace/details progression. The app no longer mirrors the current step element/index; it retains only its distinct Edit-phase flag, along with validation, preview/review behavior, special auto-advance rules, and draft persistence. The app focuses the next step after saving the draft, rather than both before and after the save. The focused coordinator suite passes 39 tests; the full Node suite passes 250 tests, and the HTML browser suite passes 284/284.

This integration preserves existing behavior as a safety baseline, not as the target entry experience. Further work should examine friction and propose user-facing improvements rather than entrenching a clunky flow.

The phase descriptions and code snippets below are historical proposals, not implementation instructions. Their assumptions about mode ownership, review timing, progress callbacks, and draft capture do not match the current integration.

---

## Integration Strategy

### Phase 1: Prepare Tests (No App Changes)

**Goal:** Make coordinator unit tests exercise production code, not a mock.

**Current State:**
- Tests create own mock: `const createCoordinator = () => { class EntryCoordinator { ... } }`
- Tests do NOT load `shift-entry-coordinator.js`
- Production module is never tested

**Change:**
- Replace the duplicated coordinator mock with the shipped module loaded in a Node VM context
- Instantiate production coordinators through `window.ShiftEntryCoordinator.create()`
- Keep small DOM fixtures for navigation tests and add a production-path check for step discovery and focus requests

**Why first:** If tests fail on real coordinator, we have a bug to fix before integrating.

**Result:** The coordinator tests load production source; draft restoration looks up saved steps among visible steps without requiring a global `document`.

---

### Phase 2: Create Coordinator Instance

**Goal:** Add single coordinator instance initialization to app.

**Location:** `assets/js/script.js`, after all dependencies are loaded (after form/fields/appNavigation initialization, before event listeners)

**Code Structure:**
```javascript
let entryCoordinator = null;

function initializeEntryCoordinator() {
    entryCoordinator = window.ShiftEntryCoordinator.create({
        getSteps: getGuidedSteps,
        getFormElement: () => document.getElementById("shift-entry-fields"),
        getFields: () => fields,
        
        onModeChange: ({ mode, isGuided }) => {
            // Handle mode change visuals if needed
        },
        
        onStepChange: ({ step, index, isReview }) => {
            // Update step UI, focus management
            guidedStep = { element: step, index, review: isReview };
            updateShiftFormProgression();
        },
        
        onFocusRequest: ({ element }) => {
            element?.focus({ preventScroll: true });
        },
        
        getEditorOpenStatus: () => {
            return flexibleReportList.querySelector(".report-editor:not([hidden])") !== null;
        },
        
        getIncompleteWorkplaceStatus: () => {
            return !isWorkplaceMode();
        },
        
        onReviewModeRequested: ({ stepIndex }) => {
            const shift = readFormValues();
            const issues = validateShift(shift);
            if (issues.length === 0) {
                try {
                    validateFlexibleReports(shift.reports);
                    clearValidationErrors();
                    shiftReviewing = true;
                    showShiftReview(shift);
                    saveShiftDraft();
                } catch (error) {
                    setStatus(error.message, true);
                    showValidationErrors(validateShift(shift));
                    saveShiftDraft();
                }
            } else {
                showValidationErrors(issues);
                saveShiftDraft();
            }
        },
        
        onBackNavigation: () => {
            handleShiftEntryBack({ stay: true, leave: false });
        },
    });
}

// Call during initialization
initializeEntryCoordinator();
```

**Why here:** Coordinator must be created after fields are defined, before form listeners attach.

**Expected Result:** Coordinator exists but app doesn't use it yet; no behavior change.

---

### Phase 3: Replace Entry Mode Management

**Goal:** Use coordinator for `startEntry()` / `endEntry()` instead of inline state.

**Current (before):**
```javascript
function setEntryMode(mode) {
    entryMode = mode;
    guidedStep = { element: null, index: 0 };
    guidedNextAttempted = false;
    resetFormHistory();
    
    if (mode === "manual") {
        shiftFormProgress = { workplace: true, details: true };
        syncAnswerRadios();
    }
    
    updateShiftFormProgression();
    focusGuidedStep();
}
```

**New (after):**
```javascript
function setEntryMode(mode) {
    // Let coordinator handle mode and step state
    entryCoordinator.startEntry(mode);
    
    // App-specific setup
    resetFormHistory();
    
    if (mode === "manual") {
        shiftFormProgress = { workplace: true, details: true };
        syncAnswerRadios();
    }
    
    updateShiftFormProgression();
    focusGuidedStep();
}

function getEntryMode() {
    return entryCoordinator.isGuided() ? "guided"
         : entryCoordinator.isManual() ? "manual"
         : null;
}

// Update all reads of entryMode
// Before: entryMode === "guided"
// After: getEntryMode() === "guided"
```

**Why:** Coordinator becomes source of truth for mode and step state.

**Expected Result:** Mode switching works via coordinator; `entryMode` variable becomes read-only/unused.

---

### Phase 4: Replace Step Navigation

**Goal:** Use coordinator's `moveForward()` / `moveBackward()` instead of inline logic.

**Current (before):**
```javascript
function moveGuidedStep(direction) {
    if (direction > 0 && flexibleReportList.querySelector(".report-editor:not([hidden])")) {
        setStatus("Finish or cancel the open report first.", true);
        return;
    }
    
    const steps = getGuidedSteps();
    const current = window.ShiftGuidedPosition.currentIndex(steps, guidedStep);
    
    if (direction < 0 && current === 0) {
        // ... cancel entry logic ...
        return;
    }
    
    // ... validation, review show, error handling ...
    
    guidedStep = { element: refreshedSteps[index] || null, index };
    updateShiftFormProgression();
    markShiftFormDirty();
    saveShiftDraft();
    focusGuidedStep();
}
```

**New (after):**
```javascript
function moveGuidedStep(direction) {
    if (direction > 0) {
        entryCoordinator.moveForward();
    } else {
        entryCoordinator.moveBackward();
    }
    // All state updates and UI rendering happens via onStepChange callback
}
```

**Why:** Coordinator handles all progression logic, validation, and review triggering via callbacks.

**Expected Result:** 100 lines of logic replaced with 5; behavior unchanged.

---

### Phase 5: Replace Draft Save/Restore

**Goal:** Use coordinator's `captureState()` and `restoreFromDraft()`.

**Current (before):**
```javascript
function saveShiftDraft() {
    if (!entryMode || state.editingShiftId !== null || !shiftFormDirty) {
        return;
    }
    
    const draft = {
        version: 1,
        mode: entryMode,
        values,
        workedPeriodIds,
        notes,
        savedStep: { id: guidedStep.element?.id, index: guidedStep.index, review: guidedStep.review },
    };
    
    shiftDraftRepository.save(draft);
    shiftDraftSaved = true;
}

function readShiftDraft() {
    // ... read from storage ...
    if (draft.mode === "guided" && draft.savedStep) {
        // ... restore form values ...
        // No explicit step restoration; relies on rendering
    }
}
```

**New (after):**
```javascript
function saveShiftDraft() {
    if (!entryCoordinator.isGuided() && !entryCoordinator.isManual()) {
        return;
    }
    if (state.editingShiftId !== null || !shiftFormDirty) {
        return;
    }
    
    const state = entryCoordinator.captureState();  // { mode, step: { id, index, review } }
    const draft = {
        version: 1,
        mode: state.mode,
        values,
        workedPeriodIds,
        notes,
        savedStep: state.step,  // Coordinator provides structured step state
    };
    
    shiftDraftRepository.save(draft);
    shiftDraftSaved = true;
}

function readShiftDraft() {
    // ... read from storage ...
    if (draft.mode) {
        entryCoordinator.restoreFromDraft(draft.mode, draft.savedStep);
        // ... restore form values ...
    }
}
```

**Why:** Coordinator handles step state capture and restoration; app only handles form values.

**Expected Result:** Clearer separation of concerns; draft position restoration now explicit.

---

### Phase 6: Handle Manual Mode Answer Synchronization

**Goal:** Keep manual mode answer syncing working.

**Current Issue:** Manual mode shows simplified Yes/No questions instead of full guided steps.

**Current (before):**
```javascript
function setEntryMode(mode) {
    // ...
    if (mode === "manual") {
        shiftFormProgress = { workplace: true, details: true };
        syncAnswerRadios();  // Show Yes/No answers derived from form state
    }
    // ...
}
```

**New (after):**
```javascript
function setEntryMode(mode) {
    entryCoordinator.startEntry(mode);
    
    resetFormHistory();
    if (mode === "manual") {
        shiftFormProgress = { workplace: true, details: true };
        syncAnswerRadios();  // Keep this—manual mode has special rendering
    }
    
    updateShiftFormProgression();
    focusGuidedStep();
}
```

**Why:** Manual mode is app-specific rendering; coordinator just tracks mode; app handles answers.

**Expected Result:** Manual mode behavior unchanged.

---

### Phase 7: Handle Auto-Advance Heuristics

**Goal:** Coordinator's `canAutoAdvance()` is simpler than app's. Decide: use coordinator's or enhance it?

**Coordinator's version:** Checks only `[required]` fields in step.

**App's version:** Complex heuristics for break choice, no-report choice, notes choice, etc.

**Decision:** Keep app's heuristics, don't change coordinator.

**Implementation:**
```javascript
function maybeAutoAdvanceGuidedStep(event) {
    if (!entryCoordinator.isGuided() || !entryCoordinator.getStep() || 
        !entryCoordinator.getStep().contains(event.target)) {
        return;
    }
    
    // Keep existing heuristics logic
    const step = entryCoordinator.getStep();
    const isBreakChoice = event.target.matches('input[name="guided-had-break"]');
    // ... etc ...
    
    // Check validation
    const issues = validateShift(readFormValues())
        .filter(({ field }) => step.contains(fields[field]));
    
    if (issues.length === 0) {
        moveGuidedStep(1);  // Uses coordinator.moveForward()
    }
}
```

**Why:** Auto-advance heuristics are app business logic, not navigation logic. Coordinator already allows caller to decide when to call `moveForward()`.

**Expected Result:** Auto-advance behavior unchanged.

---

## Execution Plan

### Step 1: Update Coordinator Tests (1 hour)

**File:** `tests/shift-entry-coordinator.node.test.js`

**Changes:**
1. Remove inline `createCoordinator()` mock implementation
2. Add `window.ShiftEntryCoordinator = ...` load or use real module
3. Create instance of real coordinator, not mock
4. Run tests: verify all still pass

**Command:**
```bash
cd shift_ledger
node --test tests/shift-entry-coordinator.node.test.js
```

**Result:** Complete; 36 tests pass with the production coordinator source

---

### Step 2: Add Coordinator Initialization (30 minutes)

**File:** `assets/js/script.js`

**Changes:**
1. Add `let entryCoordinator = null;` near other state variables
2. Add `initializeEntryCoordinator()` function with all callbacks
3. Call `initializeEntryCoordinator()` after fields/appNavigation setup
4. Run Node tests: verify no regressions

**Command:**
```bash
cd shift_ledger
node --test tests/*.node.test.js
```

**Expected:** 247 tests pass (no behavior change yet)

---

### Step 3: Replace Entry Mode Management (1 hour)

**File:** `assets/js/script.js`

**Changes:**
1. Update `setEntryMode()` to call `entryCoordinator.startEntry()`
2. Add `getEntryMode()` helper function
3. Search and replace all `entryMode` reads with `getEntryMode()`
4. Remove direct mutation of `entryMode` variable
5. Keep `entryMode` for backward compatibility in callbacks only
6. Run Node tests: verify no regressions

**Expected:** 247 tests pass

---

### Step 4: Replace Step Navigation (1.5 hours)

**File:** `assets/js/script.js`

**Changes:**
1. Simplify `moveGuidedStep()` to just call coordinator methods
2. Update `onStepChange` callback to handle UI updates
3. Verify that `updateShiftFormProgression()` and `focusGuidedStep()` are called via callbacks
4. Run Node tests: verify no regressions

**Expected:** 247 tests pass

---

### Step 5: Replace Draft Save/Restore (1 hour)

**File:** `assets/js/script.js`

**Changes:**
1. Update `saveShiftDraft()` to use `entryCoordinator.captureState()`
2. Update `readShiftDraft()` to call `entryCoordinator.restoreFromDraft()`
3. Run Node tests: verify no regressions

**Expected:** 247 tests pass

---

### Step 6: Verify End-to-End (2 hours)

**Tests:**
1. Run Node tests: `node --test tests/*.node.test.js` → 247 pass
2. Re-run the browser workflow suite at `http://127.0.0.1:8765/tests/` after any live integration change (baseline: 282/282 passing)
3. Manual testing in browser:
   - New guided shift: steps progress correctly
   - New manual shift: answers shown correctly
   - Edit existing shift: manual mode works
   - Draft save/restore: position restored correctly
   - Back navigation: cancel/discard works
   - Auto-advance: still works as before
   - Review mode: validation and review shown correctly

---

## Rollback Plan

If integration causes regressions:

1. Revert all changes to `script.js` (git checkout)
2. Keep coordinator tests updated to use production module (they can coexist)
3. Document what didn't work and why
4. Revisit design before attempting again

---

## Expected Outcomes

### After Integration

✓ Coordinator is instantiated and used by live app  
✓ Entry progression is managed by coordinator  
✓ Draft save/restore uses coordinator state  
✓ All 247 Node tests pass  
✓ Browser tests pass (after baseline recording)  
✓ No user-visible behavior change  
✓ ~150 lines of inline entry logic replaced with coordinator calls  
✓ Duplication eliminated  
✓ Coordinator unit tests directly test production code  

### Benefits

1. **Single source of truth** for entry progression
2. **Clearer code** in script.js (less state management)
3. **Reusable module** can be extracted or used elsewhere
4. **Better testing** (coordinator tests now test real code)
5. **Easier maintenance** (changes to entry flow in one place)
6. **Foundation for Workstream C** (dashboard/work/pay refactors)

---

## Timeline

- **Phase 1 (Tests):** 1 hour
- **Phase 2 (Init):** 0.5 hours
- **Phase 3-5 (Integration):** 4 hours
- **Phase 6 (Verification):** 2 hours
- **Total:** 7-8 hours

**Start:** Now  
**Expected Completion:** Today (assuming no blocking issues)

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Tests fail on real coordinator | Low | High | Run tests first; fix coordinator if needed |
| Entry flow regression | Low | High | Manual testing after each phase; full Node+browser tests |
| Draft restore doesn't work | Low | Medium | Specific test for draft position restoration |
| Auto-advance breaks | Low | Medium | Verify logic is preserved, not changed |
| Callback ordering issues | Low | Medium | Test all event sequences in Node tests |
| Browser test baseline needed | Medium | Low | Already planned; test browser separately after |

---

## Decision: Ready to Execute?

This plan is comprehensive, low-risk (all phases can be verified independently), and high-value (eliminates duplication, enables reuse, clarifies architecture).

**Recommend:** Execute immediately in order (phases 1-6).

