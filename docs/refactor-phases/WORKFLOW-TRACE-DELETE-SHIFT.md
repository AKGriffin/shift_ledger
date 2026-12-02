# Critical Workflow Trace: Delete Shift

**Purpose:** Document the data flow for deleting an existing shift and cascading updates.

**Scope:** Happy path (no errors, successful deletion and re-render)

**Coverage:** Atomic delete, state consistency, dashboard/history re-render, UI recovery

---

## Overview

```
User Action Timeline:
1. User views shift in history or detail view
2. User clicks "Delete this shift" button
3. Confirmation (implicit or explicit)
4. Shift removed from storage
5. App state updated
6. Dashboard and history re-rendered
7. Navigation handled (open next shift if in detail modal, else return to dashboard)
```

**Key Characteristics:**
- Delete is immediate (no confirmation dialog shown in current code)
- Uses same persist-before-publish pattern as save
- Cascading updates: Dashboard totals, history list, possibly open detail modal
- Special case: If deleting from detail modal, open adjacent shift or close modal

---

## Detailed Workflow Trace

### Phase 1: User Initiates Delete

**Where:** Shift detail card click handler in `script.js` [line 1042]

**What happens:**
1. User clicks delete button in shift detail modal/card
2. Click handler routes to delete logic
3. Collects context: Which shift list entry was clicked, is modal open
4. Calls `commitShiftAction(window.ShiftDomain.deleteShift(shiftId))`

**Code Flow:**
```javascript
// In shift detail card click handler [line 1042]
if (button.classList.contains("delete-shift")) {
    const entries = [...shiftList.querySelectorAll(".shift-entry")];
    const entryIndex = entries.indexOf(card.closest(".shift-entry"));
    const wasInDialog = Boolean(card.closest("dialog"));
    
    // ↓ Attempt delete via persist-before-publish
    try {
        if (!commitShiftAction(window.ShiftDomain.deleteShift(shiftId))) {
            return;  // Persist-before-publish failed
        }
    } catch (error) {
        console.error("Unable to delete shift:", error);
        setStatus(error.message, true);
        return;  // Show error, don't proceed
    }
    
    // ↓ Only if delete succeeds
    // (Cascading updates below)
}
```

**State Captured:**
```javascript
entries = Array of .shift-entry elements from DOM
entryIndex = Position of deleted shift in list (0-based)
wasInDialog = Boolean (true if delete came from modal, false if from list)
```

**Storage Access:** None yet (read-only DOM queries)

---

### Phase 2: Create Delete Action

**Where:** `window.ShiftDomain.deleteShift()` in shift-domain.js

**What happens:**
1. ShiftDomain creates a DELETE_SHIFT action
2. Action contains only the shift ID and new shifts array

**Action Object:**
```javascript
{
    type: "DELETE_SHIFT",
    payload: {
        shiftId: "shift-20240101-001",
        shifts: [
            // ← All remaining shifts (original minus the deleted one)
            // Not the full shift object, just the filtered array
        ]
    }
}
```

**State Changes:** None yet (pure action creation)

---

### Phase 3: Persist-Before-Publish (Atomic Delete)

**Where:** `commitShiftAction()` → `shiftRepository.persist()` [shift-repository.js]

**What happens (identical to save workflows):**

#### Step 3a: Calculate New State
```javascript
// shiftRepository.persist() receives DELETE_SHIFT action
const newShifts = this.reducedWith(action);
// Action reducer filters out the deleted shift
// Result: All shifts except the one being deleted
```

**What changes in newShifts array:**
```javascript
// OLD:
[
    { id: "shift-123", ... },
    { id: "shift-456", ... },  // ← Being deleted
    { id: "shift-789", ... }
]

// NEW (after deletion):
[
    { id: "shift-123", ... },
    { id: "shift-789", ... }   // ← Gap closed
]
```

#### Step 3b: Persist-Before-Publish
```javascript
shiftRepository.persist(action, (shifts) => {
    shiftStorage.write(STORAGE_KEY, shifts);  // ← Write first
});
```

**Storage location:**
```
localStorage["shift-ledger:shifts"] = JSON.stringify(newShifts)
// Now contains only remaining shifts (smaller array)
```

#### Step 3c: State Update (Only if Write Succeeded)
```javascript
// Only after write succeeds:
state.shifts = newShifts;  // Replace entire array (now shorter)
```

**Guarantees:**
- If write fails: state.shifts unchanged, storage unchanged, deleted shift still exists
- If write succeeds: storage is authoritative, app state matches storage
- No partial deletes: Either deleted completely or not at all (atomic)

---

### Phase 4: Cascading UI Updates

**Where:** `script.js` - After successful delete [line 1052]

**What happens (in sequence):**

#### Step 4a: Re-render Dashboard
```javascript
renderDashboard();
```

**What this does:**
- Recalculates totals (daily, monthly, etc.) from new state.shifts array
- Regenerates dashboard summary cards
- Summary now excludes deleted shift's earnings/tips/hours
- If daily view: May remove entire day if last shift deleted

**Example:** If deleted shift had $150 tips:
```javascript
// BEFORE: Dashboard shows $1,250 total tips
// DELETE: Shift with $150 tips
// AFTER: Dashboard shows $1,100 total tips
```

#### Step 4b: Re-render Previous Shifts (History)
```javascript
renderPreviousShifts();
```

**What this does:**
- Regenerates shift history list from state.shifts array
- Deleted shift no longer appears
- Adjacent shifts visually close the gap
- Month/day groupings updated if needed

**Example:** If shift was last in a date:
```javascript
// BEFORE:
// --- January 1 ---
// 09:00-17:00 (deleted)
// --- January 2 ---
// 10:00-18:00

// AFTER:
// --- January 2 ---
// 10:00-18:00
```

#### Step 4c: Handle Modal Recovery (If Deleting from Detail View)
```javascript
if (wasInDialog) {
    const remaining = [...shiftList.querySelectorAll(".shift-entry")];
    const neighbor = remaining[Math.min(entryIndex, remaining.length - 1)];
    if (neighbor) {
        openShiftDetail(neighbor, { fromNav: true });  // Open next shift
    }
    // If no neighbor, modal stays closed (or closes implicitly)
}
```

**What this does:**
- If user deleted from modal, automatically open next shift
- Prevents "modal closes leaving user confused"
- If deleted shift was last in list, don't open anything
- Uses `Math.min(entryIndex, remaining.length - 1)` to handle edge case
  - If deleted shift was at end (entryIndex=5, remaining=5), use index 4 (last)
  - If more shifts exist, use same index (now points to next shift)

**Example:**
```javascript
// Deleting shift at index 2 of 5 shifts
entryIndex = 2
remaining.length = 4  // After delete
Math.min(2, 3) = 2    // Points to new shift at index 2
                      // (which was originally at index 3)
```

---

### Phase 5: Status Update and Navigation

**Where:** `script.js` - After cascading updates

**What happens:**
```javascript
setStatus("Shift deleted.");
// Show success message to user
// Message expires after 6 seconds
```

**User Experience:**
- Toast/banner shows "Shift deleted."
- Dashboard updated below (or history if in list view)
- If deleted from modal: Adjacent shift now shown in modal
- If deleted from list: User still viewing history with updated list

---

## Detailed Comparison: New vs. Edit vs. Delete

```
┌──────────────────────────────────────────────────────────────┐
│                   ACTION COMPARISON                          │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ ASPECT              │ NEW    │ EDIT   │ DELETE              │
│ ────────────────────┼────────┼────────┼─────────────         │
│ Action Type         │ ADD    │ REPLACE│ DELETE              │
│ Array Operation     │ Append │ Replace│ Filter              │
│ State.shifts size   │ +1     │ same   │ -1                  │
│ Dashboard impact    │ Totals↑│ Totals │ Totals↓             │
│ History impact      │ Add row│ Update │ Remove row          │
│ Cascading updates   │ Small  │ Medium │ Large (dashboard)   │
│ Modal recovery      │ N/A    │ N/A    │ Open adjacent       │
│ Draft cleanup       │ Yes    │ No     │ No                  │
│ Undo needed?        │ Maybe  │ Maybe  │ Maybe               │
│ Data loss risk      │ Low    │ Medium │ High (permanent)    │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## State Ownership Map (Delete Operation)

| State | Owner | Change | Persistence |
|-------|-------|--------|-------------|
| `state.shifts[]` | app-data.js | Becomes shorter (filter) | localStorage |
| `state.editingShiftId` | app-data.js | No change | Transient |
| Dashboard totals | Computed | Recalculated from new shifts | No (computed) |
| History list | Computed | Re-rendered from new shifts | No (computed) |
| Modal open/closed | UI state | May stay open (adjacent) | No (transient) |

**Key Point:** Only `state.shifts` changes in persistent state. Everything else (dashboard totals, history) is computed/derived and re-rendered.

---

## Error Cases and Recovery

### Case 1: User Deletes Shift from Detail Modal
```
Scenario: User viewing shift detail, clicks "Delete"
Before: Modal open, shift visible
Action: Delete via persist-before-publish
After: 
  ✅ localStorage updated (shift gone)
  ✅ state.shifts updated
  ✅ Dashboard re-rendered (totals updated)
  ✅ History re-rendered (row removed)
  ✅ Modal stays open with ADJACENT shift loaded
  ✅ User can continue reviewing nearby shifts
Result: Smooth UX, no confusion
```

### Case 2: User Deletes Last Shift of the Day
```
Scenario: Last shift on a date, user deletes it
Before: 
  - History shows: "--- January 1 --- [shift]"
  - Dashboard includes that day's totals
Action: Delete via persist-before-publish
After:
  ✅ localStorage updated
  ✅ Dashboard totals updated (day's earnings removed)
  ✅ History re-rendered
  ✅ Day header ("--- January 1 ---") no longer shown
  ✅ Next day (if exists) becomes first visible
Result: Clean removal, no orphaned headers
```

### Case 3: User Deletes Shift While Filtering History
```
Scenario: History filtered (e.g., by date range), user deletes
Before:
  - History shows only shifts from April 2024
  - Other months hidden
Action: Delete via persist-before-publish
After:
  ✅ localStorage updated (shift gone)
  ✅ Dashboard re-rendered (all totals updated)
  ✅ History re-rendered WITH CURRENT FILTER REAPPLIED
  ✅ Remaining April shifts still visible
  ✅ Other months still hidden
Result: Filter persists, results updated
```

### Case 4: Storage Write Fails (Quota Exceeded)
```
Scenario: Browser storage full, user tries to delete
Before: state.shifts has N shifts, localStorage has N shifts
Action: Try delete → persist-before-publish
  1. Calculate newShifts (N-1 shifts)
  2. Try write: localStorage.setItem(key, JSON.stringify(newShifts))
  3. FAIL: QuotaExceededError thrown
Effect:
  ✅ state.shifts NOT updated (still N shifts)
  ✅ localStorage NOT updated (still N shifts)
  ✅ Deleted shift STILL EXISTS
  ✅ UI UNCHANGED (delete reverted)
  ✅ User shown error message
Recovery:
  - User clears storage for other apps
  - User retries delete
  - If retry succeeds, shift deleted
Result: Atomic failure; no partial deletes
```

### Case 5: Delete from List While Modal Opens
```
Scenario: Race condition (unlikely but possible)
Before: History list visible, detail modal opening
Action: User clicks delete in list while modal loading
Result:
  ✅ persist-before-publish still atomic
  ✅ Delete completes before modal finishes
  ✅ Shift removed from storage
  ✅ Modal may try to load deleted shift
  ✗ Error handling needed in modal load
Note: Current code handles gracefully (shift query returns undefined)
```

---

## Cascading Effects Analysis

### Dashboard Totals Impact
When a shift is deleted, dashboard must recalculate:
- **Daily totals:** earnings, tips, hours, shifts-per-day
- **Monthly totals:** sum of all days in month
- **Weekly/periodic:** if applicable

**Example calculation:**
```javascript
// BEFORE DELETE
state.shifts = [
    { id: "1", clockIn: "09:00", clockOut: "17:00", tips: 100 },
    { id: "2", clockIn: "10:00", clockOut: "18:00", tips: 150 },  // ← DELETE
    { id: "3", clockIn: "09:30", clockOut: "17:30", tips: 120 }
]

// Daily totals for April 1:
// tips = 100 + 150 + 120 = 370

// AFTER DELETE
state.shifts = [
    { id: "1", clockIn: "09:00", clockOut: "17:00", tips: 100 },
    { id: "3", clockIn: "09:30", clockOut: "17:30", tips: 120 }
]

// Daily totals for April 1 (recalculated):
// tips = 100 + 120 = 220  ← Updated automatically
```

### History List Impact
When a shift is deleted, history must:
- Remove shift row from DOM
- Re-group by date/week if applicable
- Remove empty date groups if last shift deleted

**Example rendering:**
```html
<!-- BEFORE DELETE -->
<div class="shift-date-group">
  <h4>April 1</h4>
  <div class="shift-entry" data-shift-id="shift-1">09:00-17:00</div>
  <div class="shift-entry" data-shift-id="shift-2">10:00-18:00</div>  <!-- DELETE -->
  <div class="shift-entry" data-shift-id="shift-3">09:30-17:30</div>
</div>

<!-- AFTER DELETE & RE-RENDER -->
<div class="shift-date-group">
  <h4>April 1</h4>
  <div class="shift-entry" data-shift-id="shift-1">09:00-17:00</div>
  <div class="shift-entry" data-shift-id="shift-3">09:30-17:30</div>
</div>
```

---

## Test Coverage

### Unit Tests (Node)
- ✅ Shift array filtering in action reducer
- ✅ State update with smaller array
- ✅ Dashboard total recalculation
- ✅ Storage failure handling

### Browser Tests (via app-harness)
- ✅ Delete from history list
- ✅ Delete from detail modal
- ✅ Dashboard updates after delete
- ✅ History re-renders without deleted shift
- ✅ Modal recovery (open adjacent shift)

### Not Tested in Automated Suite
- Concurrent deletes (single-user app)
- Delete with filtered history (manual verification needed)
- Delete from very large shift list (performance edge case)
- Undo/restore after delete (not implemented)

---

## Atomic Delete Verification

**Persist-Before-Publish Applies to Delete:**

```
SEQUENCE:
1. Calculate newShifts (all shifts except deleted)
2. Write newShifts to localStorage  ← ATOMIC POINT
3. Update state.shifts = newShifts  ← Only if step 2 succeeds
4. Re-render UI from new state.shifts

GUARANTEE:
- If write fails: state.shifts unchanged, deleted shift still exists
- If write succeeds: storage and state match (deleted)
- No partial deletes (never in-between state)
```

**Verification in Code:**
```javascript
shiftRepository.persist(action, (shifts) => {
    shiftStorage.write(STORAGE_KEY, shifts);  // ← Write first
});
// Only if write succeeds does persist() return
state.shifts = newShifts;  // ← Then update state
```

---

## Considerations for Future Enhancement

### Undo/Redo for Delete
**Question:** Should users be able to undo a delete?

**Current Implementation:** No undo (permanent)

**Future Options:**
1. **Trash/Recycle:** Move to trash instead of permanent delete
   - Cost: Extra storage, cleanup logic
   - Benefit: Can restore recently deleted shifts

2. **Action Log:** Keep delete history in app state
   - Cost: Memory overhead, complexity
   - Benefit: Undo last N actions

3. **Browser's Undo:** Could use browser's native undo (future)
   - Cost: Coordination with browser
   - Benefit: Familiar UX

**Recommendation:** Defer to Workstream C (not critical for V1)

---

## Conclusions

### ✅ Persist-Before-Publish Verified
Shift is deleted from storage before app state updates. If deletion fails, shift remains unchanged.

### ✅ No Orphaned Data
Cascading updates (dashboard, history) ensure no orphaned references or stale data.

### ✅ Atomicity Preserved
Delete is all-or-nothing: Either shift is completely deleted or not at all.

### ✅ State Consistency Guaranteed
App state always reflects storage state after successful delete.

### ⚠️ No Undo Available
Deleted shifts are permanent (no recycle bin). This is by design for V1.

### ⚠️ Modal Recovery Depends on DOM State
If modal is open during delete, next shift is loaded from DOM state. Edge case but handled gracefully.

---

## Related Workflows

- [WORKFLOW-TRACE-NEW-SHIFT-SAVE.md](WORKFLOW-TRACE-NEW-SHIFT-SAVE.md) – Add shift (inverse of delete)
- [WORKFLOW-TRACE-EDIT-SHIFT.md](WORKFLOW-TRACE-EDIT-SHIFT.md) – Edit shift (modify instead of delete)
- [WORKFLOW-TRACE-BACKUP-RESTORE.md](WORKFLOW-TRACE-BACKUP-RESTORE.md) – Restore deleted shifts from backup

---

## Next Steps

After delete workflow verification:

1. **Trace backup/restore workflow** – User can recover deleted shifts
2. **Coupling & boundary analysis** – Review module dependencies
3. **Architecture improvements** – Recommend refactoring if needed
4. **Final recommendations** – Handoff to Workstream C

