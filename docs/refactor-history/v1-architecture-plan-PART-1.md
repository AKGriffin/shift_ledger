# Shift Ledger v1.0 - Comprehensive Architecture & Implementation Plan

**Status**: LOCKED. Ready for implementation by autonomous AI agent or development team.

---

## Executive Summary

**v1.0 transforms Shift Ledger** from a feature-rich personal tool into a **polished, maintainable product for freelance/gig workers (100-1000 users)**. 

**Key Strategic Decisions**:
- ✅ Centralized state store (Redux-like pattern)
- ✅ Flexible report + label system (simple default, advanced optional)
- ✅ Implicit default workplace (zero-friction first shift)
- ✅ Cloud-ready architecture (pluggable storage layer, easy v1.1 sync)
- ✅ Paystubs in v1.0 (forecast + compare, core value)
- ✅ Professional, responsive design (not minimal; not AI slop)
- ✅ WCAG 2.1 AA accessibility
- ✅ Zero external dependencies, PWA, modern browsers

**Timeline**: 6-8 weeks focused work (but no hard deadline)

---

## Part 1: Retrospective & Why v2 Architecture

### Current State (v0.x)
- **Monolithic `script.js`** (~3000+ lines, hard to navigate)
- **Fragmented state** (DOM + in-memory + localStorage, out of sync)
- **Powerful but confusing** (flexible reports, role capabilities, worked periods)
- **Friction on first use** (must set up workplace before shift entry)
- **Seven visual styles** (dilute design quality)
- **Minimal design** (clean but not "professional")
- **Good bones** (PWA works, tests exist, accessibility started)

### Why v1.0 is Necessary

**Problem 1: State Fragmentation**
- State lives in HTML form, in-memory variables, localStorage
- Undo/redo is complex and fragile
- Changes to one cause unexpected bugs in another
- Testing requires DOM, making it slow and brittle

**Problem 2: Over-Engineering for MVP**
- Flexible reports handle edge cases (no lunch report, only whole-day) but confuse most users
- Role capabilities filtering is powerful but adds 3-5 questions to entry flow
- Worked periods are nice for advanced users but clutter basic UX
- Result: Average user takes 3-5 minutes to enter a shift; should be 90 seconds

**Problem 3: First-Time Friction**
- New user must create workplace before entering shift
- Leads to abandonment before first shift
- Workplace setup is power-user feature, not day-one need

**Problem 4: Design Plateau**
- Seven styles dilute quality; no single experience excels
- Minimal design is clean but not "professional"
- Need cohesive, polished aesthetic

**Problem 5: Paystubs Gap**
- Current UI has placeholder "Paystubs" tab
- Core value-add: compare shifts (calculated) vs paystubs (actual)
- Missing this feature means users can't verify accuracy
- Likely crucial for target audience (gig workers)

---

## Part 2: v1.0 Architectural Principles & Non-Negotiables

### Core Invariants

**1. Single Source of Truth**
- Application state lives in ONE place: `AppStore` (centralized state object)
- NO state in HTML form elements (forms are views, not data sources)
- NO scattered in-memory variables
- localStorage is a **persistence adapter only**, not a data source
- **Any mutation of state happens via `dispatch(action)` only**

**2. Deterministic & Reproducible**
- Given the same state + action, behavior is identical
- Undo/redo works by replaying/rewinding actions
- No side effects in core logic (no fetch, no DOM writes outside of rendering)
- Tests don't depend on DOM; core logic is pure functions

**3. Data Model Contracts (Frozen, Explicit)**
- Shift shape, Report shape, Label shape defined and versioned
- Storage layer handles migrations; core logic doesn't
- All data transformations validated against schema

**4. Zero External Dependencies**
- No npm packages (except maybe testing framework)
- Vanilla JS ES modules
- Build-free; runs directly in browser

**5. Cloud-Ready Interlock**
- Storage layer is pluggable: `LocalStorageAdapter` for v1, `CloudSyncAdapter` for v1.1
- Storage contract defined: `get(key)`, `set(key, value)`, `sync()`
- App logic **never** directly touches localStorage

**6. Accessibility First**
- WCAG 2.1 Level AA compliance built in, not bolted on
- Keyboard navigation, screen reader, focus visible, semantic HTML
- No compromises on a11y for speed

**7. Progressive Enhancement**
- Simple entry flow by default (one report, no categories)
- Advanced mode available for power users (settings toggle)
- Both modes share same underlying data model, just different UI

---

### Scope: What's IN vs OUT

#### IN v1.0 Core
✅ Shift entry (date, times, break, notes)
✅ Reports (optional; linked to shifts)
✅ Report labels (Lunch, Dinner, Custom, etc.)
✅ Sales + tips (simple totals by default; categories optional)
✅ Dashboard (all-time, week, month totals)
✅ History (list shifts, filter by date/workplace, sort)
✅ Workplaces (multi-workplace, default implicit one)
✅ Roles (optional, per-workplace)
✅ Pay periods (define per workplace)
✅ Paystubs (forecast + compare, v1.0)
✅ Settings (theme, currency, export/import)
✅ CSV export
✅ JSON backup/restore
✅ PWA offline
✅ Cloud-ready architecture (no cloud in v1.0, but infrastructure ready)

#### OUT of v1.0 (Defer to v1.1+)
❌ Worked periods (Breakfast/Brunch/etc. tagging—not exclusive labels)
❌ Advanced analytics/reporting
❌ Cloud sync (infrastructure ready, but not implemented)
❌ Multiple visual styles (pick ONE excellent design)
❌ Actual cloud backup (but architecture designed for it)
❌ Mobile native app
❌ Integrations (Stripe, accounting software)

---

## Part 3: v1.0 System Architecture & Module Map

### Layer Diagram (Dependency Direction: Downward Only)

```
┌─────────────────────────────────────────────────────────────┐
│                        UI Layer                              │
│  (Views: Dashboard, ShiftForm, History, Settings)            │
│  - React to store changes                                    │
│  - Dispatch actions on user input                            │
│  - NO logic, NO state mutations                              │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                   Application Layer                          │
│  - Shift Form Handler (validate, save, undo/redo)            │
│  - Dashboard Calculator (totals, periods, forecasts)         │
│  - Paystub Calculator (compare forecast vs actual)           │
│  - Workplace Manager (CRUD, roles, pay periods)              │
│  - Label Manager (define, validate)                          │
│  - Action Dispatcher (orchestrates state changes)            │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                   State Layer                                │
│  - AppStore (single source of truth)                         │
│  - Subscriptions (notify views of changes)                   │
│  - State getters (read-only accessors)                       │
│  - State mutations (via action dispatcher)                   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                 Persistence Layer                            │
│  - StorageAdapter (interface contract)                       │
│  - LocalStorageAdapter (v1.0)                                │
│  - Serialization/Versioning                                  │
│  - Corruption Recovery                                       │
└─────────────────────────────────────────────────────────────┘
```

### Module Map (Files & Responsibilities)

```
shift-ledger/
├── index.html                    # Entry point, root structure
├── manifest.webmanifest          # PWA manifest (unchanged)
├── sw.js                         # Service worker (unchanged)
│
├── assets/
│   ├── css/
│   │   ├── design-system.css     # [NEW] Colors, typography, tokens
│   │   ├── layout.css            # [NEW] Grid, responsive utilities
│   │   ├── components.css        # [NEW] Form, buttons, cards
│   │   └── theme.css             # Light/dark theme variants
│   │
│   └── js/
│       ├── app.js                # [NEW] App initialization, router
│       ├── store.js              # [NEW] Centralized state store
│       ├── actions.js            # [NEW] Action types & dispatch handler
│       │
│       ├── modules/
│       │   ├── shift.js          # Shift CRUD, validation
│       │   ├── report.js         # Report model, validation
│       │   ├── label.js          # Label management
│       │   ├── workplace.js      # Workplace/role management
│       │   ├── payperiod.js      # Pay period calculation
│       │   ├── paystub.js        # Paystub forecast & compare
│       │   └── settings.js       # Settings CRUD
│       │
│       ├── calculators/
│       │   ├── dashboard.js      # Dashboard totals, periods
│       │   ├── paystub.js        # Paystub forecast calculation
│       │   └── period.js         # Pay period grouping
│       │
│       ├── storage/
│       │   ├── adapter.js        # [NEW] Storage interface contract
│       │   ├── localStorage.js   # [NEW] LocalStorage implementation
│       │   ├── migration.js      # [NEW] Schema versioning, upgrade
│       │   └── recovery.js       # [NEW] Corruption detection & recovery
│       │
│       ├── ui/
│       │   ├── dashboard.js      # Dashboard view
│       │   ├── shift-form.js     # Shift entry (guided + edit)
│       │   ├── history.js        # Shift history & filtering
│       │   ├── paystubs.js       # Paystubs view
│       │   ├── settings.js       # Settings UI
│       │   └── components.js     # Reusable UI helpers
│       │
│       ├── entry/
│       │   ├── guided.js         # Guided entry flow orchestrator
│       │   └── draft.js          # Draft persistence
│       │
│       ├── validators/
│       │   ├── shift.js          # Shift validation rules
│       │   ├── report.js         # Report validation
│       │   └── date-time.js      # Date/time utilities
│       │
│       ├── utils/
│       │   ├── format.js         # Currency, date, number formatting
│       │   ├── debounce.js       # Debounce helper
│       │   ├── uuid.js           # Simple UUID generator
│       │   └── data.js           # Serialization, deep clone
│       │
│       ├── shift-math.js         # [KEEP] Core calculations (unchanged)
│       └── app-version.js        # [KEEP] Version tracking (unchanged)
│
└── tests/
    ├── index.html                # Test runner (browser)
    ├── run-tests.js              # Test orchestrator
    │
    ├── unit/                     # [NEW] Pure logic tests (Node)
    │   ├── store.test.js
    │   ├── actions.test.js
    │   ├── calculators.test.js
    │   ├── validators.test.js
    │   └── shift-math.test.js
    │
    └── integration/              # [NEW] Full workflows (browser)
        ├── shift-entry.test.js   # Add shift → dashboard update
        ├── history.test.js       # List, filter, edit, delete
        ├── paystubs.test.js      # Forecast + compare
        ├── offline.test.js       # PWA offline behavior
        └── storage.test.js       # Save, load, recovery
```

---

## Part 4: Critical Data Model Contracts (Locked)

### Shift (Root Entity)

```javascript
{
  id: "uuid",                      // Unique identifier
  workplaceId: "uuid",             // Reference to workplace
  roleId: "uuid",                  // Reference to role (optional)
  date: "2026-11-30",              // Date started (ISO 8601)
  startTime: "09:00",              // Clock in (HH:MM)
  endTime: "17:30",                // Clock out (HH:MM)
  breakMinutes: 30,                // Unpaid break
  notes: "String",                 // User notes
  
  reports: [                       // Array of reports for this shift
    { ... Report object ... }
  ],
  
  tags: ["Busy", "Training"],      // Non-exclusive tags (optional)
  
  createdAt: 1701356400000,        // Unix timestamp
  updatedAt: 1701356400000,
  archived: false                  // Soft delete
}
```

### Report (Linked to Shift)

```javascript
{
  id: "uuid",
  shiftId: "uuid",                 // Parent shift
  label: "Lunch",                  // Optional label (Lunch/Dinner/Custom)
  
  sales: {
    food: 0,
    baw: 0,                        // Beer & wine
    liquor: 0,
    naBev: 0,                      // Non-alcoholic beverage
    additional: 0
  },
  
  tips: {
    cc: 0,                         // Credit card
    cash: 0,
    autoGratuity: 0,
    tipsPaidOut: 0,
    tipOutReceived: 0
  },
  
  // For advanced mode (optional categories):
  categories: ["food", "baw"]      // Which categories were used in this report
}
```

### Label (Workplace Configuration)

```javascript
{
  id: "uuid",
  workplaceId: "uuid",             // Belongs to workplace
  name: "Lunch",                   // Display name
  color: "#FF5733",                // For UI grouping (optional)
  isDefault: true,                 // Pre-populated in label suggestions
  position: 0                      // Sort order
}
```

### Workplace

```javascript
{
  id: "uuid",
  name: "My Restaurant",
  
  roles: [
    { id: "uuid", name: "Server", capabilities: {...} }
  ],
  
  labels: [                        // Predefined label suggestions
    { id: "...", name: "Lunch", ... },
    { id: "...", name: "Dinner", ... }
  ],
  
  payPeriod: {
    frequency: "biweekly" | "weekly" | "monthly",
    startDay: 0,                   // 0=Sunday, 1=Monday, etc.
    startDate: "2026-01-01"        // Reference date for alignment
  },
  
  isArchived: false
}
```

### AppStore (Single Source of Truth)

```javascript
{
  shifts: [
    { ... Shift ... }
  ],
  
  workplaces: [
    { ... Workplace ... }
  ],
  
  settings: {
    currency: "USD",
    theme: "light" | "dark",
    weekStartDay: 0,
    showZeroAmounts: true,
    advancedMode: false           // Toggle for advanced reporting
  },
  
  paystubs: [
    {
      id: "uuid",
      workplaceId: "uuid",
      periodStart: "2026-11-01",
      periodEnd: "2026-11-30",
      actual: { ... actual amounts ... },
      forecast: { ... calculated from shifts ... },
      verified: false,
      uploadedAt: 1701356400000
    }
  ],
  
  ui: {
    currentView: "dashboard",
    editingShiftId: null,
    formDraft: null,
    isLoading: false,
    error: null
  },
  
  history: {
    past: [ /* action snapshots */ ],
    present: { /* current state */ },
    future: [ /* redo stack */ ]
  }
}
```

---

**[CONTINUES IN PART 2]**
