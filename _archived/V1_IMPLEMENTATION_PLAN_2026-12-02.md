# Shift Ledger v1.0 - Implementation Plan

> Historical snapshot: this plan conflated different phase sequences and overstated completion. Its examples and statuses are not implementation instructions. See the [current plan](../V1_IMPLEMENTATION_PLAN.md).

**Status**: Phase 5 Complete, Phase 6+ Planning  
**Target**: Ship professional, maintainable product for gig workers  
**Timeline**: 6-8 weeks (no hard deadline)  
**Design Direction**: Modern Minimalist + Accessible Dark/Light Themes

---

## Implementation Strategy

### Phase Breakdown (10 Phases)

| Phase | Focus | Duration | Effort | Status |
|-------|-------|----------|--------|--------|
| **0** | ✅ DONE: Backend refactoring, 246 tests passing | - | - | ✅ Complete |
| **1** | Centralized state store + storage layer | 2-3 days | Heavy | ✅ Complete |
| **2** | Data models + calculators | 2 days | Medium | ✅ Complete |
| **3** | Shift Entry Coordinator extraction | 2-3 days | Medium | ✅ Complete |
| **4** | Dashboard Coordinator extraction | 2 days | Medium | ✅ Complete |
| **5** | Dashboard Coordinator integration + testing | 1 day | Light | ✅ Complete |
| **6** | Dashboard redesign (Modern Minimalist) | 2-3 days | Heavy | ⏳ Next |
| **7** | Paystubs (forecast + compare) | 1-2 days | Medium | Pending |
| **8** | Export/import + PWA caching | 1 day | Light | Pending |
| **9** | QA, testing, accessibility, documentation | 2-3 days | Heavy | Pending |

**Total**: 6-8 weeks focused work

---

## Phase 1: Centralized State Store + Storage Layer

### Objectives
- [ ] Create centralized AppStore (Redux-like pattern)
- [ ] Build pluggable storage adapter interface
- [ ] Implement LocalStorageAdapter
- [ ] Create migration + recovery layer
- [ ] Write comprehensive tests (Node)
- [ ] Verify backward compatibility with existing data

### Deliverables

#### 1.1 `assets/js/store/app-store.js` (Store Core)
```javascript
class AppStore {
  constructor(initialState = {}) {
    this.state = deepFreeze(initialState);
    this.subscribers = [];
    this.history = { past: [], present: this.state, future: [] };
  }

  subscribe(fn) { /* return unsubscribe */ }
  dispatch(action) { /* mutate state via action */ }
  getState() { /* return current state */ }
  undo() { /* restore previous state */ }
  redo() { /* restore next state */ }
}
```

#### 1.2 `assets/js/store/actions.js` (Action Types)
```javascript
const ActionTypes = {
  // Shift actions
  SHIFT_ADD: 'SHIFT_ADD',
  SHIFT_UPDATE: 'SHIFT_UPDATE',
  SHIFT_DELETE: 'SHIFT_DELETE',
  
  // Report actions
  REPORT_ADD: 'REPORT_ADD',
  REPORT_UPDATE: 'REPORT_UPDATE',
  
  // Workplace actions
  WORKPLACE_ADD: 'WORKPLACE_ADD',
  WORKPLACE_UPDATE: 'WORKPLACE_UPDATE',
  
  // Settings actions
  SETTINGS_UPDATE: 'SETTINGS_UPDATE',
  
  // UI actions
  UI_SET_VIEW: 'UI_SET_VIEW',
  UI_SET_ERROR: 'UI_SET_ERROR',
  UI_CLEAR_ERROR: 'UI_CLEAR_ERROR',
};

function reducer(state, action) {
  switch (action.type) {
    case ActionTypes.SHIFT_ADD:
      return { ...state, shifts: [...state.shifts, action.payload] };
    // ... etc
  }
}
```

#### 1.3 `assets/js/storage/storage-adapter.js` (Interface)
```javascript
class StorageAdapter {
  async get(key) { /* must override */ }
  async set(key, value) { /* must override */ }
  async delete(key) { /* must override */ }
  async sync() { /* sync with backend if needed */ }
}
```

#### 1.4 `assets/js/storage/local-storage-adapter.js` (Implementation)
```javascript
class LocalStorageAdapter extends StorageAdapter {
  get(key) { 
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  }

  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      if (e.name === 'QuotaExceededError') {
        // Handle storage full
      }
    }
  }
  
  // ... etc
}
```

#### 1.5 `assets/js/storage/migration.js` (Schema Versioning)
```javascript
const SCHEMA_VERSION = 2;

const migrations = {
  1: (data) => { /* upgrade from v1 to v2 */ },
  2: (data) => { /* upgrade from v2 to v3 */ },
};

function migrate(data) {
  let version = data.version || 0;
  while (version < SCHEMA_VERSION) {
    if (migrations[version + 1]) {
      data = migrations[version + 1](data);
    }
    version += 1;
  }
  return { ...data, version: SCHEMA_VERSION };
}
```

#### 1.6 `assets/js/storage/recovery.js` (Corruption Detection)
```javascript
function detectCorruption(data) {
  // Validate against schema
  // Return { isCorrupt: boolean, errors: string[] }
}

function recover(data) {
  // Attempt to fix corrupted data
  // Keep original in backup
  // Return recovered data or null if unrecoverable
}
```

### Testing Strategy
- Unit tests for reducer logic (pure functions)
- Unit tests for migrations (data transformations)
- Unit tests for corruption detection
- Integration tests for store + storage
- Backward compatibility tests with existing app data

### Verification Checklist
- [ ] Store accepts and persists initial state
- [ ] Actions dispatch and produce expected state changes
- [ ] Subscribers notified on state changes
- [ ] Undo/redo works correctly
- [ ] Storage adapter persists data correctly
- [ ] Migrations upgrade old data safely
- [ ] Corruption detected and recovered
- [ ] All 246 existing tests still pass

---

## Phase 2: Data Models + Calculators

### Objectives
- [ ] Define canonical data shapes for Shift, Report, Workplace, Label, etc.
- [ ] Implement validators for each model
- [ ] Build calculators: dashboard totals, pay periods, paystub forecasts
- [ ] Write tests for all models and calculations
- [ ] Ensure backward compatibility with existing app data

### Deliverables

#### 2.1 `assets/js/models/shift.js`
```javascript
export const ShiftModel = {
  validate(shift) { /* return errors array */ },
  create(data) { /* return validated shift with defaults */ },
  update(shift, updates) { /* return updated shift */ },
};

const ShiftSchema = {
  id: 'required|uuid',
  workplaceId: 'required|uuid',
  roleId: 'optional|uuid',
  date: 'required|date',
  startTime: 'required|time',
  endTime: 'required|time',
  breakMinutes: 'optional|number',
  notes: 'optional|string',
  reports: 'optional|array',
  archived: 'optional|boolean',
};
```

#### 2.2 `assets/js/models/report.js`
```javascript
export const ReportModel = {
  validate(report) { /* return errors */ },
  create(data) { /* return validated report */ },
  calculateTotals(reports) { /* sum all reports */ },
};
```

#### 2.3 `assets/js/models/workplace.js`
```javascript
export const WorkplaceModel = {
  validate(workplace) { /* return errors */ },
  create(data) { /* return validated workplace */ },
};
```

#### 2.4 `assets/js/calculators/dashboard.js`
```javascript
export function calculateDashboard(shifts, settings) {
  return {
    allTime: { shifts, hours, sales, tips },
    thisWeek: { ... },
    thisMonth: { ... },
  };
}
```

#### 2.5 `assets/js/calculators/paystub.js`
```javascript
export function calculatePaystubForecast(shifts, payPeriod) {
  return {
    periodStart,
    periodEnd,
    totalHours,
    totalSales,
    totalTips,
    forecast: { ... },
  };
}
```

### Testing Strategy
- Unit tests for model validation
- Unit tests for calculators (pure functions)
- Property-based tests for edge cases
- Integration tests with real shift data

### Verification Checklist
- [ ] All models validate correctly
- [ ] Calculators produce correct results
- [ ] Existing app data converts to new models
- [ ] All 246 existing tests still pass
- [ ] No regression in calculations

---

## Phase 3: Design System + CSS + Components

### Objectives
- [ ] Create design tokens (colors, spacing, typography)
- [ ] Build modular CSS (design-system, layout, components, theme)
- [ ] Create reusable UI components
- [ ] Ensure accessibility (WCAG 2.1 AA)
- [ ] Implement dark/light themes
- [ ] Test on multiple devices

### Design Direction
**Modern Minimalist + Accessible**
- Clean, airy, minimal visual elements
- Blue/gray color palette with smart accents
- Generous spacing and typography
- Consistent dark and light themes
- Mobile-first responsive design
- Keyboard navigable, screen-reader friendly

### Deliverables

#### 3.1 CSS Architecture
```
assets/css/
├── design-system.css    # Colors, typography, tokens
├── layout.css           # Grid, spacing, responsive utilities
├── components.css       # Forms, buttons, cards, dialogs
└── theme.css            # Light/dark theme variants
```

#### 3.2 Design Tokens (CSS Variables)
```css
:root {
  /* Colors */
  --color-primary: #2563eb;
  --color-primary-light: #3b82f6;
  --color-primary-dark: #1e40af;
  
  --color-surface: #ffffff;
  --color-surface-secondary: #f9fafb;
  
  --color-text: #1f2937;
  --color-text-secondary: #6b7280;
  
  --color-border: #e5e7eb;
  --color-border-focus: #3b82f6;
  
  /* Spacing */
  --space-xs: 0.25rem;
  --space-sm: 0.5rem;
  --space-md: 1rem;
  --space-lg: 1.5rem;
  --space-xl: 2rem;
  
  /* Typography */
  --font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto;
  --font-size-sm: 0.875rem;
  --font-size-base: 1rem;
  --font-size-lg: 1.125rem;
  --font-size-xl: 1.25rem;
  
  /* More tokens... */
}

/* Dark theme */
@media (prefers-color-scheme: dark) {
  :root {
    --color-surface: #1f2937;
    --color-text: #f3f4f6;
    /* ... */
  }
}
```

#### 3.3 Accessible Components
- [ ] Buttons (primary, secondary, disabled states)
- [ ] Form fields (text, number, date, time, select, radio, checkbox)
- [ ] Cards (dashboard stats, shift history)
- [ ] Dialogs (forms, confirmations)
- [ ] Navigation (tabs, breadcrumbs)
- [ ] Tables/lists
- [ ] Alerts and status messages

### Testing Strategy
- Visual regression tests for components
- Accessibility audit (keyboard, screen reader, contrast)
- Responsive design tests (mobile, tablet, desktop)
- Dark/light theme verification
- Cross-browser testing

### Verification Checklist
- [ ] All components styled consistently
- [ ] Dark and light themes work smoothly
- [ ] WCAG 2.1 AA compliance verified
- [ ] Mobile responsive design confirmed
- [ ] Keyboard navigation works
- [ ] Screen reader friendly
- [ ] No visual regressions

---

## Phase 4: Shift Entry Form

### Objectives
- [ ] Implement guided entry flow (simple, 90-second path)
- [ ] Build full edit form (advanced mode)
- [ ] Add preview page
- [ ] Implement draft persistence
- [ ] Add undo/redo
- [ ] Write comprehensive tests

### Deliverables

#### 4.1 Guided Entry Flow
```
Question 1: Date (required)
Question 2: Workplace (required - default to implicit)
Question 3: Role (optional)
Question 4: Times (start, end, break)
Question 5: Reports (Sales, Tips - optional, can toggle)
Question 6: Review & Save
```

#### 4.2 Edit Form (Full Details)
- All fields visible at once
- Advanced mode toggle
- Real-time validation
- Save/Cancel/Delete buttons

#### 4.3 Preview Page
- Read-only display of shift
- Shows calculated totals
- Edit/Back buttons

#### 4.4 Form State Management
- Draft auto-saved to store
- Undo/redo for form changes
- Validation messages

### Testing Strategy
- Workflow tests (complete a shift, 90 seconds)
- Edge case tests (incomplete data, corrections)
- Draft persistence tests
- Undo/redo tests
- Accessibility tests (labels, focus, error messages)

### Verification Checklist
- [ ] Guided entry completes in ~90 seconds
- [ ] Edit form accessible and responsive
- [ ] Preview displays correctly
- [ ] Drafts persist across sessions
- [ ] Undo/redo works
- [ ] All validations working
- [ ] Keyboard navigable
- [ ] Screen reader friendly

---

## Phase 5: Dashboard, History, Settings

### Objectives
- [ ] Build dashboard view (totals, recent, periods)
- [ ] Build history view (list, filter, sort)
- [ ] Build settings view (preferences, workplaces, export/import)
- [ ] Wire up navigation
- [ ] Write integration tests

### Deliverables

#### 5.1 Dashboard View
- All-time totals (shifts, hours, sales, tips)
- This week summary
- This month summary
- Recent shifts preview
- Customize button (future: collapsible sections)

#### 5.2 History View
- Sortable, filterable list of shifts
- Filter: date range, workplace
- Sort: date (desc/asc), sales, tips
- Quick edit/delete from card
- Full detail view on tap

#### 5.3 Settings View
- Theme (light/dark/auto)
- Currency
- Week start day
- Zero amounts visibility
- Advanced mode toggle
- Workplaces section
- Export/Import buttons

#### 5.4 Navigation
- Bottom nav (mobile) or sidebar (desktop)
- Dashboard, Shifts, Paystubs, Settings
- Responsive layout

### Testing Strategy
- Component tests for each view
- Navigation tests
- Filter/sort tests
- Integration tests (add shift → see on dashboard/history)

### Verification Checklist
- [ ] Dashboard renders correctly
- [ ] History list functional
- [ ] Settings save properly
- [ ] Navigation smooth
- [ ] All views responsive
- [ ] Data persists across navigation

---

## Phase 6: Paystubs

### Objectives
- [ ] Build paystub forecast calculator
- [ ] Build paystub comparison UI
- [ ] Wire up to dashboard/settings
- [ ] Add import paystub form
- [ ] Write tests

### Deliverables

#### 6.1 Paystub View
- List of paystubs by period
- For each: forecast vs actual, variance
- Add/import button
- Detail view

#### 6.2 Forecast Calculation
```javascript
function calculatePaystubForecast(shifts, payPeriod) {
  // Filter shifts in period
  // Sum hours, sales, tips
  // Apply pay rates if set
  // Return forecast object
}
```

#### 6.3 Comparison Display
- Side-by-side: forecast vs actual
- Highlight variances
- Help user verify accuracy

### Testing Strategy
- Calculator tests
- UI tests for paystub view
- Import/export tests

### Verification Checklist
- [ ] Forecast calculates correctly
- [ ] Comparison UI displays well
- [ ] Data persists
- [ ] Import/export works

---

## Phase 7: Export/Import + PWA Updates

### Objectives
- [ ] JSON backup/restore
- [ ] CSV export
- [ ] Update service worker precache
- [ ] Update manifest
- [ ] Test offline functionality

### Deliverables

#### 7.1 Export Functions
- JSON backup (all data)
- CSV export (shifts only)
- Proper file naming and download

#### 7.2 Import Functions
- JSON restore (validate, merge)
- CSV import (parse, validate)
- Error handling and recovery

#### 7.3 PWA Updates
- Update service worker with new modules
- Update manifest
- Test offline scenarios

### Testing Strategy
- Export/import roundtrip tests
- File format validation
- Offline mode tests
- PWA update tests

---

## Phase 8-10: QA, Testing, Documentation, Finalization

- Comprehensive testing
- Accessibility audit
- Performance profiling
- Documentation
- Design review and polish
- Launch prep

---

## Key Principles Throughout

1. **Data Safety First**: All changes are reversible; persist before publishing
2. **Backward Compatible**: Existing app data must work seamlessly
3. **Test Everything**: 80%+ code coverage, all workflows tested
4. **Accessibility**: WCAG 2.1 AA compliance from day one
5. **Progressive Enhancement**: Simple by default, advanced optional
6. **No External Dependencies**: Keep it simple, maintainable
7. **Cloud-Ready**: Storage layer designed for future v1.1 sync

---

## Verification for Each Phase

### Before Starting Phase N+1:
- [ ] All new code tested (Node + browser)
- [ ] All existing tests still pass (246 baseline)
- [ ] No regression in functionality
- [ ] Accessibility verified
- [ ] Mobile responsive tested
- [ ] Data persistence confirmed

---

## Success Criteria (End of v1.0)

✅ Shift entry: 90 seconds from start to dashboard  
✅ All features working (entry, dashboard, history, paystubs, settings)  
✅ Professional, polished UI (not minimal; accessible; dark/light themes)  
✅ 300+ total tests (Node + browser)  
✅ Zero data loss scenarios  
✅ WCAG 2.1 AA compliance  
✅ Cloud-ready architecture (storage adapter, no hardcoded deps)  
✅ Comprehensive documentation (user, developer)  
✅ Works offline as PWA  
✅ Ready to share with real users  

---

## Status & Next Steps

**Current Phase**: 0 - Backend Refactoring Complete ✅

**Next Step**: Phase 1 - Build Centralized State Store

**Start Date**: Now  
**Estimated Duration**: 2-3 days  
**Next Checkpoint**: State store + storage layer tested and working
