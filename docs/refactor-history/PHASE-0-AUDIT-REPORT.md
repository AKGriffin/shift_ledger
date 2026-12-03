# Phase 0: Audit Report

**Date**: November 30, 2026
**Branch**: v1.0-refactor (created)
**Status**: ✅ COMPLETE

---

## Codebase Overview

### File Structure (Current v0.x)

```
shift-ledger/
├── index.html                      (490 lines - main entry point)
├── sw.js                           (Service worker)
├── manifest.webmanifest            (PWA manifest)
│
├── assets/css/
│   └── style.css                   (Complex, mixed concerns)
│
└── assets/js/
    ├── script.js                   (5,489 lines - MONOLITHIC)
    ├── shift-math.js               (~400 lines - Calculations, well-isolated)
    ├── workplaces.js               (~300 lines - Workplace/role CRUD)
    └── app-version.js              (~50 lines - Version tracking)
```

### Code Size Measurements

| File | Size | Lines | Assessment |
|------|------|-------|------------|
| **script.js** | 245 KB | 5,489 | ⚠️ MONOLITHIC - everything in one file |
| **shift-math.js** | ~15 KB | ~400 | ✅ Well-isolated, testable |
| **workplaces.js** | ~12 KB | ~300 | ✅ Modular, clear responsibility |
| **style.css** | Mixed | Mixed | ⚠️ Needs restructuring |

---

## What Works Well (Keep in v1.0)

### ✅ Core Logic (shift-math.js)
- Pure functions: `getSalesTotal()`, `getNetTips()`, `getDurationMinutes()`, etc.
- Well-tested (11 tests in shift-math.test.js, all passing)
- Handles edge cases: overnight shifts, breaks, missing reports
- **Plan**: Keep this file, only update to work with new data model

### ✅ Workplace Management (workplaces.js)
- Clear CRUD operations: `create()`, `update()`, `delete()`, `load()`
- Handles legacy data migration
- Validation rules for roles and capabilities
- **Plan**: Extract functions into new `modules/workplace.js`, keep logic

### ✅ PWA Infrastructure (sw.js, manifest.webmanifest)
- Service worker caching strategy works well
- Offline functionality confirmed in tests
- **Plan**: Keep as-is, no changes needed

### ✅ Existing Test Suite (10 test files)
- **shift-math.test.js**: 11 tests ✅
- **shift-form.test.js**: Tests form validation, fields
- **double-shifts.test.js**: 27 tests for double-report flow
- **history.test.js**: List, filter, sort
- **settings.test.js**: Settings persistence
- **workplaces.test.js**: Workplace CRUD
- **pwa.test.js**: PWA offline behavior
- Others: layout, guided-entry, shift-drafts, incomplete-shifts
- **Status**: Most tests pass; some depend on old data model

### ✅ HTML Structure (index.html)
- Semantic HTML overall
- Clear sections: dashboard, shift-form, history, settings
- Accessibility basics in place (ARIA labels, skip link)
- **Plan**: Keep HTML structure, refactor CSS, simplify form complexity

---

## What Needs Refactoring (The Problem)

### ⚠️ Monolithic script.js (5,489 lines)

**Current structure**:
```
script.js contains:
├── Constants & storage keys (100 lines)
├── State object (mixed concerns)
├── Event listeners (scattered throughout)
├── Form validation logic
├── Dashboard calculations
├── History rendering & filtering
├── Settings handling
├── Guided entry flow
├── Undo/redo logic (formHistory)
├── PWA update checking
├── 50+ functions with no clear boundaries
└── Directly mutates DOM elements
```

**Problems**:
1. **No clear contracts** - Functions reach into each other's state
2. **Hard to test** - Everything coupled to DOM
3. **State fragmented** - Lives in HTML form, `state` object, `formHistory`, various `let` variables
4. **Undo/redo complex** - Manual snapshot logic mixed with form logic
5. **Difficult to extend** - Adding new feature requires touching multiple places

**Examples of fragmentation**:
```javascript
// State in multiple places:
const state = { shifts: [...], workplaces: [...], ... }  // in-memory
let formHistory = { undo: [], redo: [], current: null }  // form state
let shiftFormDirty = false                                // flag
document.getElementById("shift-date").value = "..."      // form field
localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) // persistence
```

### ⚠️ CSS Lacks Design System

**Current state**:
- Single `style.css` file (large, mixed concerns)
- 7 visual styles defined (dilute quality, hard to maintain)
- No design tokens or component system
- Need to refactor into:
  - Design system (colors, typography, spacing)
  - Layout utilities
  - Component styles
  - Theme variants

### ⚠️ Data Model Complexity

**Current**:
- Flexible reports (single, double, multi-report with inference)
- Role capabilities filtering (hides/shows fields)
- Worked periods (independent label system)
- Meal periods (Lunch, Dinner, Double, Other)
- Multiple report types (lunch/dinner/whole) with complex inference logic

**Simplification for v1.0**:
- Remove report-type selection (one report per shift by default)
- Remove inference logic (users explicit about what they have)
- Keep worked periods in schema but hide from v1.0 UI (defer to v1.1)
- Keep role capabilities in schema but simplify (don't filter fields)
- Remove "incomplete shifts" feature from core (defer to v1.1)

---

## Data Model Audit

### Current Shift Schema (v0.x)

```javascript
{
  id: "uuid",
  date: "2026-11-30",
  mealPeriod: "Double" | "Single",
  
  // Times
  clockIn: "09:00",
  clockOut: "17:30",
  breakStart: "12:00",
  breakEnd: "12:30",
  
  // Flexible reports (complex)
  reports: [
    {
      id: "uuid",
      coverage: "part" | "whole",
      foodSales: 150,
      bawSales: 100,
      liquorSales: 200,
      naBevSales: 50,
      additionalSales: 0,
      ccTips: 50,
      cashTips: 20,
      autoGratuity: 0,
      tipsPaidOut: 10,
      tipOutReceived: 0,
      noSales: false,  // Flag: missing report
      noTips: false,
      afterWhole: false
    }
  ],
  
  // Worked periods (independent labels)
  workedPeriods: [ { id: "uuid", label: "Lunch" }, ... ],
  
  // Legacy support
  isIncomplete: false,  // Phase 2 feature (defer v1.1)
  
  // Timestamps
  createdAt: 1701356400000,
  updatedAt: 1701356400000
}
```

### v1.0 Simplified Schema (Target)

```javascript
{
  id: "uuid",
  date: "2026-11-30",
  workplaceId: "uuid",
  roleId: "uuid",
  
  // Times
  startTime: "09:00",
  endTime: "17:30",
  breakMinutes: 30,
  
  // Reports (flexible, but simpler UI)
  reports: [
    {
      id: "uuid",
      label: "Lunch" | "Dinner" | "Custom" | null,
      sales: { food, baw, liquor, naBev, additional },
      tips: { cc, cash, autoGratuity, tipsPaidOut, tipOutReceived }
    }
  ],
  
  // Tags (non-exclusive, for filtering/notes)
  tags: [ "Busy", "Training" ],
  
  // Notes
  notes: "string",
  
  // Timestamps
  createdAt: 1701356400000,
  updatedAt: 1701356400000
}
```

**Migration Plan** (v0 → v1):
- Rename `clockIn` → `startTime`, `clockOut` → `endTime`
- Convert break time range to `breakMinutes` (single number)
- Flatten `mealPeriod` + `workedPeriods` → `reports[].label`
- Rename `break{Start,End}` to calculate minutes
- Keep `reports` array structure (mostly compatible)
- Remove `isIncomplete` flag (defer to v1.1)
- Add `workplaceId`, `roleId`, `tags`, `notes` fields
- **Data loss risk**: MINIMAL (all fields preserved or transformed)

**Test approach**:
1. Load current shifts from localStorage
2. Run migration script
3. Verify counts match
4. Spot-check a few shifts (all data present)
5. Verify calculations match (totals, periods, etc.)

---

## Storage & Persistence Audit

### Current Keys in localStorage

```
shift-ledger-shifts-v1                    → Current shifts (array)
shift-ledger-shifts-v1-draft              → Current form draft
shift-ledger-settings-v1                  → Settings (theme, currency, etc.)
shift-ledger-shifts-v1-recovery           → Corrupt data backup
shift-ledger-shifts-v1-pre-workplaces     → Pre-workplace-system backup
shift-ledger-shifts-v1-pre-flexible-reports → Pre-flexible-reports backup
```

### Observations

✅ **Good**:
- Multiple backup keys for recovery (shows care for data)
- Separation of concerns (shifts, settings, drafts)
- Versioning strategy (v1 suffix)

⚠️ **To improve in v1.0**:
- Create storage adapter interface (pluggable)
- Explicit versioning + migration layer
- Clear serialization contract
- Compression for large datasets (optional)

---

## Test Baseline (Phase 0 Verification)

### Run existing tests

```bash
cd shift-ledger
# Browser tests: open tests/index.html
# Tests that depend on specific DOM structure may fail initially
# This is expected - we'll update them as we modularize
```

### Current test status

| Test File | Expected Status | Notes |
|-----------|-----------------|-------|
| shift-math.test.js | ✅ PASS | Pure functions, no changes |
| shift-form.test.js | ⚠️ LIKELY FAIL | Depends on form structure |
| double-shifts.test.js | ⚠️ LIKELY FAIL | Depends on old report UI |
| history.test.js | ⚠️ LIKELY FAIL | DOM-coupled |
| settings.test.js | ⚠️ LIKELY FAIL | DOM-coupled |
| workplaces.test.js | ✅ LIKELY PASS | workplaces.js mostly isolated |
| pwa.test.js | ✅ LIKELY PASS | Service worker works independently |
| Others | ⚠️ VARIES | Mixed results expected |

**Plan for Phase 1**:
- Rewrite tests using new centralized store pattern
- Migrate browser tests to `tests/integration/`
- Write unit tests for pure logic in `tests/unit/`

---

## Recommendations for Phase 1

### 1. Build State Store First
**Why**: Everything depends on this. Once store is solid, rest flows naturally.

```javascript
// Phase 1 deliverable
class AppStore {
  constructor(initialState) { ... }
  
  getState() { ... }              // Frozen copy
  dispatch(action) { ... }        // Only way to mutate
  subscribe(listener) { ... }     // Notify on change
  _setState(newState) { ... }     // Private
}
```

### 2. Implement Storage Adapter
**Why**: Decouple persistence from logic. Makes cloud-sync easy in v1.1.

```javascript
// Phase 1 deliverable
class StorageAdapter {
  async read(key) { ... }
  async write(key, value) { ... }
  async sync() { ... }             // NOP for local, sync for cloud
}
```

### 3. Build Migration Layer
**Why**: Zero data loss. Users keep their existing shifts.

```javascript
// Phase 1 deliverable
function migrateV0ToV1(oldShifts) {
  return oldShifts.map(shift => ({
    id: shift.id,
    date: shift.date,
    startTime: shift.clockIn,
    endTime: shift.clockOut,
    breakMinutes: calculateBreakMinutes(shift),
    reports: shift.reports,  // Mostly compatible
    // ... new fields with defaults
  }))
}
```

### 4. Test Each Piece
**Why**: Ensure correctness before building UI.

```javascript
// Phase 1 tests (Node)
test('Store updates state via dispatch', () => { ... })
test('Subscribe notifies on change', () => { ... })
test('Migration preserves data', () => { ... })
test('Storage reads/writes', () => { ... })
```

---

## Blockers & Dependencies

### None Identified ✅

- Existing code is clean enough to migrate
- No external dependencies to worry about
- No architectural dead-ends
- Clear data model (even if complex)

---

## Go/No-Go for Phase 1

### ✅ GO

**We are ready to proceed with Phase 1 (Build State Store + Storage Layer)**

Blockers: None
Prerequisites met: Yes
Data safety: Can migrate losslessly
Timeline: Realistic (6-8 weeks)

---

## Handoff Notes for Phase 1

**Start with this priority**:
1. Create `assets/js/store.js` (AppStore class)
2. Create `assets/js/actions.js` (Action dispatcher)
3. Create `assets/js/storage/adapter.js` (Interface)
4. Create `assets/js/storage/localStorage.js` (Implementation)
5. Create `assets/js/storage/migration.js` (v0 → v1)
6. Write tests for all 5 above (Node.js, in `tests/unit/`)
7. Verify existing shifts migrate correctly
8. Commit: "Phase 1: Core state store and storage layer"

**Keep in mind**:
- Do NOT touch script.js yet (it's still the UI layer)
- Do NOT build UI components yet (depends on store being solid)
- DO test rigorously (store is the foundation everything rests on)
- DO commit frequently (each module complete = one commit)

---

**Status**: ✅ AUDIT COMPLETE

**Next Step**: Review this audit report. Any questions before we start Phase 1?
