# Critical Workflow Trace: Edit Existing Shift

**Purpose:** Document the data flow for editing an existing shift (single field change, then save).

**Scope:** Happy path (no errors, one field modified, save succeeds)

**Coverage:** State transitions, draft handling for existing shifts, comparison to new shift flow

**Key Difference from New Shift:** `state.editingShiftId` is NOT null; skip draft creation

---

## Overview

```
User Action Timeline:
1. User views shift in history or detail view
2. User clicks "Edit this shift" → Shift loaded into form
3. User modifies one field (e.g., break start time)
4. Form is not auto-drafted (editing mode has different behavior)
5. User clicks "Save" → Shift updated in storage
6. UI updates (dashboard rendered, form reset, navigation to dashboard)
```

**Key Difference:** Editing shifts do NOT auto-save drafts. Only new shifts (entryMode + null editingShiftId) auto-save.

---

## Detailed Workflow Trace

### Phase 1: User Initiates Edit

**Where:** History/detail view click handler in `script.js`

**What happens:**
1. User clicks edit button in shift detail modal/card
2. Click handler routes to editing logic
3. `populateForm(shift)` called with existing shift data
4. Form fields populated from existing shift
5. Navigation to "new-shift" view
6. Form title changed to "Edit Shift"

**Code Flow:**
```javascript
// In shift detail card click handler [line 1070]
if (button.classList.contains("edit-shift")) {
    card.closest("dialog")?.close();      // Close detail modal
    populateForm(shift);                  // ← Load existing shift
    formTitle.textContent = "Edit Shift"; // Change UI label
    appNavigation.showView("new-shift");  // Navigate to form
}
```

**State Changes:**
```javascript
state.editingShiftId = shift.id  // ← NOT null (critical difference from new shift)
shiftFormDirty = false
shiftReviewing = false
shiftFormProgress = { workplace: true, details: true }  // Already "done" for existing
```

**Storage Access:** None (read shift from state.shifts)

---

### Phase 2: Form Population

**Where:** `populateForm()` function in `script.js` [line 2199]

**What happens:**
1. Form cleared and reset
2. All existing shift fields loaded into form controls
3. `state.editingShiftId = shift.id` set (marks as editing)
4. Reports loaded (if any flexible reports exist)
5. Notes loaded
6. Workplace/role fields prepared
7. Focus moved to date field

**Code Flow:**
```javascript
function populateForm(shift) {
    shiftFormDirty = false;              // Not dirty yet
    shiftDraftSaved = false;
    shiftReviewing = false;
    shiftFormProgress = { workplace: true, details: true };
    state.editingShiftId = shift.id;    // ← Mark as editing
    
    // Load each field from existing shift
    fields.date.value = shift.date || "";
    fields.mealPeriod.value = shift.mealPeriod || "";
    setWorkedPeriods(getWorkedPeriodLabels(shift));
    fields.workplace.value = "";        // Will be set from shift
    fields.role.value = "";
    fields.job.value = shift.job || "";
    fields.clockIn.value = shift.clockIn || "";
    fields.clockOut.value = shift.clockOut || "";
    fields.breakStart.value = shift.breakStart || "";
    fields.breakEnd.value = shift.breakEnd || "";
    
    // Load reports
    if (Array.isArray(shift.reports)) {
        flexibleReportList.replaceChildren();
        shift.reports.forEach((report) => {
            const node = addFlexibleReport(report.id);
            node.querySelector('[data-report-field="label"]').value = report.label;
            // ... all report fields loaded
        });
    }
    
    // Load notes
    setNoteRows(getNotes(shift));
    
    // Update UI for editing
    renderWorkplaceFields();
    updateMealPeriodFields();
}
```

**State Changes:**
```javascript
// Form controls now contain existing shift data
fields.date.value = shift.date
fields.clockIn.value = shift.clockIn
// etc. for all fields

// Draft is NOT created yet
// (Different from new shift which auto-saves on input)
```

**Storage Access:** None (read-only)

---

### Phase 3: User Modifies Field

**Where:** Form input event handlers throughout `script.js`

**What happens:**
1. User types in a form field (e.g., changes breakStart time)
2. Input handler fires (change, input, blur)
3. `shiftFormDirty = true` set
4. **Draft NOT saved** (different from new shift!)
   - Reason: `saveShiftDraft()` checks `state.editingShiftId !== null`
   - If editing, draft save is skipped

**Code Flow:**
```javascript
// In saveShiftDraft() [line 1676]
function saveShiftDraft() {
    // Skip draft save if editing existing shift
    if (!entryMode || state.editingShiftId !== null || !shiftFormDirty) {
        return;  // ← Returns here for editing mode
    }
    // Draft save logic never reached for editing
}
```

**State Changes:**
```javascript
shiftFormDirty = true  // After first change
// Form data remains in-memory
// NO draft persisted to localStorage
```

**Storage Access:** None

**Important Note:** 
Editing shifts do NOT auto-save drafts to localStorage. This is intentional:
- New shifts are fragile (no ID yet, no persisted state)
- Existing shifts are already safely persisted
- If browser crashes during edit, user loses unsaved changes but shift is still safe
- Trade-off: Favor preserving existing shift integrity over draft recovery

---

### Phase 4: User Reviews and Saves

**Where:** `script.js` - Form save button handler

**What happens:**
1. User clicks "Save shift" button
2. `shiftReviewing = true` set
3. Form validation runs
4. If validation fails → Errors shown, user fixes
5. If validation passes → `readFormValues()` creates new shift object from form
6. `commitShiftAction()` called with REPLACE_SHIFT action

**Code Flow:**
```javascript
// Same as new shift, but with key difference:
const isNewShift = state.editingShiftId === null;  // FALSE for edit
if (!isNewShift && !state.shifts.some((entry) => entry.id === state.editingShiftId)) {
    // Safety check: confirm edited shift still exists
    setStatus("This shift no longer exists. Your edits have not been saved.", true);
    return;
}

const action = isNewShift
    ? window.ShiftDomain.addShift(shift)      // Not executed
    : window.ShiftDomain.replaceShift(shift); // ← Executed for edit

if (!commitShiftAction(action)) {
    setStatus("The shift could not be saved...", true);
    return;  // Retry on save click
}
```

**What is a REPLACE_SHIFT action?**
```javascript
{
    type: "REPLACE_SHIFT",
    payload: { shift: {...updated shift object...} }
}
```

---

### Phase 5: Persist to Storage (Atomicity)

**Where:** `commitShiftAction()` [line 4010]

**What happens (identical to new shift save):**

#### Step 5a: Calculate New State
```javascript
// shiftRepository.persist() receives REPLACE_SHIFT action
const newShifts = this.reducedWith(action);
// Action reducer replaces the specific shift in the array
// Other shifts unchanged
```

**What changes in newShifts array:**
```javascript
// OLD:
[
    { id: "shift-123", clockIn: "09:00", breakStart: "12:00", ... },
    { id: "shift-456", ... }
]

// NEW (after replacing shift-123):
[
    { id: "shift-123", clockIn: "09:00", breakStart: "12:30", ... },  // ← Updated
    { id: "shift-456", ... }
]
```

#### Step 5b: Persist-Before-Publish
```javascript
shiftRepository.persist(action, (shifts) => {
    shiftStorage.write(STORAGE_KEY, shifts);  // ← Write first
});
```

**Storage location:**
```
localStorage["shift-ledger:shifts"] = JSON.stringify(newShifts)
```

#### Step 5c: State Update (Only if Write Succeeded)
```javascript
// Only after write succeeds:
state.shifts[index] = updatedShift;  // Replace specific shift in array
state.editingShiftId = null;         // End editing mode
```

---

### Phase 6: Cleanup and Navigation

**Where:** `script.js` - After successful save

**What happens:**
```javascript
// No draft to clear (wasn't saved during editing)
resetForm(false);           // Clear form
renderDashboard();         // Re-render with updated shift
renderPreviousShifts();    // Re-render shift history
appNavigation.showView("dashboard");  // Navigate away
setStatus("Shift updated.", false);   // Success message
```

**State Changes:**
```javascript
state.editingShiftId = null  // End editing mode
entryMode = null  // No entry mode active
shiftFormDirty = false
// Form cleared
```

**Storage Access:** None (UI only)

---

## Comparison: New Shift vs. Edit Shift

| Aspect | New Shift | Edit Shift |
|--------|-----------|-----------|
| **Initial State** | `editingShiftId = null` | `editingShiftId = shift.id` |
| **Draft Auto-Save** | ✅ Yes (every change) | ❌ No (intentional) |
| **Storage Keys** | Shifts + Drafts | Only Shifts |
| **Action Type** | ADD_SHIFT | REPLACE_SHIFT |
| **Persist** | New entry added | Specific entry replaced |
| **Safety** | Draft is backup | Existing shift is backup |
| **Data Loss Risk** | Low (draft persists) | Medium (no draft) |
| **Recovery** | Restart browser → draft restored | Restart browser → lost changes |
| **User Experience** | Can resume interrupted entry | Cannot resume if crash during edit |

---

## Key Design Decision: Why No Draft for Edits?

**Rationale:**

1. **Existing Shifts are Already Safe**
   - Shift is fully persisted in localStorage["shift-ledger:shifts"]
   - No data can be lost (original always exists)

2. **Complexity vs. Benefit**
   - Draft system adds storage overhead
   - For edits, benefit is "resume where I left off editing"
   - Cost is complexity in draft reconciliation

3. **Single Data Source**
   - Existing shift in state.shifts is the source of truth
   - No competing "draft" to reconcile

4. **Acceptable Trade-off**
   - If browser crashes during edit: Changes lost but shift is safe
   - User can re-edit if needed
   - Original shift fully recoverable

---

## State Ownership Map (Edit Mode)

| State | Owner | Persistence | Lifetime |
|-------|-------|-------------|----------|
| `state.editingShiftId` | app-data.js (store) | Yes - in state | Session or persisted |
| `state.shifts[]` | app-data.js (store) | Yes - localStorage | Across sessions |
| Form control values | DOM (input elements) | No | Per session |
| `shiftFormDirty` | script.js global | No | Per session |
| `shiftReviewing` | script.js global | No | Per session |

**No draft repository involved** (unlike new shift flow)

---

## Error Cases and Recovery

### Case 1: User Modifies and Closes Browser (Crash)
```
Scenario: User changes break time, browser crashes
Effect: Changes lost, shift unchanged in storage
Recovery: Restart browser, shift still there, needs re-edit
Result: Original data always safe, user inconvenienced
```

### Case 2: Validation Fails
```
Scenario: User enters invalid time (e.g., clockOut before clockIn)
Effect: Errors shown, form stays open
Recovery: User fixes field
Result: Same as new shift
```

### Case 3: Shift No Longer Exists
```
Scenario: User is editing shift, concurrent process deletes it
Effect: Safety check detects missing shift
Result: User shown "This shift no longer exists"
Recovery: User navigates away, shift is gone
```

### Case 4: Save Fails (Storage Full)
```
Scenario: Browser storage quota exceeded during save
Effect: Write fails, state unchanged
Recovery: Original shift untouched
Options:
  - User clears other data and retries
  - User loses changes but shift is safe
Result: No data corruption
```

---

## Test Coverage

### Unit Tests (Node)
- ✅ Shift replacement and state updates
- ✅ Shift validation on edit
- ✅ Storage failure on update
- ✅ No-op updates (no data change)

### Browser Tests (via app-harness)
- ✅ Load shift for editing
- ✅ Modify fields
- ✅ Validation on edit
- ✅ Save updated shift
- ✅ Navigation after save

### Not Tested in Automated Suite
- Concurrent edit detection (single-user app)
- Very large shifts (edge case)
- Deleted shift detection (rare in normal use)

---

## Conclusions

### ✅ Persist-Before-Publish Verified
Shift is written to storage before app state updates. If write fails, original shift is untouched.

### ✅ No Silent Data Loss
All errors propagated. Original shift is always backup.

### ✅ State Ownership Clear
- Existing shift: `state.shifts[]` (source of truth)
- Edit state: `state.editingShiftId` (marker)
- Form controls: DOM (session-only, not persisted)

### ✅ Atomicity Preserved
Write sequence:
1. Calculate new shifts array (replacement)
2. Write to storage
3. Update app state
No partial updates.

### ⚠️ Trade-off: No Draft Recovery
Unlike new shifts, edits cannot be resumed if browser crashes. This is intentional to favor:
- Simplicity (no draft reconciliation)
- Safety (existing shift always intact)

---

## Recommendations for Workstream B

If edit experience improvements are considered:

1. **Optional Draft for Edits:** Could add `shift-edit-draft` to localStorage for edit recovery
2. **Concurrent Edit Detection:** Could detect if same shift edited elsewhere
3. **Autosave After Delay:** Could debounce and auto-save (trade-off: storage writes)
4. **Conflict Resolution:** If draft and shift diverge, present reconciliation UI
5. **Validation Timing:** Could validate per-field instead of only on save

---

## Next Workflow to Trace

After edit workflow is confirmed:

1. **Backup and Restore** (recovery path)
2. **Undo/Redo Safety** (state consistency)
3. **Delete Shift with Undo** (cascading effects)
