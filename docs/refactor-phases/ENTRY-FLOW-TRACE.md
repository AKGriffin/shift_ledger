# Entry Flow Trace: Actual Implementation vs. Entry Coordinator

**Date:** 2026-12-02  
**Status:** Historical pre-integration flow trace  
**Key Finding:** At the time this trace was written, the entry coordinator was loaded but not instantiated.

## Verification Update

This trace predates live integration. The app now uses the production coordinator for guided mode, position/navigation, and progression; it keeps validation, review preview, special auto-advance, and draft persistence app-owned. Current verification: 39 focused coordinator tests, 250 Node tests, and 283 browser tests pass. Treat the options and recommendations below as historical.

---

## Executive Summary

The **shift entry coordinator** (`shift-entry-coordinator.js`) is a comprehensive, well-designed module for managing guided step progression. However:

1. **It is NOT used by the live app** — The coordinator is loaded (line 1265 of index.html) but never instantiated
2. **The app has its own parallel implementation** — script.js manages entry mode, guided steps, and progression independently
3. **Unit tests were previously mock-based** — Phase 1 has since changed them to load the shipped module
4. **This creates duplication** — Two separate implementations of the same workflow exist in the codebase

### Decision Required

For Workstream B, we must decide:
- **Option A:** Integrate the coordinator into the live app (uses existing tests, eliminates duplication)
- **Option B:** Adapt the coordinator to match actual app behavior (documents current design, adds missing features)
- **Option C:** Remove the coordinator (simpler codebase, but requires migrating unit tests to live code)

**Recommendation:** Option A is best—the coordinator is well-designed, tested, and can be integrated with minimal changes.

---

## Part 1: Entry Coordinator Design

### What the Coordinator Does (from code review)

The `ShiftEntryCoordinator` manages:

| Responsibility | Methods | Status |
| --- | --- | --- |
| **Mode switching** | `startEntry(mode)`, `isGuided()`, `isManual()` | ✓ Designed |
| **Guided progression** | `moveForward()`, `moveBackward()`, `getStepIndex()`, `getStepCount()` | ✓ Designed |
| **Position memory** | `captureState()`, `restoreFromDraft(mode, savedStep)` | ✓ Designed |
| **Review mode** | `enterReview()`, `exitReview()`, `requestReview()`, `inReviewMode()` | ✓ Designed |
| **Auto-advance** | `canAutoAdvance()` | ✓ Designed |
| **Callbacks** | `onModeChange`, `onStepChange`, `onFocusRequest`, `onBackNavigation`, `onReviewModeRequested` | ✓ Designed |

### Factory Interface

```javascript
const coordinator = window.ShiftEntryCoordinator.create({
    getSteps: () => [...steps],                    // Array of step DOM elements
    getFormElement: () => formElement,             // The form container
    getFields: () => ({ date, role, ... }),       // Form field elements
    onModeChange: (data) => {},                    // { mode, isGuided }
    onStepChange: (data) => {},                    // { step, index, isReview }
    onFocusRequest: (data) => {},                  // { element } to focus
    getEditorOpenStatus: () => false,              // Is report editor open?
    getIncompleteWorkplaceStatus: () => false,     // Is workplace incomplete?
    onReviewModeRequested: (data) => {},           // Review should be shown
    onBackNavigation: () => {},                    // Back button at step 0
});
```

### Public API

```javascript
// Mode management
coordinator.startEntry("guided" | "manual")        // Start entry in a mode
coordinator.reset()                                 // Reset to initial state

// Navigation (guided only)
coordinator.moveForward() → boolean                 // Advance to next step
coordinator.moveBackward() → boolean                // Go back one step
coordinator.requestReview()                         // Signal end of steps

// Review mode (guided only)
coordinator.enterReview()                           // Enter review state
coordinator.exitReview()                            // Return to form editing

// State queries
coordinator.isGuided() → boolean
coordinator.isManual() → boolean
coordinator.inReviewMode() → boolean
coordinator.getStep() → element
coordinator.getStepIndex() → number
coordinator.getStepCount() → number
coordinator.canAutoAdvance() → boolean

// Draft restoration
coordinator.restoreFromDraft(mode, savedStep)      // Restore position from draft
coordinator.captureState() → { mode, step: { id, index, review } }
```

### Unit Tests (36 test cases)

The coordinator has comprehensive unit tests covering:

- Mode management and state reset
- Forward/backward navigation
- Step boundaries (at start, at end, beyond end)
- Review mode transitions
- Auto-advance detection
- Editor blocking (doesn't move while report editor open)
- Draft restoration
- Callback invocations
- Back navigation at step 0
- Manual mode (no movement)

**Test file:** `tests/shift-entry-coordinator.node.test.js`

---

## Part 2: Actual App Implementation

### Entry Mode State in script.js

The app tracks entry mode **independently**:

```javascript
// Line 66-69: State management
let entryMode = null;              // "guided" | "manual" | null
let shiftReviewing = false;         // In review state?
let guidedStep = { element: null, index: 0 };  // Current step tracking
let guidedNextAttempted = false;    // Auto-advance flag
```

### Entry Mode Flow

#### 1. Starting Entry

**Trigger:** New shift button clicked (or draft resumed)

```javascript
// Line 1366-1376: setEntryMode()
function setEntryMode(mode) {
    entryMode = mode;                              // Set mode
    guidedStep = { element: null, index: 0 };      // Reset step
    guidedNextAttempted = false;                   // Reset auto-advance
    resetFormHistory();                            // Clear undo/redo
    
    if (mode === "manual") {
        shiftFormProgress = { workplace: true, details: true };
        syncAnswerRadios();                        // Show Yes/No questions
    }
    
    updateShiftFormProgression();                  // Render layout
    focusGuidedStep();                             // Focus first field
}
```

**Key difference:** App does not use `coordinator.startEntry()`. Instead, it sets `entryMode` directly and manually resets related state.

#### 2. Getting Guided Steps

```javascript
// Line 1382-1398: getGuidedSteps()
function getGuidedSteps() {
    // 1. Query DOM for all visible [data-guided-step] elements
    const steps = [...document.getElementById("shift-entry-fields")
        .querySelectorAll(GUIDED_STEP_SELECTOR)]
        .filter((element) => !element.closest("[hidden]"));
    
    // 2. Reorder: move clock-out step after break step
    const clockOutStep = steps.find((step) => step.contains(fields.clockOut));
    const breakStep = steps.find((step) => 
        step.id === "break-time-fields" || 
        step.id === "guided-break-question"
    );
    if (clockOutStep && breakStep) {
        steps.splice(steps.indexOf(clockOutStep), 1);
        steps.splice(steps.indexOf(breakStep) + 1, 0, clockOutStep);
    }
    
    return steps;
}
```

**Key difference:** Coordinator receives steps via `getSteps()` callback. App computes steps on demand from DOM, with special reordering logic.

#### 3. Navigation Forward

```javascript
// Line 1937-1979: moveGuidedStep(direction)
function moveGuidedStep(direction) {
    // Block if report editor open
    if (direction > 0 && flexibleReportList.querySelector(".report-editor:not([hidden])")) {
        setStatus("Finish or cancel the open report first.", true);
        return;
    }
    
    const steps = getGuidedSteps();
    const current = window.ShiftGuidedPosition.currentIndex(steps, guidedStep);
    
    // At start, going backward: cancel entry
    if (direction < 0 && current === 0) {
        if (shiftFormDirty) {
            cancelShiftEntry();
        } else {
            clearShiftDraft({ quiet: true });
            leaveShiftEntry();
        }
        return;
    }
    
    // At end, going forward: nothing to do
    if (direction > 0 && current >= steps.length) {
        return;
    }
    
    // Mark progress on key steps
    if (direction > 0 && steps[current]?.id === "shift-date-card") {
        shiftFormProgress.workplace = true;
        if (!isWorkplaceMode()) shiftFormProgress.details = true;
    }
    if (direction > 0 && steps[current]?.id === "shift-workplace-card") {
        shiftFormProgress.details = true;
    }
    
    // Update position
    guidedNextAttempted = false;
    updateShiftFormProgression();  // Recalculate visible steps
    const refreshedSteps = getGuidedSteps();
    const index = Math.max(0, Math.min(refreshedSteps.length, current + direction));
    
    // At end: validate and show review
    if (index === refreshedSteps.length) {
        normalizeGuidedNotesAnswer();
        const shift = readFormValues();
        const issues = validateShift(shift);
        
        if (issues.length === 0) {
            try {
                validateFlexibleReports(shift.reports);
                clearValidationErrors();
                showShiftReview(shift);           // Enter review mode
                saveShiftDraft();
                return;
            } catch (error) {
                setStatus(error.message, true);
            }
        } else {
            showValidationErrors(issues);
            saveShiftDraft();
            return;
        }
    }
    
    // Move to new position
    guidedStep = { element: refreshedSteps[index] || null, index };
    updateShiftFormProgression();
    markShiftFormDirty();
    saveShiftDraft();
    focusGuidedStep();
}
```

**Key differences:**
- Coordinator blocks forward on editor open; app does the same
- Coordinator uses callback `onReviewModeRequested()`; app calls `showShiftReview()` directly
- Coordinator handles validation in `moveForward()`; app validates inline and shows errors
- Coordinator just requests review; app shows review directly
- Coordinator has callback `onBackNavigation()`; app handles back as "cancel entry"

#### 4. Auto-Advance

```javascript
// Line 2003-2024: maybeAutoAdvanceGuidedStep(event)
function maybeAutoAdvanceGuidedStep(event) {
    if (entryMode !== "guided" || !guidedStep.element || 
        !guidedStep.element.contains(event.target)) {
        return;
    }
    
    const step = guidedStep.element;
    
    // Complex heuristics for when to auto-advance:
    // - Break choice or no-report choice or notes choice
    // - Or step has [required] fields
    // - Or break times are required
    
    const issues = validateShift(readFormValues())
        .filter(({ field }) => step.contains(fields[field]));
    
    if (issues.length === 0) {
        moveGuidedStep(1);
    }
}
```

**Key difference:** App uses complex heuristics; coordinator has simpler `canAutoAdvance()` checking for `[required]` fields only.

#### 5. Review Mode

```javascript
// App:
let shiftReviewing = false;

function showShiftReview(shift) {
    shiftReviewing = true;
    // ... render review UI ...
    updateShiftFormProgression();
}

function editShiftFromReview() {
    shiftReviewing = false;
    guidedStep = { element: null, index: getGuidedSteps().length, review: true };
    updateShiftFormProgression();
}

// Coordinator:
coordinator.enterReview();  // Sets isInReview = true
coordinator.exitReview();   // Sets isInReview = false
```

### Draft Restoration

```javascript
// App (reading draft):
// In readShiftDraft():
if (draft.mode === "guided" && draft.savedStep) {
    // No explicit restoration; relies on rendering with values
}

// Coordinator:
coordinator.restoreFromDraft(mode, savedStep);
// Looks up step by ID, restores position and review state
```

**Key difference:** App doesn't explicitly restore step position from draft. It relies on form values and re-renders the step list.

---

## Part 3: Gap Analysis

### What the Coordinator Provides

✓ Defined step navigation contract  
✓ Clear mode and review state management  
✓ Automatic progress marking on key steps  
✓ Draft capture/restore with position  
✓ Auto-advance detection  
✓ Callback-based event system  
✓ 36 focused Node tests load the production source  

### What the App Provides

✓ Complex validation integration (inline, not deferred)  
✓ Flexible report editor blocking  
✓ Manual mode answer synchronization  
✓ Form history (undo/redo)  
✓ Progress tracking (workplace, details phases)  
✓ Sophisticated auto-advance heuristics  
✓ Direct review UI rendering  
✓ Fail-safe back handling (cancel or discard)  

### Gaps in Coordinator

The coordinator **does not** do:

- Validation (expects caller to do it; coordinator just tracks position)
- Review UI rendering (expects caller to listen to callback)
- Form value reading (expects caller to provide values via callback)
- Manual mode answer syncing (expects caller to handle)
- Form undo/redo (outside coordinator scope)
- Persistence (expects caller to save draft)

### Gaps in App

The app **does not** do:

- Explicit draft position restoration (relies on form rendering)
- Reusable callback event system (all listeners inline)
- Clear separation between navigation logic and validation
- Modular step progression (deeply tied to DOM queries and form state)

---

## Part 4: Integration Analysis

### Coordinator ← → App Mapping

| Coordinator | App | Match? |
| --- | --- | --- |
| `startEntry(mode)` | `setEntryMode(mode)` | ✓ Similar |
| `moveForward()` | `moveGuidedStep(1)` | ✓ Similar |
| `moveBackward()` | `moveGuidedStep(-1)` or cancel | ✓ Similar |
| `enterReview()` | `showShiftReview()` + set `shiftReviewing` | ✓ Similar |
| `exitReview()` | `editShiftFromReview()` | ✓ Similar |
| `getStep()`/`getStepIndex()` | `guidedStep.element`/`guidedStep.index` | ✓ Equivalent |
| `captureState()` | Manual draft construction in `saveShiftDraft()` | ✓ Coordinator has automation |
| `restoreFromDraft()` | No equivalent; relies on form rendering | ✗ Missing |
| Callbacks | Direct function calls | ✓ Similar pattern |
| `canAutoAdvance()` | `maybeAutoAdvanceGuidedStep()` | ✗ Different logic |

### Integration Feasibility

**High feasibility.** The two implementations are **semantically similar**:

```javascript
// App version:
if (direction > 0 && index === refreshedSteps.length) {
    normalizeGuidedNotesAnswer();
    const shift = readFormValues();
    const issues = validateShift(shift);
    if (issues.length === 0) {
        showShiftReview(shift);
        return;
    }
}

// Coordinator version:
if (this.currentStepIndex >= steps.length) {
    this.requestReview();  // Callback, app shows review
    return true;
}
```

The main differences are:
1. Coordinator uses callbacks; app inlines handlers
2. Coordinator is simpler; app has more features (auto-advance heuristics, manual mode, etc.)
3. Coordinator validates externally; app validates inline

### Integration Path

To integrate the coordinator:

1. **Create coordinator instance** in `script.js` initialization
   ```javascript
   const entryCoordinator = window.ShiftEntryCoordinator.create({
       getFormElement: () => form,
       getFields: () => fields,
       onModeChange: ({ mode, isGuided }) => { /* handle mode change */ },
       onStepChange: ({ step, index, isReview }) => { /* update guidedStep */ },
       onFocusRequest: ({ element }) => { element?.focus(); },
       getEditorOpenStatus: () => flexibleReportList.querySelector(".report-editor:not([hidden])") !== null,
       getIncompleteWorkplaceStatus: () => !isWorkplaceMode(),
       onReviewModeRequested: ({ stepIndex }) => { 
           const shift = readFormValues();
           const issues = validateShift(shift);
           if (issues.length === 0) showShiftReview(shift);
           else showValidationErrors(issues);
       },
       onBackNavigation: () => { handleShiftEntryBack(...); },
   });
   ```

2. **Update state management** to use coordinator
   ```javascript
   // Replace inline:
   entryMode = null;
   guidedStep = { element: null, index: 0 };
   shiftReviewing = false;
   
   // With calls to:
   entryCoordinator.startEntry(mode);
   entryCoordinator.moveForward();
   entryCoordinator.moveBackward();
   entryCoordinator.enterReview();
   entryCoordinator.captureState();  // For draft save
   ```

3. **Replace moveGuidedStep** with coordinator calls
   ```javascript
   // Before:
   function moveGuidedStep(direction) { ... 100 lines ... }
   
   // After:
   function moveGuidedStep(direction) {
       if (direction > 0) entryCoordinator.moveForward();
       else entryCoordinator.moveBackward();
   }
   ```

4. **Replace setEntryMode** with coordinator call
   ```javascript
   function setEntryMode(mode) {
       entryCoordinator.startEntry(mode);
       // ... rest of setup ...
   }
   ```

5. **Update draft restoration**
   ```javascript
   if (draft.mode) {
       entryCoordinator.restoreFromDraft(draft.mode, draft.savedStep);
   }
   ```

6. **Migrate auto-advance heuristics** into callbacks or extend coordinator

**Risk:** Low. The changes are:
- Extracting ~150 lines of logic into callback handlers
- Replacing direct state mutations with coordinator method calls
- Adding one coordinator instance creation
- Adding draft restoration call

**Benefit:** High. The result is:
- Single source of truth for entry progression
- Reusable, tested coordinator module
- Clearer separation between navigation and validation
- Coordinator unit tests directly test production code

---

## Part 5: Alternative Approaches

### Option A: Integrate Coordinator (Candidate Pending Verification)

**Approach:** Use the coordinator for all entry mode and step progression logic.

**Pros:**
- Eliminates duplication
- Uses existing tests (they're already comprehensive)
- Clearer responsibilities (coordinator = navigation, app = validation + UI)
- Reusable if entry coordinator is extracted to a library

**Cons:**
- Requires refactoring ~150 lines in script.js
- Callback-based approach may feel indirect
- Auto-advance heuristics need adjustment (app's are more sophisticated)

**Effort:** 4-6 hours

**Status:** Re-evaluate only after browser workflow verification and behavior alignment.

---

### Option B: Adapt Coordinator to Match App

**Approach:** Update the coordinator to match what the app actually does.

**Pros:**
- Coordinator becomes a faithful implementation of current behavior
- Easier test-driven development (tests define app behavior)
- No refactoring of script.js needed immediately

**Cons:**
- Perpetuates duplication (two implementations still exist in code)
- Coordinator unit tests become redundant with app tests
- Increases coordinator surface area (validation, UI rendering, etc.)

**Effort:** 3-4 hours (documenting + adding missing features)

**Recommendation:** ✗ Not ideal; duplication persists

---

### Option C: Remove Coordinator

**Approach:** Delete `shift-entry-coordinator.js` and its tests; rely solely on script.js.

**Pros:**
- Simplest immediate change
- Removes unused code from load path
- No refactoring needed

**Cons:**
- Loses well-designed, tested module
- Loses ability to reuse coordinator in future features
- Tests are discarded without migration
- Duplication still exists (until app code is cleaned up)

**Effort:** 2 hours (delete + test cleanup)

**Recommendation:** ✗ Not ideal; loses value

---

## Part 6: Testing the Current State

### Current Unit Test Status

**Run coordinator tests:**
```bash
cd shift_ledger
node --test tests/shift-entry-coordinator.node.test.js
```

**Expected:** 36 focused tests pass using the production coordinator module

**Status:** Tests load `shift-entry-coordinator.js` directly and instantiate the shipped factory. Some tests isolate navigation using fixture steps; one test exercises production step discovery and focus.

**Limitation:** Passing unit tests do not prove integration with the live entry flow.

### Browser Test Status

**Current:** Browser tests for entry exist in `tests/guided-entry.test.js`; the HTML runner now has a recorded 282/282 browser baseline. `npm test` does not register these custom-framework cases as Vitest tests.

**Run browser tests:**
Requires custom HTML runner (not yet documented in Workstream A).

**What they test:**
- Actual entry flow in browser with DOM
- Guided step progression
- Form validation
- Draft save/restore
- Cancel and back navigation

**Gap:** Browser workflows pass under the HTML runner, but Vitest migration and live coordinator integration remain incomplete.

---

## Part 7: Recommendation for Workstream B

### Decision Point

**Question:** Should we integrate the entry coordinator or rely on script.js?

**Answer:** **Integrate the coordinator.** Here's why:

1. **It's modular** — The API separates navigation from validation and persistence
2. **It's unit-tested** — 36 focused tests exercise production coordinator code
3. **It's duplicated** — App reimplements the same logic, but worse (100 lines vs. 50)
4. **Integration is feasible** — ~150 lines to refactor in script.js, mostly callbacks
5. **It enables reuse** — Coordinator can be extracted for other modules or libraries
6. **It clarifies intent** — Navigation logic is separated from validation and rendering

### Work Package: Integrate Entry Coordinator

**Tasks:**

1. **Understand app's entry flow end-to-end**
   - Guided step progression
   - Manual mode entry
   - Draft save/restore
   - Review and validation
   - Auto-advance heuristics
   - **Effort:** 2-3 hours

2. **Create integration plan**
   - Map coordinator API to app calls
   - Identify callbacks needed
   - Decide on auto-advance extension
   - **Effort:** 1-2 hours

3. **Update coordinator unit tests to use production code**
   - Complete ✓: tests instantiate the production factory
   - Verify all tests still pass
   - **Effort:** 1 hour

4. **Integrate coordinator into script.js**
   - Create coordinator instance
   - Update `setEntryMode()` to use `coordinator.startEntry()`
   - Update `moveGuidedStep()` to use `coordinator.moveForward()`/`moveBackward()`
   - Update draft save/restore
   - Add event callbacks
   - **Effort:** 3-4 hours

5. **Verify no regressions**
   - Run Node tests: 247 passing ✓
   - Re-run browser tests: current baseline 282/282 passing
   - Manual testing: guided, manual, draft, review, back, cancel
   - **Effort:** 2-3 hours

6. **Document entry architecture**
   - Create diagram showing coordinator ↔ app ↔ DOM
   - Document state ownership
   - List responsibilities
   - **Effort:** 1-2 hours

**Total: 10-15 hours**

### Immediate Next Steps

1. **Record browser test baseline** (required gate for Workstream A, deferred)
   - Set up browser test runner
   - Run `tests/guided-entry.test.js` and other browser tests
   - Document pass/fail counts and timing

2. **Begin integration planning** (Workstream B, Task 1)
   - Review app entry flow in detail
   - Create detailed integration plan document
   - Identify risks and mitigations

---

## Appendix A: Code Locations

| Component | File | Lines |
| --- | --- | --- |
| Entry Coordinator | `assets/js/shift-entry-coordinator.js` | 1-250 |
| Coordinator Tests | `tests/shift-entry-coordinator.node.test.js` | 1-400 |
| App Entry State | `assets/js/script.js` | 66-69 |
| `setEntryMode()` | `assets/js/script.js` | 1366-1376 |
| `getGuidedSteps()` | `assets/js/script.js` | 1382-1398 |
| `moveGuidedStep()` | `assets/js/script.js` | 1937-1979 |
| `maybeAutoAdvanceGuidedStep()` | `assets/js/script.js` | 2003-2024 |
| `saveShiftDraft()` | `assets/js/script.js` | 1676-1720 |
| `showShiftReview()` | `assets/js/script.js` | 2088-2120 |
| `editShiftFromReview()` | `assets/js/script.js` | 2130-2140 |
| Browser tests | `tests/guided-entry.test.js` | 1-200+ |
| Index HTML loading | `index.html` | 1265 |

---

## Appendix B: State Machine Comparison

### Coordinator State Machine

```
START
  │
  ├─→ startEntry("guided")
  │       │
  │       ├─→ moveForward() → next step
  │       ├─→ moveBackward() → prev step
  │       ├─→ at end: requestReview() → callback
  │       ├─→ enterReview() → review mode
  │       ├─→ exitReview() → form editing
  │       └─→ moveBackward() at step 0 → onBackNavigation() callback
  │
  ├─→ startEntry("manual")
  │       └─→ moveForward/moveBackward ignored (return false)
  │
  └─→ reset() → initial state
```

### App State Machine

```
START
  │
  ├─→ setEntryMode("guided") or setEntryMode("manual")
  │       │
  │       ├─→ moveGuidedStep(1) → next step or review
  │       ├─→ moveGuidedStep(-1) → prev step or cancel
  │       ├─→ at end: validateShift() → showShiftReview()
  │       ├─→ editShiftFromReview() → form editing
  │       └─→ moveGuidedStep(-1) at step 0 → cancelShiftEntry()
  │
  ├─→ Manual mode: syncAnswerRadios() (special handling)
  │
  └─→ setEntryMode(null) → reset
```

Both state machines are **equivalent**; coordinator is just abstracted differently.

