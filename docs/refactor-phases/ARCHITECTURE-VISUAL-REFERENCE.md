# Entry Architecture: Visual Reference

**Purpose:** Quick visual guide to component ownership, data flows, and state management.

---

## High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           SHIFT LEDGER APP                               │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                       USER INTERFACE LAYER (DOM)                │    │
│  ├─────────────────────────────────────────────────────────────────┤    │
│  │  Dashboard View  │  History View  │  Entry Form  │  Settings    │    │
│  │  (renders        │  (renders      │  (captures  │  (renders    │    │
│  │   shifts array)  │   shifts array)│   user input)│   settings)  │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│           ↓                                   ↓                           │
│        READ                               WRITE                          │
│        From:                              To:                            │
│      state.shifts[]                   state.editingShiftId              │
│      state.workplaces                 shiftFormDirty                    │
│                                       entryMode                          │
│           ↓                               ↓                              │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │            STATE MANAGEMENT LAYER (In-Memory Objects)           │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │  app-data.js (AppState)                                         │   │
│  │  ├─ state.shifts[]           ← Array of all shifts              │   │
│  │  ├─ state.editingShiftId     ← Current edit target (or null)   │   │
│  │  └─ state.workplaces         ← Workplace/role definitions      │   │
│  │                                                                 │   │
│  │  script.js (Entry Controller - Global State)                   │   │
│  │  ├─ entryMode               ← "guided", "manual", or null      │   │
│  │  ├─ shiftFormDirty          ← Unsaved changes marker           │   │
│  │  ├─ shiftReviewing          ← In review-step state             │   │
│  │  ├─ guidedStep              ← Current step in guided mode      │   │
│  │  ├─ shiftFormProgress       ← Step completion tracking         │   │
│  │  └─ Form controls (DOM)     ← Input values captured from DOM   │   │
│  │                                                                 │   │
│  │  shift-repository.js (Action Processor)                        │   │
│  │  ├─ persist() ← Persist-before-publish implementation          │   │
│  │  ├─ reducedWith() ← State calculation from actions             │   │
│  │  └─ Actions: ADD_SHIFT, REPLACE_SHIFT, DELETE_SHIFT           │   │
│  │                                                                 │   │
│  │  shift-draft-repository.js (Draft Manager)                     │   │
│  │  ├─ persist() ← Saves draft snapshots                          │   │
│  │  └─ restore() ← Restores on app load                           │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│           ↓                                   ↓                          │
│        READ/WRITE                        WRITE                          │
│        From:                             To:                            │
│      localStorage keys                localStorage keys                │
│           ↓                                ↓                            │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │          PERSISTENT STORAGE LAYER (Browser localStorage)        │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │                                                                 │   │
│  │  shift-ledger:shifts                                           │   │
│  │  └─ JSON array of all saved shifts                            │   │
│  │     [{ id, date, clockIn, clockOut, reports, notes, ... }]   │   │
│  │                                                                 │   │
│  │  shift-ledger:shifts:drafts                                   │   │
│  │  └─ JSON object with current draft snapshot                   │   │
│  │     { current: { entryMode, formData, guidedStep, ... } }     │   │
│  │                                                                 │   │
│  │  shift-ledger:workplaces                                      │   │
│  │  └─ JSON object with workplace definitions                    │   │
│  │     { workplaces: [ { id, name, roles: [...] }, ... ] }       │   │
│  │                                                                 │   │
│  │  [Other keys: settings, dashboard, reports, etc.]             │   │
│  │                                                                 │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow: New Shift Entry

```
USER INTERACTION
        │
        ↓
┌──────────────────────────────────────────┐
│ Click "New Shift" button                 │
│ Entry mode chosen: "guided" or "manual"  │
└──────────────────────────────────────────┘
        │
        ↓ FORM INITIALIZATION
        │
        ├─ state.editingShiftId = null  ← Marker: new shift
        ├─ entryMode = "guided" or "manual"
        ├─ Restore draft from localStorage (if exists)
        └─ Populate form controls from draft
        │
        ↓ USER ENTERS DATA
        │
        ├─ Type into form controls
        ├─ Change events fire
        ├─ shiftFormDirty = true  ← Mark unsaved
        └─ [debounced] saveShiftDraft()
           │
           ├─ Capture form state
           ├─ Create draft snapshot
           └─ localStorage["shift-ledger:shifts:drafts"] ← WRITE
              └─ If write fails: Show error, retry on next change
        │
        ↓ USER CLICKS SAVE
        │
        ├─ Validation (times, amounts, etc.)
        │  ├─ If invalid → Show errors, stay in form
        │  └─ If valid → Continue
        │
        ├─ readFormValues() → shift object
        ├─ window.ShiftDomain.addShift(shift) → action
        └─ commitShiftAction(action)
           │
           ├─ PERSIST-BEFORE-PUBLISH
           │  │
           │  ├─ Calculate newShifts = [...state.shifts, newShift]
           │  ├─ localStorage["shift-ledger:shifts"] ← WRITE 1
           │  └─ If write fails: Stop, show error, state unchanged
           │     └─ User can retry
           │
           └─ STATE UPDATE (only if write succeeded)
              │
              ├─ state.shifts.push(newShift)
              ├─ state.editingShiftId = null
              ├─ entryMode = null
              ├─ shiftFormDirty = false
              └─ Clear draft: localStorage["shift-ledger:shifts:drafts"] ← WRITE 2
              │
              ↓ UI UPDATE
              │
              ├─ resetForm()
              ├─ renderDashboard()
              ├─ renderPreviousShifts()
              └─ appNavigation.showView("dashboard")
                 │
                 ↓
              SUCCESS ✓
```

---

## Data Flow: Edit Existing Shift

```
USER INTERACTION
        │
        ↓
┌──────────────────────────────────────────┐
│ Click "Edit" on existing shift in view   │
│ Shift detail modal/card → edit button    │
└──────────────────────────────────────────┘
        │
        ↓ FORM POPULATION
        │
        ├─ populateForm(shift)
        ├─ state.editingShiftId = shift.id  ← Marker: edit mode
        ├─ Load form controls from existing shift
        ├─ Set formTitle to "Edit Shift"
        └─ No draft created (different from new shift!)
        │
        ↓ USER MODIFIES FIELD
        │
        ├─ Type into form control
        ├─ Change event fires
        ├─ shiftFormDirty = true  ← Mark unsaved
        └─ [NO draft auto-save]  ← Key difference from new shift
           └─ saveShiftDraft() checks state.editingShiftId !== null
              └─ Returns early (skip draft save)
        │
        ↓ USER CLICKS SAVE
        │
        ├─ Validation (times, amounts, etc.)
        │  ├─ If invalid → Show errors, stay in form
        │  └─ If valid → Continue
        │
        ├─ readFormValues() → shift object
        ├─ window.ShiftDomain.replaceShift(shift) → action
        └─ commitShiftAction(action)
           │
           ├─ PERSIST-BEFORE-PUBLISH
           │  │
           │  ├─ Calculate newShifts = replace shift at index
           │  ├─ localStorage["shift-ledger:shifts"] ← WRITE
           │  └─ If write fails: Stop, show error, state unchanged
           │     └─ User can retry
           │
           └─ STATE UPDATE (only if write succeeded)
              │
              ├─ state.shifts[index] = updatedShift
              ├─ state.editingShiftId = null
              ├─ entryMode = null  (if was set)
              └─ shiftFormDirty = false
                 (Note: No draft to clear - wasn't saved)
              │
              ↓ UI UPDATE
              │
              ├─ resetForm()
              ├─ renderDashboard()
              ├─ renderPreviousShifts()
              └─ appNavigation.showView("dashboard")
                 │
                 ↓
              SUCCESS ✓
```

---

## Component Ownership Map

```
┌─────────────────────────────────────────────────────────────────┐
│                      DATA OWNERSHIP                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ PERSISTENT LAYER (localStorage) - AUTHORITATIVE                 │
│ Owner: Shift/Draft/Workplace Repositories                       │
│ ├─ shift-ledger:shifts              → shift-repository.js      │
│ ├─ shift-ledger:shifts:drafts       → shift-draft-repository   │
│ └─ shift-ledger:workplaces          → workplace-repository.js  │
│                                                                 │
│ APP STATE LAYER (In-Memory) - CACHE                             │
│ Owner: app-data.js (AppState)                                   │
│ ├─ state.shifts[]                   ← From localStorage        │
│ ├─ state.editingShiftId             ← Null or shift.id         │
│ └─ state.workplaces                 ← From localStorage        │
│                                                                 │
│ SESSION STATE LAYER (In-Memory Globals) - TRANSIENT             │
│ Owner: script.js (Entry Controller)                             │
│ ├─ entryMode                        ← User choice              │
│ ├─ shiftFormDirty                   ← Unsaved marker           │
│ ├─ shiftReviewing                   ← Review step marker       │
│ ├─ guidedStep                       ← Step tracking            │
│ ├─ shiftFormProgress                ← Step completion          │
│ └─ Form controls (DOM)              ← User input               │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Critical Invariants (Guarantees)

```
╔════════════════════════════════════════════════════════════════════╗
║                 PERSIST-BEFORE-PUBLISH PATTERN                     ║
╠════════════════════════════════════════════════════════════════════╣
║                                                                    ║
║  STEP 1: Write to Storage (MUST SUCCEED FIRST)                   ║
║  ─────────────────────────────────────────────                   ║
║  localStorage.setItem(key, JSON.stringify(newArray))              ║
║          ↓                                                         ║
║  If write fails → Exception thrown, app state unchanged           ║
║                                                                    ║
║  STEP 2: Update App State (ONLY IF STEP 1 SUCCEEDS)              ║
║  ─────────────────────────────────────────────────               ║
║  state.shifts = newArray                                          ║
║          ↓                                                         ║
║  Now app state reflects what's in storage                         ║
║                                                                    ║
║  GUARANTEE: Storage is always source of truth                     ║
║  ─────────────────────────────────────────────                   ║
║  If browser crash: Restart app → reload from storage              ║
║  If validation fails: State unchanged, can retry                  ║
║  If data invalid: Storage still has last valid state              ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
```

---

## State Transitions: Entry Mode

```
START
  │
  ├─→ entryMode = null  (no entry)
  │      │
  │      ├─ User clicks "New Shift"
  │      │
  │      ↓
  │  
  ├─→ entryMode = "guided"  (guided step-by-step)
  │      │
  │      ├─ [User enters data]
  │      ├─ [Advances through steps]
  │      │
  │      ├─→ shiftReviewing = true  (review step)
  │      │      │
  │      │      ├─ User clicks "Save"
  │      │      │
  │      │      ↓ Persist-before-publish
  │      │
  │      ↓
  │  
  ├─→ entryMode = null  (save succeeds)
  │      │
  │      ↓ END
  │
  │
  ├─→ entryMode = "manual"  (free-form entry)
  │      │
  │      ├─ [User fills form freely]
  │      │
  │      ├─ User clicks "Save"
  │      │
  │      ↓ Persist-before-publish
  │
  ├─→ entryMode = null  (save succeeds)
  │      │
  │      ↓ END
```

---

## State Transitions: Editing Marker

```
START
  │
  ├─→ state.editingShiftId = null  (no edit)
  │      │
  │      ├─ User clicks "Edit" on shift
  │      │
  │      ↓
  │  
  ├─→ state.editingShiftId = "shift-123"  (editing mode)
  │      │
  │      ├─ [User modifies form]
  │      ├─ [No draft saved to localStorage]
  │      │
  │      ├─ User clicks "Save"
  │      │
  │      ↓ Persist-before-publish
  │
  ├─→ state.editingShiftId = null  (save succeeds)
  │      │
  │      ↓ END
  │
  │
  ALTERNATIVE: User cancels edit
  │
  ├─→ state.editingShiftId = null  (without saving)
  │      │
  │      ├─ [Changes discarded]
  │      │
  │      ↓ END
```

---

## Error Recovery: Draft-Based Recovery

```
SCENARIO: User is entering new shift, browser crashes

┌─────────────────────────────────────────────────┐
│ BEFORE CRASH                                    │
├─────────────────────────────────────────────────┤
│                                                 │
│ Form controls: User typed "09:00" for clock-in │
│ State.shifts: Safe in app-data                 │
│ localStorage["shifts:drafts"]: Contains draft   │
│   with clockIn: "09:00", status: incomplete   │
│                                                 │
└─────────────────────────────────────────────────┘
        ↓ [BROWSER CRASH]
┌─────────────────────────────────────────────────┐
│ AFTER RESTART                                   │
├─────────────────────────────────────────────────┤
│                                                 │
│ App loads → index.html → script.js runs        │
│         │                                       │
│         ├─ app-data.js restores state.shifts   │
│         │  from localStorage                   │
│         │                                       │
│         ├─ shift-draft-repository restores     │
│         │  draft from localStorage             │
│         │                                       │
│         ├─ showEntryMode() checks for draft    │
│         │                                       │
│         ├─ Draft found → Populate form         │
│         │                                       │
│         └─ User sees: "Resume entry?"          │
│            + Form pre-filled with draft data   │
│                                                 │
│ USER ACTION: Edit remaining fields, save       │
│         ↓                                       │
│ ✓ Shift saved                                  │
│                                                 │
└─────────────────────────────────────────────────┘

NOTE: This recovery only works for NEW shifts
      (state.editingShiftId === null)
      
      For EDITS (state.editingShiftId !== null):
      - No draft saved
      - Browser crash = lost changes
      - Original shift is safe (persist-before-publish)
```

---

## Error Recovery: Persist-Before-Publish Guarantee

```
SCENARIO: Storage write fails (quota exceeded)

┌─────────────────────────────────────────────────────────┐
│ DURING SAVE                                             │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ 1. User clicks "Save"                                  │
│    └─ commitShiftAction(action)                        │
│                                                         │
│ 2. shift-repository.persist() calculates new state     │
│    newShifts = [...state.shifts, newShift]             │
│                                                         │
│ 3. Try write: localStorage.setItem(key, JSON)          │
│    └─ FAIL: QuotaExceededError                         │
│                                                         │
│ 4. Exception caught:                                   │
│    - state.shifts NOT updated                          │
│    - entryMode NOT cleared                             │
│    - Form NOT reset                                    │
│    - User still in entry screen                        │
│                                                         │
│ RESULT: Everything rolled back                         │
│                                                         │
└─────────────────────────────────────────────────────────┘
        ↓ USER GETS ERROR MESSAGE
┌─────────────────────────────────────────────────────────┐
│ USER OPTIONS                                            │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ 1. Clear browser storage for other apps (manual)       │
│    └─ User: Settings → Storage → Clear data            │
│                                                         │
│ 2. Try save again after clearing                       │
│    └─ User: Click "Save" button again                  │
│       └─ This time write might succeed                 │
│                                                         │
│ 3. Export data before clearing (if paranoid)           │
│    └─ Backup to CSV first                              │
│                                                         │
│ GUARANTEE: No data corruption, no data loss            │
│            Original shifts untouched                   │
│            Form data intact (can retry)                │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Module Interactions

```
┌─────────────────────────────────────────────────────────────────┐
│                     DEPENDENCY GRAPH                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  script.js (Form Controller) [MONOLITH: ~4300 lines]           │
│  ├─ imports app-data.js (state access)                         │
│  ├─ imports ShiftDomain (window.ShiftDomain)                   │
│  ├─ imports shift-repository.js (persist)                      │
│  ├─ imports shift-draft-repository.js (save draft)             │
│  ├─ imports workplace-repository.js (workplace data)           │
│  └─ Owns: Entry flow, form rendering, validation, drafts      │
│                                                                 │
│  app-data.js (AppState)                                        │
│  ├─ imports shift-repository.js (restore on load)              │
│  ├─ imports workplace-repository.js (restore on load)          │
│  ├─ imports shift-storage.js (localStorage abstraction)        │
│  └─ Owns: state object, state hydration, state mutations      │
│                                                                 │
│  shift-repository.js (Shift Persistence)                       │
│  ├─ imports shift-storage.js (localStorage)                    │
│  ├─ imports ShiftDomain (action reducer)                       │
│  └─ Owns: Persist-before-publish, action reduction             │
│                                                                 │
│  shift-draft-repository.js (Draft Persistence)                 │
│  ├─ imports shift-storage.js (localStorage)                    │
│  └─ Owns: Draft snapshots, draft restoration                   │
│                                                                 │
│  workplace-repository.js (Workplace Data)                      │
│  ├─ imports workplace-storage.js (localStorage)                │
│  └─ Owns: Workplace definitions, role management               │
│                                                                 │
│  shift-storage.js, workplace-storage.js (Storage Abstraction)  │
│  ├─ imports Nothing (pure functions)                           │
│  └─ Owns: localStorage read/write (single key per module)      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

OBSERVATION: script.js is tightly coupled (imports many modules)
             But coupling is on-demand, not circular
             Each module has clear ownership
```

---

## Testing Strategy

```
┌────────────────────────────────────────────────────┐
│          TEST COVERAGE BY LAYER                    │
├────────────────────────────────────────────────────┤
│                                                    │
│ ✅ UNIT TESTS (Node.js - 250 tests)              │
│    ├─ app-data.js state management                │
│    ├─ shift-repository.js persistence             │
│    ├─ shift-domain.js action reducers              │
│    ├─ shift-draft-repository.js drafts             │
│    ├─ workplace-repository.js data                 │
│    └─ Validation and calculations                 │
│                                                    │
│ ✅ BROWSER TESTS (Custom harness - 287 tests)   │
│    ├─ Form input capture                          │
│    ├─ Guided entry flow                           │
│    ├─ Draft restoration                           │
│    ├─ Validation messages                         │
│    ├─ Save and state update                       │
│    ├─ Dashboard re-render                         │
│    └─ Error recovery                              │
│                                                    │
│ ⏳ MANUAL TESTS (Not automated)                   │
│    ├─ PWA offline behavior                        │
│    ├─ File protocol (file://) loading             │
│    ├─ Browser-specific behavior (Safari/FF/Edge)  │
│    ├─ Storage quota scenarios                     │
│    └─ Concurrent editing (multi-tab)              │
│                                                    │
│ TOTAL: 537 automated tests (100% passing)         │
│        + Manual verification needed               │
│                                                    │
└────────────────────────────────────────────────────┘
```

---

## Comparison: New Shift vs. Edit Shift

```
┌─────────────────────────────────────────────────────────────────┐
│                      WORKFLOW COMPARISON                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ ASPECT                 │ NEW SHIFT         │ EDIT SHIFT         │
│ ───────────────────────┼───────────────────┼────────────────    │
│ state.editingShiftId   │ null              │ shift.id           │
│ entryMode              │ "guided"/         │ null (not needed)  │
│                        │ "manual"          │                    │
│ Draft auto-save        │ ✅ Every change   │ ❌ No draft saved  │
│ Draft storage location │ shift:drafts key  │ N/A                │
│ Backup on crash        │ localStorage      │ Existing shift in  │
│                        │ draft             │ shifts array       │
│ Data loss risk         │ Low (draft saved) │ Medium (no draft)  │
│ Complexity             │ Higher (drafts)   │ Lower (simple)     │
│ Validation timing      │ On save only      │ On save only       │
│ Action type            │ ADD_SHIFT         │ REPLACE_SHIFT      │
│ State mutation         │ Array append      │ Array replace      │
│                                                                 │
│ RECOVERY AFTER CRASH                                           │
│ ───────────────────────────────────────────────────────────    │
│ User browser closes    │ Restart app →     │ Restart app →     │
│ during entry           │ Draft restored    │ No recovery, need  │
│                        │ Resume possible   │ to re-edit         │
│                        │ ✅ Good UX        │ ⚠️ Acceptable      │
│                        │                   │ trade-off          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Decision: Why No Draft for Edits?

```
╔════════════════════════════════════════════════════════════════╗
║ RATIONALE FOR DESIGN CHOICE                                    ║
╠════════════════════════════════════════════════════════════════╣
║                                                                ║
║ COST: Complexity of draft management + storage overhead       ║
║ ────                                                           ║
║ · Maintain separate draft for edits (new storage key)         ║
║ · Reconcile draft vs. existing shift (conflict detection)     ║
║ · Handle partial updates (which fields changed?)              ║
║ · Clear draft after save (additional write)                   ║
║                                                                ║
║ BENEFIT: Can resume edit if browser crashes                   ║
║ ──────                                                         ║
║ · Avoid re-entering all data if accidental close              ║
║ · Better UX for multi-hour editing sessions                   ║
║                                                                ║
║ DECISION: Accept medium risk (no edit draft)                 ║
║ ────────                                                       ║
║ · Existing shift is fully persisted (safe backup)             ║
║ · Crashes during edit are rare                                ║
║ · Re-editing is not burdensome (most shifts < 5 min)         ║
║ · Complexity cost > benefit for single-user app               ║
║                                                                ║
║ TRADEOFF: Favor simplicity + existing shift safety            ║
║ ───────   over edit draft recovery                            ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
```

---

## Next Steps: Workstream B Completion

```
Phase 1: ✅ COMPLETED
  ├─ Workflow trace: New shift save
  ├─ Workflow trace: Edit existing shift
  └─ State ownership consolidation

Phase 2: ⏳ IN PROGRESS
  ├─ Workflow trace: Backup/restore
  ├─ Workflow trace: Delete shift
  └─ Coupling & boundary analysis

Phase 3: ⏳ TO DO
  ├─ Architecture diagram (visual)
  ├─ Entry enhancement planning
  └─ Recommendations for Workstream C

Estimated effort: 7-9 hours
Current progress: 40% (2/5 deliverables)
Timeline: 1-2 more sessions
```

---

## References

- [STATE-OWNERSHIP-CONSOLIDATED.md](STATE-OWNERSHIP-CONSOLIDATED.md) – Full state documentation
- [WORKFLOW-TRACE-NEW-SHIFT-SAVE.md](WORKFLOW-TRACE-NEW-SHIFT-SAVE.md) – New shift detailed trace
- [WORKFLOW-TRACE-EDIT-SHIFT.md](WORKFLOW-TRACE-EDIT-SHIFT.md) – Edit shift detailed trace
- [V1_IMPLEMENTATION_PLAN.md](../V1_IMPLEMENTATION_PLAN.md) – Overall refactor plan
