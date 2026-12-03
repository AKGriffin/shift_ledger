# State Ownership and Data Flow Consolidation

**Purpose:** Single source of truth for where every piece of shift-entry data lives, who owns it, how it flows, and when it's persisted.

**Scope:** Complete state landscape across both new-shift and edit-shift workflows

---

## Executive Summary

Shift Ledger has **three main data storage layers**:

1. **Persistent Storage (localStorage)** – Browser storage, survives app restart
2. **App State (memory)** – In-memory state, session-only
3. **DOM (HTML form)** – UI controls, session-only

**Critical principle:** Data flow is unidirectional:
```
localStorage → app state → DOM (read direction)
DOM → app state → localStorage (write direction)
```

---

## Storage Layer 1: Persistent Storage (localStorage)

### Key 1: `"shift-ledger:shifts"`
**Owner:** `shift-repository.js` (ShiftRepository.persist)  
**Type:** JSON array of shift objects  
**Lifetime:** Survives app restart, manual clear only  
**Updated:** On every new/edit/delete action  
**Atomicity:** Persist-before-publish (write before state update)  
**Single source of truth** for all saved shifts  

**Example Value:**
```json
[
  {
    "id": "shift-20240101-001",
    "date": "2024-01-01",
    "clockIn": "09:00",
    "clockOut": "17:00",
    "breakStart": "12:00",
    "breakEnd": "13:00",
    "job": "Manager",
    "workplaceId": "wp-001",
    "roleId": "role-001",
    "mealPeriod": "30min",
    "reports": [
      {
        "id": "report-001",
        "label": "Sales",
        "coverage": "worktime",
        "strictWhole": false,
        "afterWhole": false,
        "noSales": false,
        "noTips": false,
        "cash": 150.00,
        "card": 500.00,
        "other": 0.00,
        "tips": 100.00
      }
    ],
    "notes": ["Busy day", "New cashier trained"]
  },
  // ... more shifts
]
```

**Access Pattern:**
- **Read:** On app startup (restore to app state)
- **Write:** Persist-before-publish (before state update)
- **Atomicity:** Entire array written as single JSON (atomic)

---

### Key 2: `"shift-ledger:shifts:drafts"`
**Owner:** `shift-draft-repository.js` (ShiftDraftRepository.persist)  
**Type:** JSON object (map of draft snapshots)  
**Lifetime:** Survives app restart; cleared on successful save  
**Updated:** Auto-saved on every form change (new shifts only)  
**Atomicity:** Entire drafts object written as single JSON  

**Example Value:**
```json
{
  "current": {
    "entryMode": "guided",
    "guidedStep": 0,
    "formData": {
      "date": "2024-01-02",
      "clockIn": "09:00",
      "clockOut": "",
      "breakStart": "",
      "breakEnd": "",
      "workplace": "wp-001",
      "role": "role-001",
      "job": "",
      "mealPeriod": "30min",
      "noSalesReport": false,
      "noTipsReport": false,
      "reports": [
        {
          "id": "report-new-001",
          "label": "Sales",
          "coverage": "worktime",
          "strictWhole": false,
          "afterWhole": false,
          "noSales": false,
          "noTips": false,
          "cash": "",
          "card": "",
          "other": "",
          "tips": ""
        }
      ],
      "notes": [""]
    },
    "workedPeriods": [
      {
        "label": "Morning",
        "start": "09:00",
        "end": "12:00"
      }
    ],
    "reviewStep": null
  }
}
```

**Access Pattern:**
- **Read:** On app startup (if entry in progress, restore form)
- **Write:** Auto-save (every form change, debounced)
- **Clear:** On successful new shift save
- **Override:** When new shift started (previous draft discarded)

**Persistence Trigger:**
```javascript
// Every input/change event in form:
form.addEventListener('change', () => {
  shiftFormDirty = true;
  // ... later in event loop:
  saveShiftDraft();  // Throttled/debounced
});
```

---

### Key 3: `"shift-ledger:workplaces"`
**Owner:** `workplace-repository.js` (WorkplaceRepository.persist)  
**Type:** JSON object with workplaces array  
**Lifetime:** Survives app restart  
**Updated:** When workplaces added, archived, or roles modified  
**Scope:** Referenced during shift entry (workplace/role selection)  

**Example Value:**
```json
{
  "workplaces": [
    {
      "id": "wp-001",
      "name": "Restaurant A",
      "archived": false,
      "roles": [
        {
          "id": "role-001",
          "name": "Server",
          "hourly": 15.00
        },
        {
          "id": "role-002",
          "name": "Host",
          "hourly": 14.00
        }
      ]
    },
    {
      "id": "wp-002",
      "name": "Restaurant B",
      "archived": true,
      "roles": []
    }
  ]
}
```

---

## Storage Layer 2: App State (Memory)

**Owner:** `app-data.js` (AppState store)  
**Lifetime:** Session-only (cleared on page reload)  
**Purpose:** Fast, queryable in-memory representation of localStorage  
**Atomicity:** Partial updates allowed (single field changes)  

### State Object Structure

```javascript
const state = {
  // Shifts data (from localStorage["shift-ledger:shifts"])
  shifts: [
    // ... full shift objects from storage
  ],

  // Current entry/edit mode marker
  editingShiftId: null,  // null = new entry, string = edit existing

  // Workplaces and roles (from localStorage["shift-ledger:workplaces"])
  workplaces: {
    workplaces: [
      // ... full workplaces array
    ]
  },

  // Dashboard/reporting metadata (cached, computed)
  // Not persisted separately; computed from shifts array
  dailyTotals: {},
  monthlyMetrics: {}
}
```

---

## Storage Layer 3: DOM (Session-Only)

**Owner:** `script.js` globals and HTML form elements  
**Lifetime:** Per-session (cleared on page reload)  
**Purpose:** UI rendering and user input capture  

### Form Control State

```html
<!-- In #shift-entry-form -->
<input id="shift-date" type="date">
<input id="shift-clock-in" type="time">
<input id="shift-clock-out" type="time">
<input id="shift-break-start" type="time">
<input id="shift-break-end" type="time">
<select id="shift-workplace">
<select id="shift-role">
<input id="shift-job" type="text">
<select id="shift-meal-period">

<!-- Report fields (dynamic) -->
<div id="flexible-report-list">
  <div data-report-period="report-001">
    <input data-report-field="label">
    <input data-report-field="coverage">
    <!-- ... all report fields -->
  </div>
</div>

<!-- Notes -->
<ul id="shift-notes-list">
  <li class="note-row">
    <textarea class="note-input"></textarea>
  </li>
</ul>
```

---

## Data Flow: New Shift Workflow

### Entry Point → State → Storage

```
1. USER ACTION (Browser)
   └─ Click "New Shift" button

2. FORM INITIALIZATION (script.js)
   └─ resetForm()
   └─ state.editingShiftId = null  ← Marker: new shift
   └─ entryMode = "guided" or "manual"
   └─ Restore draft from localStorage["shift-ledger:shifts:drafts"]
     └─ If draft exists, populate form controls
     └─ If no draft, show empty form

3. USER ENTERS DATA (Browser)
   └─ Type into form controls
   └─ Change events fire
   └─ shiftFormDirty = true  ← Marker: unsaved changes
   └─ [every 500ms debounced] saveShiftDraft()
     └─ Build draft snapshot from form controls
     └─ localStorage["shift-ledger:shifts:drafts"] ← Write
     └─ Confirm write succeeded (error handling)

4. USER SUBMITS FORM (Browser)
   └─ Click "Save" button
   └─ Form validation (time ranges, amounts, etc.)
   └─ readFormValues() → Extract all form data
   └─ Create new shift object with auto-generated ID
   └─ window.ShiftDomain.addShift(shift) → Action object
   └─ commitShiftAction(action)

5. PERSIST-BEFORE-PUBLISH (shift-repository.js)
   └─ Calculate new shifts array: [...state.shifts, newShift]
   └─ shiftRepository.persist(action, (shifts) => {
       └─ shiftStorage.write(STORAGE_KEY, shifts)  ← WRITE 1
       └─ localStorage["shift-ledger:shifts"] ← NEW ARRAY
     })
   └─ If write fails: Stop, show error, state unchanged
   └─ If write succeeds: Continue

6. STATE UPDATE (app-data.js)
   └─ state.shifts.push(newShift)  ← Add to array
   └─ state.editingShiftId = null  ← Clear edit marker
   └─ shiftFormDirty = false
   └─ entryMode = null
   └─ Clear draft from localStorage
     └─ localStorage["shift-ledger:shifts:drafts"].current = null
     └─ localStorage["shift-ledger:shifts:drafts"] ← WRITE 2

7. UI UPDATE (script.js)
   └─ resetForm()
   └─ renderDashboard()
   └─ renderPreviousShifts()
   └─ appNavigation.showView("dashboard")
   └─ setStatus("Shift saved.")
```

**Data Ownership at Each Stage:**

| Stage | Location | Owner | Persisted? |
|-------|----------|-------|-----------|
| Form controls | DOM | `script.js` | No |
| `shiftFormDirty` | Memory | `script.js` global | No |
| Draft snapshot | localStorage | `shift-draft-repository.js` | Yes |
| `state.editingShiftId` | Memory | `app-data.js` | No |
| `state.shifts` | Memory | `app-data.js` | No |
| Serialized shifts | localStorage | `shift-repository.js` | Yes |

---

## Data Flow: Edit Shift Workflow

### Key Differences from New Shift

```
1. ENTRY POINT → DIFFERENT
   └─ Click "Edit" on existing shift
   └─ state.editingShiftId = shift.id  ← NOT null
   └─ populateForm(shift)
     └─ Load values from state.shifts[index] → Form controls
     └─ No draft created for edits

2. USER ENTERS DATA → DIFFERENT
   └─ Modify form control values
   └─ shiftFormDirty = true
   └─ [NO auto-save to localStorage]  ← Key difference
     └─ saveShiftDraft() checks state.editingShiftId !== null
     └─ Returns early, skips draft save
   └─ Form state remains in-memory only

3. USER SUBMITS → SAME
   └─ Validation, readFormValues()
   └─ window.ShiftDomain.replaceShift(shift)  ← Different action
   └─ commitShiftAction(action)

4. PERSIST-BEFORE-PUBLISH → SIMILAR
   └─ Calculate new shifts array: replace shift at index
   └─ shiftRepository.persist(action, (shifts) => {
       └─ localStorage["shift-ledger:shifts"] ← Write with replacement
     })

5. STATE UPDATE → SIMILAR
   └─ state.shifts[index] = updatedShift
   └─ state.editingShiftId = null
   └─ [No draft to clear - wasn't saved]

6. UI UPDATE → SAME
   └─ resetForm()
   └─ renderDashboard()
   └─ renderPreviousShifts()
```

**Why No Draft for Edits?**
- Existing shift is already persisted (safe backup)
- Complexity of draft reconciliation not justified
- Trade-off: Favor safety over edit recovery

---

## State Ownership Map: Complete Reference

### By Component/Module

#### `app-data.js` (AppState)
Owns:
- `state.shifts[]` – Array of all saved shifts
- `state.editingShiftId` – Current edit target
- `state.workplaces` – Workplaces and roles
- Persistence: Synced from/to localStorage

Responsibilities:
- Restore from localStorage on startup
- Reflect all state changes after actions
- Provide read access to other modules
- Trigger re-renders on state change

#### `script.js` (Form Controller)
Owns:
- Form control values (via DOM)
- `entryMode` global – "guided" or "manual"
- `shiftFormDirty` – Unsaved changes marker
- `shiftReviewing` – In review state marker
- `shiftFormProgress` – Step completion tracking
- `guidedStep` – Current guided-entry step
- Persistence: None (session-only)

Responsibilities:
- Capture user input
- Trigger draft auto-save
- Validate before submit
- Render UI based on state
- Extract form values into shift objects

#### `shift-repository.js` (ShiftRepository)
Owns:
- Persist-before-publish logic
- Action reducer (new/edit/delete)
- Storage write atomicity
- Persistence: Writes to localStorage["shift-ledger:shifts"]

Responsibilities:
- Calculate new state from actions
- Write to storage before state update
- Handle storage errors
- Provide rollback on failure

#### `shift-draft-repository.js` (ShiftDraftRepository)
Owns:
- Draft snapshots (for new shifts only)
- Persistence: Writes to localStorage["shift-ledger:shifts:drafts"]

Responsibilities:
- Capture form state at regular intervals
- Restore on app restart
- Clear on successful save
- Throttle writes (don't write every keystroke)

#### `workplace-repository.js` (WorkplaceRepository)
Owns:
- Workplaces and roles data
- Persistence: Writes to localStorage["shift-ledger:workplaces"]

Responsibilities:
- Store workplace/role definitions
- Provide for workplace selection
- Handle workplace archival
- Trigger role updates

---

## Critical Invariants

### Invariant 1: Persist-Before-Publish
**Rule:** localStorage write MUST succeed before app state updates.

**Verification:**
```javascript
function persist(action, writeCallback) {
  try {
    const newState = this.reducedWith(action);
    writeCallback(newState);  // ← Write first
    // Only if write succeeds:
    this.state = newState;    // ← Then update
  } catch (e) {
    // State unchanged, storage unchanged
    throw e;  // Propagate to caller
  }
}
```

**What this guarantees:**
- If localStorage write fails → App state unchanged
- If write succeeds but state update fails → Data inconsistency (bug)
- Result: Storage is always source of truth

---

### Invariant 2: Draft Isolation (New Shifts Only)
**Rule:** Draft is only saved for new shifts (editingShiftId === null)

**Verification:**
```javascript
function saveShiftDraft() {
  if (!entryMode || state.editingShiftId !== null || !shiftFormDirty) {
    return;  // ← Don't save if editing
  }
  // Draft save only for new shifts
}
```

**What this guarantees:**
- Existing shifts are never overwritten by draft confusion
- Draft serves as "incomplete new shift" only
- Clear ownership: existing shift vs. new draft

---

### Invariant 3: Atomicity of Array Writes
**Rule:** Entire shifts array is written as single JSON value

**Verification:**
```javascript
// Storage.write() receives entire array
localStorage.setItem("shift-ledger:shifts", JSON.stringify(allShifts));

// No partial writes (no incremental updates)
// No field-level updates
// No concurrent modification risk (single-threaded JavaScript)
```

**What this guarantees:**
- No partial shift updates
- No corruption from concurrent writes
- Recovery is all-or-nothing (entire array or nothing)

---

### Invariant 4: Single Source of Truth
**Rule:** localStorage is authoritative; app state is cache

**Verification:**
```
On startup:
  shifts = JSON.parse(localStorage["shift-ledger:shifts"])
  state.shifts = shifts

On update:
  newArray = [...state.shifts, newShift]
  localStorage["shift-ledger:shifts"] = JSON.stringify(newArray)  ← Write first
  state.shifts = newArray  ← Update after

On error:
  localStorage unchanged
  state.shifts unchanged
  User can retry
```

**What this guarantees:**
- If app crashes during save → localStorage is correct
- If app crashes after save → state re-hydrated from storage
- Never data loss from app-state corruption

---

## Workflow State Diagrams

### New Shift State Machine

```
START
  ↓
resetForm()
  ├─ entryMode = null
  ├─ editingShiftId = null
  ↓
showEntryMode() [user chooses guided/manual]
  ├─ entryMode = "guided" or "manual"
  ├─ Restore from draft if available
  ↓
USER ENTERS DATA
  ├─ shiftFormDirty = true
  ├─ [debounced] saveShiftDraft()
  │   └─ localStorage["shift-ledger:shifts:drafts"] ← write
  ↓
REVIEW / SAVE ATTEMPT
  ├─ Validation
  │  ├─ If invalid → Show errors, stay in form
  │  └─ If valid → Continue
  ├─ createShiftFromForm()
  ├─ commitShiftAction(addShift)
  │  ├─ persist-before-publish
  │  │  └─ localStorage["shift-ledger:shifts"] ← write (append)
  │  ├─ state.shifts.push(newShift)
  │  ├─ Clear draft
  │  │  └─ localStorage["shift-ledger:shifts:drafts"].current = null
  │  └─ Success!
  ↓
resetForm()
  └─ DONE
```

### Edit Shift State Machine

```
DASHBOARD/HISTORY
  ↓
User clicks "Edit shift"
  ├─ populateForm(shift)
  ├─ state.editingShiftId = shift.id
  ├─ Load form controls from shift
  ├─ No draft created
  ↓
USER MODIFIES DATA
  ├─ shiftFormDirty = true
  ├─ [NO auto-save to localStorage]  ← Key difference
  ↓
REVIEW / SAVE ATTEMPT
  ├─ Validation
  │  ├─ If invalid → Show errors, stay in form
  │  └─ If valid → Continue
  ├─ createShiftFromForm()
  ├─ commitShiftAction(replaceShift)
  │  ├─ persist-before-publish
  │  │  └─ localStorage["shift-ledger:shifts"] ← write (replace)
  │  ├─ state.shifts[index] = updatedShift
  │  ├─ state.editingShiftId = null
  │  └─ Success!
  ↓
resetForm()
  └─ DONE
```

---

## Data Consistency Checks

### Startup Verification
```javascript
// On app load:
1. Load shifts from localStorage
2. Load workplaces from localStorage
3. Load draft from localStorage (if exists)
4. Verify no active entryMode + editingShiftId
   (should be null after page reload)
5. Verify edited shift still exists in state.shifts
   (safety check for edit mode recovery)
```

### Save Verification
```javascript
// Before write:
1. Calculate new shifts array
2. Verify shift ID is unique (new) or exists (edit)
3. Validate storage write succeeded
4. Wait for state update confirmation

// After save:
1. Reload from localStorage (verify write)
2. Compare app state to storage (should match)
3. Confirm draft cleared (for new shifts)
```

---

## Known Limitations and Trade-offs

| Limitation | Impact | Rationale |
|-----------|--------|-----------|
| No edit draft | Lost changes if crash during edit | Complexity vs. benefit (existing shift is safe backup) |
| Single localStorage key | Failure of one shift fails all | Single atomic write preferred over multiple |
| No concurrent editing | Race condition if edited elsewhere | Single-user personal app (acceptable) |
| No undo/redo | No history of edits | Would require action log (future enhancement) |
| Form state in DOM | Lost on page reload (new shifts) | Draft system recovers for new shifts only |
| No conflicting field validation | May save inconsistent data | Validation on save is sufficient |

---

## Recommendations for Future Improvements

### Phase 2B: Advanced State Management
1. **Edit Draft Recovery** – Add optional draft for edits (storage overhead)
2. **Action Log** – Maintain edit history (for undo/redo)
3. **Conflict Detection** – Warn if shift edited elsewhere
4. **Field-Level Validation** – Show errors per-field as user types
5. **Autosave Interval** – Save without user clicking save button

### Phase 3: Architecture Refactor
1. **Vitest Integration** – Browser tests use Vitest instead of custom runner
2. **Reactive State** – Use signals/observables for state updates
3. **Async State Management** – Queue writes, handle offline scenarios
4. **Persistence Layer** – Abstract storage (localStorage vs. IndexedDB)

---

## References

**Related Documents:**
- `WORKFLOW-TRACE-NEW-SHIFT-SAVE.md` – Detailed 7-phase new shift flow
- `WORKFLOW-TRACE-EDIT-SHIFT.md` – Detailed edit shift flow
- `WORKSTREAM-A-BASELINE-REPORT.md` – Test baseline and coverage

**Key Files:**
- `assets/js/app-data.js` – AppState definition and restoration
- `assets/js/script.js` – Form controller (lines 1676-1740 for draft save)
- `assets/js/shift-repository.js` – Persist-before-publish implementation
- `assets/js/shift-draft-repository.js` – Draft snapshots
- `tests/guided-entry.test.js` – 287 browser tests covering workflows
