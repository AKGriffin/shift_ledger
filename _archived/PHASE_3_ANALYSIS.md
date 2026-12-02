# Phase 3: Mapping and Reducing the Shift-Entry Boundary

**Date**: 2026-12-01  
**Phase**: 3 Analysis  
**Status**: 🟡 In Progress  
**Objective**: Map form control flow, trace guided progression, document validation integration, and identify duplicate orchestration

---

## Executive Summary

The shift-entry boundary is a complex coordination zone where form controls, guided progression, draft save/restore, form history, validation, preview rendering, and persistence interact. This analysis identifies the key patterns, ownership boundaries, and opportunities for extraction.

**Key Finding**: The main orchestration pattern is a **multi-listener cascade** where form events trigger multiple side effects that are loosely coordinated through shared state variables.

---

## 1. Form Control Flow Architecture

### 1.1 Core Form State

**Location**: script.js, lines ~40-60

The form uses these state variables:
```javascript
let shiftFormDirty = false;              // Tracks if form has unsaved changes
let shiftDraftSaved = false;             // Tracks if draft was persisted
let shiftFormProgress = { 
    workplace: false, 
    details: false 
};                                        // Tracks form completion
let entryMode = null;                    // null | 'guided' | 'manual' | 'edit'
let shiftReviewing = false;              // true when in review/confirmation step
let guidedStep = { 
    element: null, 
    index: 0, 
    review: false 
};                                        // Current guided entry position
let guidedNextAttempted = false;         // Guides entry flow control
```

### 1.2 Form Input Listeners

**All form inputs trigger FOUR cascading listeners:**

```javascript
form.addEventListener("input", (event) => {
    // 1. Update what user sees
    updateShiftFormProgression();  // Calculate progress (workplace/details flags)
});

form.addEventListener("input", markShiftFormDirty);
// 2. Mark unsaved changes

form.addEventListener("change", (event) => {
    // 3. Synchronize dependent fields
    updateValidationErrors();
    updateValidationErrors();  // Note: called twice!
});

form.addEventListener("change", maybeAutoAdvanceGuidedStep);
// 4. Auto-advance guided entry

form.addEventListener("change", recordFormHistory);
// 5. Record for undo/redo

form.addEventListener("input", saveShiftDraft);
form.addEventListener("change", saveShiftDraft);
// 6. Persist draft (runs on EVERY input/change)
```

**Problem**: 6 separate listeners on the same form, often running the same calculations multiple times.

### 1.3 Form Value Resolution Path

```
User input
  ↓
Input handler (native)
  ↓
Cascading listeners fire:
  ├─ updateShiftFormProgression()
  ├─ markShiftFormDirty()
  ├─ updateValidationErrors()
  ├─ maybeAutoAdvanceGuidedStep()
  ├─ recordFormHistory()
  └─ saveShiftDraft()
  ↓
Form state mutated (via getHistoryControls)
  ├─ Read all inputs
  ├─ Build values map
  ├─ Extract notes
  └─ Track worked period IDs
  ↓
Side effects occur
  ├─ Draft written to localStorage
  ├─ Validation computed
  ├─ Guided position may advance
  ├─ History recorded
  └─ Progress recalculated
```

### 1.4 Field Access Patterns

**Direct field access**: Form controls are referenced via `fields` object:

```javascript
const fields = {
    workplace: ..., role: ..., date: ...,
    mealPeriod: ..., hadBreak: ..., 
    clockIn: ..., clockOut: ...,
    breakStart: ..., breakEnd: ...,
    salesReport: ..., tipsReport: ...,
};
```

**Helper containers**:
- `workedPeriodList` - Container for worked period rows
- `flexibleReportList` - Container for report entries  
- `notesList` - Container for note entries

---

## 2. Guided Entry Progression

### 2.1 Guided Position Tracking (Already Extracted)

**Current Module**: `assets/js/shift-guided-position.js` (13 tests)

**Public API**:
```javascript
window.ShiftGuidedPosition.currentIndex(steps, guidedStep)
// Returns current question index among visible questions

window.ShiftGuidedPosition.restore(steps, savedStep, hasDetails)
// Restores saved position when resuming draft
```

**Usage in script.js**:
- Line ~1200: Restore position when resuming draft
- Line ~1300: Calculate current index on guided advancement
- Line ~1400: Validation filtering by step

### 2.2 Guided Step State Mutations

**Initial state**: `guidedStep = { element: null, index: 0, review: false }`

**Entry points**:
1. **`startShiftEntry(mode)`** - Sets initial state for entry mode
2. **`moveGuidedStep(direction)`** - Advances position forward/backward
3. **`resumeShiftDraft()`** - Restores saved position
4. **`showShiftReview(shift)`** - Transitions to review (not guided anymore)

### 2.3 Guided Auto-Advance Trigger

**Function**: `maybeAutoAdvanceGuidedStep(event)`

**When called**: On form `change` event

**Decision logic**:
- Skip if not in guided mode
- Skip if currently editing a shift (not new entry)
- Skip if in review step
- Skip if no validation errors specific to current step

**Action**: Calls `moveGuidedStep(1)` if safe to advance

**Problem**: Validation errors are checked during auto-advance, but validation errors are separately updated via `updateValidationErrors()`. This creates duplicate validation computation.

### 2.4 Guided Position Persistence

**Saved in draft** (line 1620-1630):
```javascript
step: {
    id: guidedStep.element?.id || "",
    index: Number.isInteger(guidedStep.index) ? guidedStep.index : 0,
    review: guidedStep.review === true,
},
```

**Restored from draft** (line 1850+):
```javascript
const restoredStep = readShiftDraft().step;
guidedStep.element = document.getElementById(restoredStep.id);
guidedStep.index = restoredStep.index;
guidedStep.review = restoredStep.review;
```

---

## 3. Validation Integration

### 3.1 Validation Computation

**Main function**: `validateShift(shift, allowPartial = false)` (line ~1400)

**Inputs**:
- `shift` object (all form values as a single object)
- `allowPartial` flag (allows incomplete shifts)

**Outputs**:
- Array of `{ field, message }` objects

**When called**:
1. **In `updateValidationErrors()`** - Whenever validation display needs update
2. **In `handleFormSubmit()`** - Before showing review or saving
3. **In `maybeAutoAdvanceGuidedStep()`** - To decide if step can advance
4. **In guided step validation filter** - To show only relevant errors

### 3.2 Validation Error Display

**Flow**:
```
updateValidationErrors()
  ↓
filterIssuesToGuidedStep()  // Only show errors relevant to current step
  ↓
showValidationErrors()  // Render errors in summary and on fields
  ├─ Render summary list
  ├─ Set aria-invalid on fields
  └─ Show individual error messages
```

**Problem**: Validation is computed twice per change event (in `updateValidationErrors()` AND in `maybeAutoAdvanceGuidedStep()`).

### 3.3 Validation Error State

**UI elements**:
- `#form-errors` - Summary container (shown/hidden)
- Per-field error messages
- `aria-invalid` attributes on form fields

**State clearing**: `clearValidationErrors()` removes all error markers

---

## 4. Draft Save/Restore

### 4.1 Draft Save Path

**Trigger**: Form `input` or `change` events

**Function**: `saveShiftDraft()` (line 1605)

**Preconditions**:
- Must be in entry mode (guided/manual)
- Must NOT be editing existing shift
- Form must be dirty

**What gets saved** (line 1612-1640):
```javascript
{
  version: 1,
  mode: entryMode,                           // 'guided' or 'manual'
  values: { [controlKey]: value, ... },      // All form field values
  workedPeriodIds: [...],                    // Worked period row IDs
  notes: [...],                              // Note text
  step: {                                    // Guided position
    id: guidedStep.element?.id,
    index: guidedStep.index,
    review: guidedStep.review,
  },
  progress: { ...shiftFormProgress },        // workplace/details flags
  reviewing: shiftReviewing,                 // Review mode flag
  reportEntry: {...},                        // Open report editor state
}
```

**Persistence**: Saved to `shiftDraftRepository` (localStorage wrapper)

**Error handling**: Catches storage quota errors, warns user

### 4.2 Draft Read/Restore Path

**Function**: `readShiftDraft()` (line 1670)

**Validation**:
- Catches read errors (corrupted data)
- Marks corrupted drafts (doesn't auto-clear)
- Shows user warning

**Function**: `resumeShiftDraft()` (line 1820)

**Restoration steps**:
1. Read draft from storage
2. Set `entryMode = draft.mode`
3. Restore all form values from `draft.values`
4. Restore worked period IDs → recreate rows
5. Restore notes
6. Restore guided position → `guidedStep.element`, `index`, `review`
7. Restore progress flags
8. Restore review mode flag
9. Restore open report editor state
10. Reset form history (undo/redo)

**Problem**: Draft restoration writes 10+ different pieces of state across form, requiring careful coordination.

### 4.3 Draft Discard/Clear Path

**Function**: `clearShiftDraft({ quiet = false })`

**Called from**:
- Form submit success (line 2360: `clearShiftDraft({ quiet: true })`)
- Discard draft dialog
- Clear all data

**Behavior**: Deletes draft from storage, sets `shiftDraftSaved = false`

---

## 5. Form History (Undo/Redo)

### 5.1 History State Capture

**Active in**:
- Manual entry mode (not guided, unless in review step)
- When NOT editing an existing shift

**Snapshot structure** (line 2200):
```javascript
{
    reportIds: [...],                    // Current flexible reports
    workedPeriodIds: [...],              // Worked period rows
    values: [fieldValue1, fieldValue2, ...],  // All form field values
    notes: [...],                        // Note text
    label: "Change description",         // For UI display
}
```

**When recorded**: On form `change` event (via `recordFormHistory()`)

### 5.2 History Controls Selection

**Function**: `getHistoryControls()` (line 2192)

**Selection**:
```javascript
// All inputs/selects/textareas in #shift-entry-fields
// EXCEPT:
// - .note-input fields (notes are captured separately)
// - Anything in #single-report-fields (avoid double-counting)
```

**Problem**: Report fields in flexible report list are captured twice: once as report objects AND once as individual inputs.

### 5.3 Undo/Redo Navigation

**Functions**: `stepFormHistory(direction)` (dir = -1 for undo, +1 for redo)

**Flow**:
1. Get next snapshot from history
2. Restore ALL form values from snapshot
3. Reconstruct worked periods from IDs
4. Reconstruct notes
5. Reconstruct reports from IDs
6. Clear validation errors
7. Trigger side effects? **UNCLEAR**

---

## 6. Form Submission and Persistence

### 6.1 Submit Path

**Function**: `handleFormSubmit(event)` (line 2326)

**Flow**:
1. Prevent default
2. If in report editor dialog, reject (finish first)
3. If in guided mode and not in review: advance step instead of submit
4. Update progression
5. Read all form values via `readFormValues()`
6. Validate reports if present
7. Validate entire shift (strict or partial)
8. If errors: show and return
9. If not reviewing: show review screen
10. If reviewing:
    - Save to shift repository
    - Clear draft
    - Re-render dashboard and history
    - Reset form
    - Return to dashboard view

### 6.2 Form Value Reading

**Function**: `readFormValues()` (line 2410)

**Key transformation**:
```javascript
return window.ShiftRecord.create({
    id: state.editingShiftId ?? createShiftId(),
    date: fields.date.value,
    mealPeriod: fields.mealPeriod.value,
    workedPeriods: getWorkedPeriodValues(),  // Calls shift-worked-periods module
    job: fields.job.value,
    clockIn: fields.clockIn.value,
    clockOut: fields.clockOut.value,
    breakStart: fields.breakStart.value,
    breakEnd: fields.breakEnd.value,
    notes: readNotes(),
    reports: readFlexibleReports(),
}, {
    editing: Boolean(getEditingShift()),
    workplaceMode: isWorkplaceMode(),
    workplace: (from fields)
    roleMatch: (from fields)
    legacyRoleSelected: (from fields)
    capabilities: (from fields)
});
```

**Note**: Uses `shift-worked-periods.js` module for value resolution

---

## 7. Control Flow Synchronization Points

### 7.1 Meal Period Changes (Cascading Updates)

**Trigger**: `fields.mealPeriod` change

**Listeners**:
1. `updateValidationErrors()` - Recalculate validation for new meal period
2. `updateMealPeriodFields()` - Show/hide report fields based on selection
3. `handleLegacyMealPeriodChange()` - Handle legacy Double designation changes
4. `maybeAutoAdvanceGuidedStep()` - Might advance in guided mode
5. `recordFormHistory()` - Record change for undo/redo
6. `saveShiftDraft()` - Save updated draft

**Problem**: Multiple listeners depend on each other (e.g., validation depends on visibility changes)

### 7.2 Report Changes (Flexible Report Editor)

**Container**: `#flexible-report-list`

**Listeners**:
1. `handleReportEditorClick()` - Manage report editor UI
2. `updateFlexibleReportSummary()` - Update summary calculations
3. `handleReportEditorChange()` - Track report changes
4. `recordFormHistory()` - Record for undo/redo
5. `saveShiftDraft()` - Save draft

**Listeners interact via**:
- `report-editor` element visibility
- `reportDialogState.currentStep` tracking
- Save/cancel buttons in editor

### 7.3 Worked Period Changes

**Container**: `#worked-period-list`

**Listeners**:
1. Click handler - Add/remove rows
2. Input handler - Track changes
3. Change handler - Trigger validation update
4. `recordFormHistory()` - Record for undo/redo
5. `saveShiftDraft()` - Save draft

**Related functions**:
- `addWorkedPeriod()` - Add new row (uses `shift-worked-periods.js` for suggestions)
- `removeWorkedPeriod()` - Remove row
- `getWorkedPeriodValues()` - Read all values (calls `shift-worked-periods.js`)

---

## 8. State Mutation Sources

### 8.1 Direct Form State Mutations

**Before form input**:
- `startShiftEntry(mode)` - Initial mode setting
- `resumeShiftDraft()` - Restore from storage
- `editShiftFromReview()` - Switch to review

**During form interaction**:
- Form input handlers (listeners listed above)
- `moveGuidedStep(direction)` - Guided position
- `markShiftFormDirty()` - Dirty flag
- `saveShiftDraft()` - Draft persistence
- `recordFormHistory()` - History state
- `updateShiftFormProgression()` - Progress flags

**After form submission**:
- `resetForm()` - Clear all state
- `showShiftReview()` - Set review flag

### 8.2 Mutable Collections

**Worked periods**:
- Added/removed from DOM via event handlers
- IDs tracked in `guidedStep.index`
- Used in draft persistence
- Restored from draft on resume

**Notes**:
- Added/removed from DOM via `notesList`
- Captured in draft as array
- Restored on draft resume

**Flexible reports**:
- Added/removed via dialog
- Editor state tracked in `reportDialogState`
- Captured in draft if dialog open
- Restored from draft

**Form history**:
- Snapshots recorded on change
- Restored on undo/redo

---

## 9. Duplicate Orchestration Identified

### 9.1 Validation Computation Duplication

**Occurs**: Two places compute validation in response to form change

**Location 1**: `updateValidationErrors()` → Called on form change
```javascript
form.addEventListener("change", (event) => {
    updateValidationErrors();  // Full validation
});
```

**Location 2**: `maybeAutoAdvanceGuidedStep()` → Calls validation internally
```javascript
form.addEventListener("change", maybeAutoAdvanceGuidedStep);
// Inside maybeAutoAdvanceGuidedStep:
const shift = readFormValues();
const issues = validateShift(shift);
```

**Impact**: Same validation computed twice per change event

**Opportunity**: Decouple validation from auto-advance logic

### 9.2 Draft Save Over-Calling

**Occurs**: Draft saved on EVERY form input/change

**Listeners**:
```javascript
form.addEventListener("input", saveShiftDraft);  // Runs on every keystroke!
form.addEventListener("change", saveShiftDraft);  // Also on every change
```

**Current behavior**: Internally checks if should actually save:
```javascript
if (!entryMode || state.editingShiftId !== null || !shiftFormDirty) {
    return;  // Skip if already in one of these states
}
```

**Opportunity**: Throttle or debounce draft save (e.g., save every 2 seconds, not every keystroke)

### 9.3 Form Value Reading Duplication

**Occurs**: Form values read in multiple places

**Locations**:
1. `readFormValues()` - Used in submit
2. `captureFormSnapshot()` - Used in undo/redo (different structure)
3. `saveShiftDraft()` - Manually builds values map inline
4. `updateValidationErrors()` → `readFormValues()` → reads again
5. `maybeAutoAdvanceGuidedStep()` → `readFormValues()` → reads again

**Problem**: Each has its own extraction logic, risk of inconsistency

**Opportunity**: Single source of truth for form → shift transformation

### 9.4 Field Visibility Synchronization

**Occurs**: Multiple places check/update field visibility

**Examples**:
- `updateMealPeriodFields()` - Shows/hides based on meal period
- `handleLegacyMealPeriodChange()` - Updates based on legacy selection
- Validation error display - Shows errors only for visible fields
- History capture - Only captures certain fields

**Problem**: Visibility logic is spread across multiple functions

**Opportunity**: Centralize field visibility rules

---

## 10. Extraction Opportunity Analysis

### 10.1 Option A: Extract Guided Entry Coordinator ⭐ RECOMMENDED

**Scope**: Extract all guided mode progression logic

**What to extract**:
- Guided step state management
- Auto-advance logic (without validation - keep separate)
- Guided position restoration
- Guided mode entry flow
- Filtering validation to current step

**Current location**: Scattered across script.js

**Benefits**:
- ✅ Isolates guided-only behavior
- ✅ Clear ownership of guided state
- ✅ Testable in isolation
- ✅ Reduces main script by ~200 lines
- ✅ Aligns with shift-guided-position.js extraction

**Concerns**:
- Needs access to form elements
- Needs to trigger validation indirectly
- Needs visibility into draft persistence

**Estimation**: ~300 lines of code, ~20 tests

### 10.2 Option B: Extract Draft Manager ⭐ SECONDARY

**Scope**: Centralize draft save/restore/clear

**What to extract**:
- Draft persistence logic (saveShiftDraft, readShiftDraft, clearShiftDraft)
- Draft state recovery
- Draft corruption handling
- Form restoration from draft

**Current location**: script.js lines 1605-1750

**Benefits**:
- ✅ Isolates persistence layer
- ✅ Clearer error handling
- ✅ Reusable draft management
- ✅ Easier to test persistence failure modes
- ✅ Reduces main script by ~150 lines

**Concerns**:
- Needs to trigger form value restoration
- Needs visibility into form state
- Complex interaction with guided mode

**Estimation**: ~200 lines of code, ~15 tests

### 10.3 Option C: Extract Validation Coordinator

**Scope**: Centralize validation computation and display

**What to extract**:
- Validation computation orchestration
- Error display management
- Validation caching/memoization
- Filtering to guided step

**Current location**: Scattered across script.js

**Benefits**:
- ✅ Prevents duplicate validation
- ✅ Clearer error handling
- ✅ Opportunity for caching
- ✅ Easier to extend validation rules

**Concerns**:
- Risk of breaking existing validation
- Needs careful testing of all validation paths
- Complex interaction with guided mode

**Estimation**: ~150 lines of code, ~25 tests (validation is well-covered)

### 10.4 Option D: Extract Draft Persistence Only (Minimum Viable)

**Scope**: Extract ONLY draft read/write to localStorage

**What to extract**:
- `saveShiftDraft()` → Minimal version
- `readShiftDraft()` → Minimal version
- `clearShiftDraft()` → Minimal version

**Current location**: script.js lines 1605-1750

**Benefits**:
- ✅ Smallest scope (least risky)
- ✅ Clear ownership boundary
- ✅ Isolates storage layer
- ✅ Easier to test persistence failures
- ✅ Reduces main script by ~50 lines

**Concerns**:
- ⚠️ Leaves form restoration logic in main script
- ⚠️ Doesn't reduce orchestration complexity
- ⚠️ Modest scope reduction

**Estimation**: ~100 lines of code, ~8 tests

---

## 11. Recommended Approach: Guided Entry Coordinator

### 11.1 Scope Definition

**Extract**: Guided entry progression and position management

**Public API**:
```javascript
// Create coordinator
const guidedCoordinator = window.GuidedEntryCoordinator.create({
    getSteps: () => [...document.querySelectorAll(".guided-step")],
    getCurrentShift: () => readFormValues(),
    onStepChange: (newStep) => { /* update UI */ },
});

// Enter guided mode
guidedCoordinator.startGuidedMode(draftToRestore?);

// Move through steps
guidedCoordinator.moveToNextStep();
guidedCoordinator.moveToPreviousStep();

// Check if can advance
const canAdvance = guidedCoordinator.canAdvanceWithoutErrors();

// Get current state for saving
const stepState = guidedCoordinator.captureState();

// Restore from saved state
guidedCoordinator.restoreState(savedState);

// Exit guided mode
guidedCoordinator.exitGuidedMode();
```

### 11.2 Internal State Management

```javascript
class GuidedEntryCoordinator {
    #steps;              // All step elements
    #currentIndex;       // Current step index
    #isInReview;         // Review mode flag
    #currentElement;     // Currently visible step
    #autoAdvancedCount;  // Track auto-advances

    // Public methods above
    // Private methods:
    // - #updateDisplay()
    // - #validateCurrentStep()
    // - #findNextVisibleStep()
    // - #findPreviousVisibleStep()
}
```

### 11.3 Validation Coordination

**Keep separate**: Validation logic stays in script.js

**New interface**:
```javascript
// Before calling moveToNextStep
const issues = validateShift(readFormValues());
const stepIssues = filterIssuesToGuidedStep(issues);
if (stepIssues.length === 0) {
    guidedCoordinator.moveToNextStep();
}
```

### 11.4 Draft Integration

**New interface**:
```javascript
// When resuming draft
const savedState = draft.guidedState;
guidedCoordinator.restoreState(savedState);

// When saving draft
draft.guidedState = guidedCoordinator.captureState();
```

### 11.5 Implementation Steps

1. Create `assets/js/shift-entry-guided.js` module
2. Extract step navigation logic
3. Extract step display logic
4. Extract auto-advance decision logic
5. Create tests for all step transitions
6. Integrate into script.js
7. Verify all guided mode workflows
8. Remove old code from script.js

---

## 12. Next Steps

### Phase 3 Completion Checklist

- [ ] **Document current state** (THIS DOCUMENT)
- [ ] **Analysis review** - Verify architecture understanding
- [ ] **Choose extraction target** - Guided Entry Coordinator (recommended)
- [ ] **Design public API** - Defined in section 11.1
- [ ] **Implement extraction** - Create new module
- [ ] **Write tests** - 20+ tests for step transitions
- [ ] **Integrate into app** - Update script.js listeners
- [ ] **Verify behavior** - All 180 Node tests + browser tests
- [ ] **Commit** - Ready for Phase 4

### Verification Checklist for Extraction

```
Run before commit:
  [ ] npm run test OR node --test tests/*.node.test.js
  [ ] All 180 Node tests passing
  [ ] Browser tests:
      - Direct file startup works
      - Offline mode works
      - Guided entry works with new module
      - Draft save/restore works
      - Undo/redo works
      - Form submission works
  [ ] Service worker precache updated
  [ ] App version bumped
  [ ] README updated with new module info
```

---

## 13. Architecture Insights

### 13.1 Data Ownership

**Form state** (script.js):
- `shiftFormDirty` - Owned by form
- `shiftFormProgress` - Owned by form
- `entryMode` - Owned by form
- `shiftReviewing` - Owned by form

**Guided state** (to extract):
- `guidedStep.element` - Owned by guided coordinator
- `guidedStep.index` - Owned by guided coordinator
- `guidedStep.review` - Owned by guided coordinator (or move with shiftReviewing?)
- `guidedNextAttempted` - Owned by guided coordinator (internal)

**Draft state** (shiftDraftRepository):
- Owns: `shiftDraftSaved`, draft content
- Used by: script.js for recovery UX

**Validation state** (computed, not stored):
- Computed from: `readFormValues()`
- Displayed in: `#form-errors` and field error messages
- Owned by: Validation layer (could extract later)

### 13.2 Control Flow Principles

1. **User Input** → Form events → Cascading listeners
2. **Listeners coordinate via**: Shared state variables
3. **Side effects**: Validation, persistence, history, display
4. **Persist before display**: Draft saved before validation shown
5. **Guided mode isolation**: Special cases throughout main script

### 13.3 Testing Implications

**New module tests** will verify:
- Step transitions (forward/backward)
- Boundary conditions (first/last step)
- Auto-advance decisions
- State capture/restore
- Integration with form values
- Guided mode exit/re-entry

**Existing tests** will verify:
- Form submission with new module
- Draft save/restore with new module
- Validation still works
- History still works
- All workflows still pass

---

## Summary

The shift-entry boundary is a **multi-listener coordination zone** with two main opportunities:

1. **Guided Entry Coordinator** (Recommended)
   - Extract all guided mode logic
   - Clearest ownership boundary
   - Most impactful code reduction
   - Highest confidence in correctness

2. **Draft Manager** (Secondary)
   - Extract draft persistence layer
   - Isolates storage concerns
   - Easier error handling
   - Medium scope, medium impact

The recommended approach is to **extract the Guided Entry Coordinator** as Phase 3 work, which will:
- Reduce main script by ~200 lines
- Isolate complex guided mode logic
- Enable better testing of guided workflows
- Align with shift-guided-position.js extraction
- Prepare for Phase 4 (remaining UI boundaries)

---

**Next Session**: Implement Guided Entry Coordinator extraction
