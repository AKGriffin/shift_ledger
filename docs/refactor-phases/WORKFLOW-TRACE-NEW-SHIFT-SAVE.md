# Critical Workflow Trace: New Shift Entry → Save

**Purpose:** Document the complete data flow for the most common workflow: user enters a shift and saves it.

**Scope:** Happy path (no errors, all data valid)

**Coverage:** State ownership, storage operations, persist-before-publish, draft handling

---

## Overview

```
User Action Timeline:
1. User clicks "New shift" → Guided or manual mode selected
2. User enters data (date, times, workplace, role, reports) → Draft saved after each change
3. User reviews form → Form validation occurs
4. User clicks "Save shift" → Shift created/persisted → Draft cleared
5. UI updates (dashboard rendered, form reset, navigation to dashboard)
```

---

## Detailed Workflow Trace

### Phase 1: Entry Mode Selection (Guided or Manual)

**Where:** `script.js` - Form initialization

**What happens:**
1. User clicks "New shift" button
2. `entryMode` set to "guided" or "manual"
3. `state.editingShiftId` remains `null` (not editing)
4. Form controls populated from draft if exists, else empty
5. `shiftFormDirty = false` initially

**State Changes:**
```javascript
entryMode = "guided"  // or "manual"
state.editingShiftId = null
shiftFormDirty = false
```

**Storage Access:** None yet (read draft only)

---

### Phase 2: User Enters Data (Repeating)

**Where:** Form input handlers throughout `script.js`

**What happens on each input:**
1. User types/changes field (date, time, workplace, etc.)
2. Input handler fires (change, input, blur events)
3. `shiftFormDirty = true` set
4. `saveShiftDraft()` called
5. Draft snapshot created and saved to localStorage

**Code Flow:**
```javascript
// In saveShiftDraft() [line 1676]
if (!entryMode || state.editingShiftId !== null || !shiftFormDirty) {
    return;  // Skip if editing existing or not dirty
}

// Extract form values
const values = {};
getHistoryControls().forEach((control) => {
    values[getShiftDraftControlKey(control)] = control.value;
});

// Build draft snapshot
const draft = {
    version: 1,
    mode: entryMode,
    values,                           // All form input values
    workedPeriodIds: [...],          // Worked period data
    notes: [...],                     // User notes
    step: { id, index, review },     // Current guided step position
    progress: { ... },                // Form completion tracking
    reviewing: shiftReviewing,        // Is user in review mode?
    reportEntry: { ... }             // Report dialog state if open
};

// Persist draft
shiftDraftRepository.save(draft);  // → localStorage write
```

**State Changes:**
```javascript
shiftFormDirty = true  // After first change
// Form data remains in-memory
```

**Storage Access:**
```
localStorage["shift-ledger:draft"] = JSON.stringify(draft)
```

**Error Handling:**
- If draft save fails → console error logged
- Status bar shows "Unable to save the unfinished shift locally"
- Form data still available in-memory (not lost)
- Draft can be retried on next change

**Frequency:** 50+ times (once per significant input change)

---

### Phase 3: Guided Step Navigation (If Guided Mode)

**Where:** `shift-entry-coordinator.js` and `script.js`

**What happens:**
1. User clicks "Next" or "Back" button
2. `moveGuidedStep(+1)` or `moveGuidedStep(-1)` called
3. Coordinator determines next appropriate step based on:
   - Form validation results
   - Workplace capabilities (tracks sales? receives tips?)
   - User selections (completed report entry?)
4. Step position updated in draft
5. UI updates to show new step
6. Draft re-saved with new step position

**Code Flow:**
```javascript
// Step navigation triggers saveShiftDraft()
// Which captures current step in draft:
step: {
    id: guidedStep.element?.id || "",        // e.g., "shift-workplace-card"
    index: guidedStep.index || 0,
    review: guidedStep.review === true       // True when in final review
}
```

**State Changes:**
```javascript
guidedStep.index += 1  // Move to next step
// Or:
guidedStep.index -= 1  // Go back one step
```

**Storage Access:**
```
localStorage["shift-ledger:draft"] updated with new step position
```

---

### Phase 4: Form Review / Validation

**Where:** `script.js` - `showShiftReview()` and validation functions

**What happens:**
1. User clicks "Save shift" button
2. Form is marked for review: `shiftReviewing = true`
3. `readFormValues()` called to extract and validate all form data
4. Validation rules applied:
   - Date is required
   - Times are valid
   - Workplace selected (if workspace mode)
   - Reports are valid (if any)
5. If validation fails:
   - Error messages displayed in UI
   - User stays on form for editing
   - Draft continues to auto-save on changes
6. If validation passes:
   - Form locked (inputs disabled)
   - Review summary displayed
   - User can edit or confirm

**Code Flow:**
```javascript
// In saveShiftForm() [line 2410]
function readFormValues() {
    const shift = window.ShiftRecord.create({
        id: state.editingShiftId ?? createShiftId(),  // New ID for new shift
        date: fields.date.value,
        mealPeriod: fields.mealPeriod.value,
        workedPeriods: getWorkedPeriodValues(),
        job: fields.job.value,
        clockIn: fields.clockIn.value,
        clockOut: fields.clockOut.value,
        breakStart: fields.breakStart.value,
        breakEnd: fields.breakEnd.value,
        notes: readNotes(),
        reports: readFlexibleReports(),         // Array of report objects
    }, {
        editing: null,  // Null for new shift
        workplaceMode: isWorkplaceMode(),
        workplace: selected workplace or null,
        roleMatch: selected role,
        legacyRoleSelected: false,
        capabilities: { tracksSales, receivesTips, ... }
    });
    return shift;
}
```

**Validation:**
```javascript
// ShiftRecord.create() internally validates:
// - date.length > 0 (required)
// - times format valid (if provided)
// - times logical (clockOut > clockIn, etc.)
// - no negative durations
// - reports valid for selected role
```

**State Changes:**
```javascript
shiftReviewing = true  // Lock form, show review
// If validation fails:
// - Errors displayed next to fields
// - Form stays editable
// - Draft still auto-saves
```

**Storage Access:** None (read-only)

---

### Phase 5: Shift Creation and Persistence

**Where:** `script.js` - `saveShiftForm()` calls `commitShiftAction()`

**What happens (critical sequence):**

#### Step 5a: Create Action
```javascript
const isNewShift = state.editingShiftId === null;  // True for new shift
const action = isNewShift
    ? window.ShiftDomain.addShift(shift)           // ← Create add action
    : window.ShiftDomain.replaceShift(shift);      // Not executed for new
```

**What is an "action"?**
An action is a reducer instruction:
```javascript
{
    type: "ADD_SHIFT",        // or "REPLACE_SHIFT"
    payload: { shift: {...} }
}
```

#### Step 5b: Persist Action (Persist-Before-Publish)
```javascript
// In commitShiftAction() [line 4010]
shiftRepository.persist(action, (shifts) => {
    try {
        shiftStorage.write(STORAGE_KEY, shifts);  // ← WRITE to localStorage
    } catch (error) {
        writeFailed = true;
        throw error;  // Failure caught below
    }
});
```

**What `shiftRepository.persist()` does:**
1. Receives the action and a write callback
2. **Atomicity:** Coordinates write sequence:
   - Calculate new state: `newShifts = reduce(shifts, action)`
   - **Persist to storage first** (before updating app state)
   - Write callback invoked: `write(newShifts)` → localStorage
   - Only if write succeeds: Update app state
   - Return success

**Code:**
```javascript
// Pseudo-code from shift-repository.js
persist(action, writeCallback) {
    const newShifts = this.reducedWith(action);  // Calculate new state
    writeCallback(newShifts);  // ← WRITE first
    this.updateLocal(newShifts);  // ← Only after write succeeds
}
```

#### Step 5c: Storage Write (Critical)
```javascript
// In shiftStorage.write() [from storage module]
localStorage[STORAGE_KEY] = JSON.stringify(shifts);
```

**What is written:**
```javascript
// All shifts (array) including the new one
[
    { id: "shift-123", date: "2026-12-02", ... },  // Existing
    { id: "shift-456", date: "2026-12-02", ... },  // ← NEW SHIFT ADDED
]
```

**Storage location:**
```
localStorage key: "shift-ledger:shifts"
Value: JSON array of all shifts
```

#### Step 5d: State Update (Only if Write Succeeded)
```javascript
state.shifts.push(newShift);  // Only executed if write succeeded
state.editingShiftId = null;
```

#### Step 5e: Error Recovery
```javascript
// If write fails:
catch (error) {
    if (!writeFailed) throw error;  // Other errors thrown
    console.error("Unable to save shifts:", error);
    setStatus("Unable to save locally. Browser storage may be full.", true);
    return false;  // Caller knows write failed
}

// In saveShiftForm():
if (!commitShiftAction(action)) {
    setStatus("The shift could not be saved. Your entries are still available to retry.", true);
    // Form remains open with data intact
    // User can retry
}
```

**Key point:** If write fails, state is NOT updated. Data is safe.

---

### Phase 6: Draft Clearing

**Where:** `script.js` - `saveShiftForm()` after successful save

**What happens:**
```javascript
// After commitShiftAction() returns true (write succeeded):
const draftCleared = !isNewShift || clearShiftDraft({ quiet: true });

if (!draftCleared) {
    setStatus("Shift saved, but the unfinished draft could not be cleared.", true);
}
```

**What `clearShiftDraft()` does:**
1. Removes draft from localStorage
2. Resets form state variables
3. `shiftFormDirty = false`
4. All form controls cleared

**Storage Access:**
```javascript
// Draft removal
delete localStorage["shift-ledger:draft"];
```

---

### Phase 7: UI Updates and Navigation

**Where:** `script.js` - `saveShiftForm()` after successful save

**What happens:**
```javascript
renderDashboard();         // Re-render dashboard with new shift
renderPreviousShifts();    // Re-render shift history with new shift
resetForm(false);          // Clear form but keep some state
appNavigation.showView("dashboard");  // Navigate to dashboard
setStatus("Shift saved.", false);     // Success message
```

**State Changes:**
```javascript
shiftFormDirty = false
entryMode = null  // Exit entry mode
state.editingShiftId = null
// Form cleared and hidden
```

**Storage Access:** None (UI only)

---

## State Ownership Map

| State | Owner | Persistence | Lifetime |
|-------|-------|-------------|----------|
| `entryMode` | script.js global | No | Per session |
| `shiftFormDirty` | script.js global | No | Per session |
| `state.shifts[]` | app-data.js (store) | Yes - localStorage | Across sessions |
| `state.editingShiftId` | app-data.js (store) | Yes - localStorage | Across sessions |
| Form control values | DOM (input elements) | Partial - draft only | Per session |
| `draft` object | shiftDraftRepository | Yes - localStorage | Across sessions |
| `guidedStep` position | shift-entry-coordinator.js | Yes - in draft | Across sessions |

---

## Storage Write Sequence

**Critical order (Persist-Before-Publish):**

```
1. Write shift to localStorage
   └─ localStorage["shift-ledger:shifts"] = [all shifts including new]
   
2. Update app state.shifts (only if write succeeded)
   └─ state.shifts.push(newShift)
   
3. Clear draft from localStorage
   └─ delete localStorage["shift-ledger:draft"]
   
4. Update UI
   └─ renderDashboard()
   └─ showView("dashboard")
```

**If step 1 fails:** Steps 2-4 never execute. State unchanged, draft intact, can retry.

**If step 3 fails:** Shift is saved. Draft isn't cleared. User sees warning message.

---

## Error Cases and Recovery

### Case 1: Draft Save Fails (During Entry)
```
Scenario: Browser storage quota exceeded while typing
Effect: Draft not persisted
Recovery: Form data still in-memory, user continues typing
Next: Retry on next input
Result: User likely unaware (no data loss)
```

### Case 2: Validation Fails (During Save)
```
Scenario: User submits with missing required field
Effect: Errors shown next to fields
Recovery: User edits form
Result: Draft continues auto-saving
```

### Case 3: Shift Write Fails (During Save)
```
Scenario: Browser storage full when writing shift
Effect: Shift not persisted, state not updated
Recovery: User shown error "could not save"
Options:
  - User clears other data and retries
  - User exports backup (manual)
  - User restores from backup
Result: No data loss, full recovery possible
```

### Case 4: Draft Clear Fails (After Save)
```
Scenario: Browser storage full after shift write succeeds
Effect: Shift saved, but draft not removed
Recovery: User shown warning "Shift saved but draft not cleared"
Next: Next entry will overwrite old draft
Result: Duplicate draft ignored on next restart
```

---

## Test Coverage

### Unit Tests (Node)
- ✅ Shift creation and validation
- ✅ State persistence and undo/redo
- ✅ Draft conversion to shift
- ✅ Storage failure handling

### Browser Tests (via app-harness)
- ✅ New shift entry (guided mode)
- ✅ Manual edit mode
- ✅ Form validation and errors
- ✅ Draft restoration
- ✅ Save and navigation

### Not Tested in Automated Suite
- Storage quota exceeded (quota management varies by browser)
- Concurrent modifications (single-user app)
- Very large shifts or reports (edge case)

---

## Conclusions

### ✅ Persist-Before-Publish Verified
Shift is written to storage before app state updates. If write fails, no state change.

### ✅ No Data Loss on Failure
- Draft auto-saves during entry → can resume
- Validation feedback → user fixes before save
- Storage failure → user shown error, can retry
- Draft save failure → low risk (data still in-memory)

### ✅ Atomicity Preserved
Write sequence is deterministic:
1. Shifts written
2. State updated
3. Draft cleared
No partial updates to state.

### ✅ State Ownership Clear
- Entry form: `script.js` (session state)
- Shifts data: `app-data.js` store (persisted)
- Drafts: `shiftDraftRepository` (persisted separately)
- Entry position: `shift-entry-coordinator.js` (in draft)

---

## Recommendations for Workstream B

If entry experience improvements are planned (Phase 2A research was deferred):

1. **State Consolidation:** Consider centralizing form state from multiple globals into a single entry state object
2. **Draft Architecture:** Current draft snapshot is comprehensive; works well
3. **Validation Timing:** Could move validation earlier (per-field) vs. only on save
4. **Auto-save Frequency:** Current (every change) works; could optimize to debounce for performance
5. **Failure UX:** Current error messages adequate; could add retry UI for storage failures

---

## Next Workflow to Trace

After this new-shift workflow is confirmed:

1. **Edit Existing Shift** (single field change)
2. **Backup and Restore** (recovery path)
3. **Offline Save** (PWA behavior)
