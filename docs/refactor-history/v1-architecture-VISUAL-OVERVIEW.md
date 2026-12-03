# Shift Ledger v1.0 - Visual Architecture Overview

## System Layers (Dependency Flow)

```
┌────────────────────────────────────────────────────┐
│                   USER INTERFACE LAYER              │
│                                                    │
│  Dashboard View  │  Shift Form   │  History View  │
│  Settings View   │  Paystubs View                 │
│                                                    │
│  ↓ Subscribes to store changes                    │
│  ↓ Dispatches actions on user input               │
└────────────────────────────────────────────────────┘
                           ↓
                    (dispatch action)
                           ↓
┌────────────────────────────────────────────────────┐
│              APPLICATION LAYER                     │
│                                                    │
│  Shift Handler   │  Dashboard Calculator          │
│  Form Handler    │  Paystub Calculator            │
│  Workplace Mgr   │  Label Manager                 │
│  Entry Flow      │  Draft Persistence             │
│                                                    │
│  ↓ Validates & transforms data                    │
│  ↓ Calls store.dispatch()                         │
└────────────────────────────────────────────────────┘
                           ↓
                   (action dispatch)
                           ↓
┌────────────────────────────────────────────────────┐
│                   STATE LAYER                      │
│                                                    │
│  AppStore {                                        │
│    shifts: [ ... ]                                │
│    workplaces: [ ... ]                            │
│    settings: { ... }                              │
│    paystubs: [ ... ]                              │
│    history: { past, present, future }  ← undo/redo
│    ui: { currentView, editingShiftId }            │
│  }                                                │
│                                                    │
│  ↓ Public: getState(), dispatch(), subscribe()    │
│  ↓ Private: setState() - only via actions         │
└────────────────────────────────────────────────────┘
                           ↓
                (persist & subscribe)
                           ↓
┌────────────────────────────────────────────────────┐
│              PERSISTENCE LAYER                     │
│                                                    │
│  StorageAdapter (interface)                       │
│    ├─ LocalStorageAdapter (v1.0)                 │
│    └─ CloudSyncAdapter (v1.1+)                   │
│                                                    │
│  ↓ Handles serialization, versioning, migration   │
│  ↓ Detects & recovers from corruption             │
└────────────────────────────────────────────────────┘
                           ↓
         (browser storage / cloud backend)
```

---

## Data Model Relationships

```
AppStore
├── shifts[ ]
│   ├── id (uuid)
│   ├── date
│   ├── startTime / endTime / breakMinutes
│   ├── workplaceId ──→ workplaces[i]
│   ├── roleId ──→ workplaces[i].roles[j]
│   ├── reports[ ]  ← zero to many
│   │   ├── label (string: "Lunch", "Dinner", custom)
│   │   ├── sales { food, baw, liquor, naBev, additional }
│   │   └── tips { cc, cash, autoGratuity, tipsPaidOut, tipOutReceived }
│   ├── tags[ ] (non-exclusive: "Busy", "Training")
│   └── notes
│
├── workplaces[ ]
│   ├── id (uuid)
│   ├── name
│   ├── roles[ ]
│   │   ├── id (uuid)
│   │   ├── name
│   │   └── capabilities { ... }
│   ├── labels[ ]  ← predefined label suggestions
│   │   ├── id (uuid)
│   │   ├── name ("Lunch", "Dinner", "Custom")
│   │   └── color (optional)
│   └── payPeriod { frequency, startDay, startDate }
│
├── settings
│   ├── theme ("light" | "dark")
│   ├── currency ("USD", "EUR", ...)
│   ├── advancedMode (false | true)  ← toggles report complexity
│   └── ...
│
├── paystubs[ ]
│   ├── workplaceId
│   ├── periodStart / periodEnd
│   ├── forecast { hours, sales, tips }  ← calculated from shifts
│   ├── actual { hours, sales, tips }     ← user entered
│   └── verified (false | true)
│
└── history
    ├── past[ ]     ← undo stack
    ├── present { current state }
    └── future[ ]   ← redo stack
```

---

## Action Flow (Example: User Adds a Shift)

```
User fills form → Click "Save" button
        ↓
UI dispatches action:
  {
    type: 'ADD_SHIFT',
    payload: {
      date: '2026-11-30',
      startTime: '09:00',
      endTime: '17:30',
      breakMinutes: 30,
      workplaceId: 'uuid-123',
      reports: [ { label: 'Lunch', sales: { food: 150 }, tips: { cc: 20 } } ]
    }
  }
        ↓
store.dispatch(action)
        ↓
Action handler (in actions.js):
  - Validates shift (all required fields present, format correct)
  - Calls shift.addShift(payload)
  - If validation fails: returns errors (UI shows them)
  - If validation passes: appends to store.shifts array
        ↓
State updated:
  store.state.shifts = [ ..., newShift ]
        ↓
store.subscribe() callbacks fire
        ↓
Views re-render:
  - Dashboard recalculates totals (now includes new shift)
  - History view adds new shift to list
        ↓
Persistence layer syncs:
  - storage.write('shift-ledger-data', serialized state)
  - localStorage now has updated shifts
        ↓
✅ Shift visible in dashboard and history
✅ Data persists across browser restart
✅ Can undo with store.dispatch({ type: 'UNDO' })
```

---

## State Mutations (Actions Only)

```
❌ NEVER:
  store.state.shifts.push(newShift)           // Don't mutate directly
  shift.archived = true                        // Don't mutate object
  document.getElementById('form').value = ""   // Don't update DOM

✅ ALWAYS:
  store.dispatch({ type: 'ADD_SHIFT', payload: newShift })
  store.dispatch({ type: 'UPDATE_SHIFT', payload: { id, changes } })
  store.dispatch({ type: 'DELETE_SHIFT', payload: { id } })
  
Result: Every state change is tracked, testable, undoable
```

---

## Module Responsibilities

```
shift.js (Shift CRUD)
├─ addShift(data) → validates + adds to store
├─ updateShift(id, changes) → updates and persists
├─ deleteShift(id) → soft delete
└─ getShift(id) → read-only accessor

report.js (Report Model)
├─ createReport(data) → validates + creates
├─ updateReport(id, changes)
└─ calculateTotal(report) → sum all categories

label.js (Label Management)
├─ createLabel(workplaceId, name) → validates + adds
├─ deleteLabel(labelId)
└─ getLabelsForWorkplace(workplaceId)

workplace.js (Workplace CRUD)
├─ createImplicitDefault() → creates on first load
├─ addWorkplace(name) → creates new
├─ updateWorkplace(id, changes)
└─ getWorkplaces() → returns all

payperiod.js (Pay Period Logic)
├─ calculatePeriodBoundaries(frequency, startDate) → { start, end }
├─ groupShiftsByPeriod(shifts, workplace) → { periods }
└─ getPeriodForDate(date, workplace) → period

paystub.js (Paystub Calculation)
├─ calculateForecast(shifts, payPeriod) → { hours, sales, tips }
├─ compareForecastToActual(forecast, actual) → { match, discrepancies }
└─ savePastub(workplaceId, period, actual) → saves to store

dashboard.js (Dashboard Calculations)
├─ getTotalHours(shifts, start?, end?) → number
├─ getTotalSales(shifts, start?, end?) → number
├─ getTotalTips(shifts, start?, end?) → number
├─ getPeriodSummary(shifts, period) → { totals, breakdown }
└─ renderDashboard(state) → updates DOM

storage/adapter.js (Persistence Contract)
├─ read(key) → Promise<data>
├─ write(key, data) → Promise<void>
├─ delete(key) → Promise<void>
└─ sync() → Promise<void>

storage/localStorage.js (v1.0 Implementation)
├─ Wraps browser localStorage
├─ Serializes/deserializes JSON
├─ Compression (optional)
└─ Handles quota errors

storage/migration.js (Schema Versioning)
├─ detectVersion(data) → version number
├─ migrate(data, fromVersion, toVersion) → migrated data
└─ v0_to_v1(oldData) → newData (preserve all fields)

storage/recovery.js (Corruption Handling)
├─ isCorrupt(data) → boolean
├─ attemptRecovery(corruptData, backupKey) → recoveredData
└─ showRecoveryUI(error) → alerts user

validators/shift.js
├─ validateShift(shift) → errors[] or []
├─ validateDateTime(time) → boolean
└─ validateTimeRange(start, end) → boolean

ui/dashboard.js (Dashboard View)
├─ render(state) → updates #dashboard element
├─ subscribeToStore() → re-render on state change
└─ handleDateRangeChange(start, end) → new query

ui/shift-form.js (Form View)
├─ render(draft) → renders form with draft data
├─ bindInputs() → wire up onChange handlers
└─ onSubmit() → dispatch ADD_SHIFT or UPDATE_SHIFT

entry/guided.js (Guided Entry Flow)
├─ nextStep() → shows next question
├─ previousStep() → goes back
├─ answerQuestion(field, value) → updates draft
└─ finish() → shows preview

entry/draft.js (Draft Persistence)
├─ saveDraft(formData) → store + localStorage
├─ loadDraft() → returns saved draft or null
└─ clearDraft() → removes draft
```

---

## File Structure (v1.0)

```
shift-ledger/
├── index.html                     [Main entry point]
├── manifest.webmanifest          [PWA manifest]
├── sw.js                         [Service worker]
│
├── assets/css/
│   ├── design-system.css         [Colors, typography, tokens]
│   ├── layout.css                [Grid, responsive utilities]
│   ├── components.css            [Buttons, forms, cards]
│   └── theme.css                 [Light/dark variants]
│
├── assets/js/
│   ├── app.js                    [Initialize app]
│   ├── store.js                  [AppStore class]
│   ├── actions.js                [Action types & dispatcher]
│   │
│   ├── modules/
│   │   ├── shift.js
│   │   ├── report.js
│   │   ├── label.js
│   │   ├── workplace.js
│   │   ├── payperiod.js
│   │   ├── paystub.js
│   │   └── settings.js
│   │
│   ├── calculators/
│   │   ├── dashboard.js
│   │   ├── paystub.js
│   │   └── period.js
│   │
│   ├── storage/
│   │   ├── adapter.js
│   │   ├── localStorage.js
│   │   ├── migration.js
│   │   └── recovery.js
│   │
│   ├── ui/
│   │   ├── dashboard.js
│   │   ├── shift-form.js
│   │   ├── history.js
│   │   ├── paystubs.js
│   │   ├── settings.js
│   │   └── components.js
│   │
│   ├── entry/
│   │   ├── guided.js
│   │   └── draft.js
│   │
│   ├── validators/
│   │   ├── shift.js
│   │   ├── report.js
│   │   └── date-time.js
│   │
│   ├── utils/
│   │   ├── format.js
│   │   ├── debounce.js
│   │   ├── uuid.js
│   │   └── data.js
│   │
│   ├── shift-math.js             [Keep - core calculations]
│   └── app-version.js            [Keep - version tracking]
│
└── tests/
    ├── index.html                [Browser test runner]
    ├── run-tests.js              [Test orchestrator]
    │
    ├── unit/
    │   ├── store.test.js
    │   ├── actions.test.js
    │   ├── calculators.test.js
    │   ├── validators.test.js
    │   └── shift-math.test.js
    │
    └── integration/
        ├── shift-entry.test.js
        ├── history.test.js
        ├── paystubs.test.js
        ├── offline.test.js
        └── storage.test.js
```

---

## v1.0 Feature Timeline

```
Week 1: Foundation
  ├─ Phase 0: Audit
  └─ Phase 1: State store + storage

Week 2: Models & UI
  ├─ Phase 2: Models + calculators
  └─ Phase 3: Design + components

Week 3: Features (Parallelize)
  ├─ Phase 4: Shift entry form
  ├─ Phase 5: Dashboard + history + settings
  └─ Phase 6: Paystubs

Week 4: Polish
  ├─ Phase 7: Export/import + PWA
  ├─ Phase 8: QA + docs + accessibility
  └─ Phase 9: Design review

Week 5+: Launch
  └─ Phase 10: Deploy

               ✅ v1.0 SHIPPED
               └─ 100-1000 users

Weeks 6+: Future (v1.1+)
  ├─ Cloud sync (optional login)
  ├─ More themes
  ├─ Analytics & insights
  └─ Mobile native app
```

---

## Success Looks Like

```
Day 1 (User Installs App)
  ├─ Opens browser/PWA
  ├─ Sees dashboard (no data yet)
  └─ Clicks "New Shift" button

Day 1 (User Adds First Shift)
  ├─ Answers 4-5 guided questions (90 seconds)
  ├─ Sees shift in dashboard
  ├─ Dashboard shows totals
  └─ Data persists (closes/reopens browser)

Day 7 (User Has Weekly Data)
  ├─ 7 shifts entered
  ├─ Dashboard shows week total
  ├─ History shows all 7 shifts
  ├─ Can filter by date
  └─ Can export CSV

Week 2 (User Enters Paystub)
  ├─ Has workplace + pay period configured
  ├─ Paystubs view shows forecast (from shifts)
  ├─ User enters actual paystub
  ├─ App compares: "Matches! ✅"
  └─ User confidence increases

Week 4 (User Trusts App)
  ├─ Has 2+ months of data
  ├─ Regularly checks totals
  ├─ Uses for record-keeping
  ├─ Shares link with friend
  └─ ⭐ App is "must-have tool"

Future (v1.1+)
  ├─ User optionally enables cloud backup
  ├─ Data syncs across devices
  ├─ Considers paying for premium features
  └─ ✅ Sustainable, shareable product
```

---

**This is the blueprint. Build with confidence.** 🚀
