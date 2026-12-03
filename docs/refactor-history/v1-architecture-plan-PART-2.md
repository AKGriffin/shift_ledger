# Shift Ledger v1.0 - Implementation Roadmap (PART 2)

## Part 5: Phased Implementation Roadmap (Agent-Ready)

### Phase 0: Audit & Setup (1 day)

**Goal**: Understand current codebase, establish testing baseline

**Prerequisites**: 
- Clone/open existing Shift Ledger repo
- Review current `script.js`, test suite, data model

**Inputs to Audit**:
- [ ] Current `script.js` structure (functions, state variables, event handlers)
- [ ] Existing test files (what works, what's missing)
- [ ] Current data model (how shifts/workplaces stored in localStorage)
- [ ] Current CSS (can we refactor into design system + components?)

**Deliverables**:
- Audit report: "What exists, what works, what breaks"
- Test baseline: Current test suite passes
- Data migration plan: How to convert v0.x data → v1.0 schema

**Verification**:
```
[ ] All existing tests pass
[ ] Audit document written
[ ] Zero data loss in migration (current user's shifts preserved)
```

---

### Phase 1: Core Architecture (2-3 days)

**Goal**: Build centralized state store and storage layer. Everything else builds on this.

**Boundary**: This phase creates the foundation. No UI changes yet.

#### 1.1: State Store & Actions

**Deliverables**:
- [ ] `store.js` - AppStore class with:
  - `getState()` - returns frozen current state
  - `subscribe(listener)` - observer pattern for view updates
  - Private `setState(newState)` - only via dispatcher
  
- [ ] `actions.js` - Action types and dispatcher:
  - Action creators: `createShift()`, `updateShift()`, `deleteShift()`, etc.
  - Dispatcher: `dispatch(action)` - orchestrates state changes
  - Action log (for undo/redo)
  
- [ ] `modules/shift.js` - Shift operations:
  - `addShift(shiftData)` → validates, creates, adds to store
  - `updateShift(id, changes)` → validation, update, store
  - `deleteShift(id)` → soft delete
  - Validation rules (date required, times valid, etc.)

**Edge Cases**:
- Duplicate IDs prevent collision (use UUID4)
- Timezone handling (store times as HH:MM, calculate duration locally)
- Overnight shifts (clock out < clock in means next day)
- Validation fails → action rejected, state unchanged

**Tests** (Node):
```javascript
// store.test.js
test('getState returns frozen copy', () => {...})
test('subscribe notifies on change', () => {...})
test('setState updates and freezes', () => {...})

// actions.test.js
test('addShift validates required fields', () => {...})
test('addShift rejects invalid time format', () => {...})
test('deleteShift removes from store', () => {...})
test('undo/redo work correctly', () => {...})
```

---

#### 1.2: Storage Adapter Layer

**Deliverables**:
- [ ] `storage/adapter.js` - Interface contract:
  ```javascript
  class StorageAdapter {
    async read(key)      // Returns stored value or null
    async write(key, value)  // Saves value
    async delete(key)    // Removes key
    async sync()         // Flush changes (NOP for local, sync for cloud)
    async list(pattern)  // List keys matching pattern
  }
  ```

- [ ] `storage/localStorage.js` - LocalStorage implementation:
  - Wraps browser localStorage
  - Handles serialization/deserialization
  - Compression (optional, for large datasets)
  
- [ ] `storage/migration.js` - Schema versioning:
  - Detects current version
  - Runs versioned migrations (v0 → v1 → v2...)
  - Preserves data integrity
  - Logs migration (for debugging)
  
- [ ] `storage/recovery.js` - Corruption handling:
  - Detects corrupt localStorage
  - Attempts recovery from backup key
  - Clears corrupted data if unrecoverable
  - Shows user warning/recovery UI

**Edge Cases**:
- localStorage quota exceeded → warn user, suggest export
- Corrupted JSON → detection + recovery
- Multiple browser windows → last-write-wins (simple) or sync (later)
- IndexedDB as fallback (optional v1.1)

**Tests** (Node):
```javascript
// adapter.test.js
test('LocalStorageAdapter.write/read cycle', () => {...})
test('write handles serialization', () => {...})
test('quota exceeded throws', () => {...})

// migration.test.js
test('v0 schema converts to v1', () => {...})
test('migration preserves data', () => {...})

// recovery.test.js
test('corrupt data detected', () => {...})
test('backup restore works', () => {...})
```

**Verification Gate**:
```
[ ] Store + actions fully tested (Node tests pass)
[ ] Storage adapter interface defined
[ ] LocalStorage implementation complete
[ ] Migration tested with real v0 data
[ ] Recovery tested with corrupt data
[ ] UI can't start without this phase complete
```

---

### Phase 2: Data Models & Calculators (2 days)

**Goal**: Implement shift, report, label, workplace, payperiod models. Build calculation engines.

**Boundary**: Still no UI. Pure logic.

#### 2.1: Models

**Deliverables**:
- [ ] `modules/report.js` - Report model:
  - Validation (sales/tips numbers only)
  - Report totals (sum across categories)
  - Label assignment
  
- [ ] `modules/label.js` - Label management:
  - Create/update/delete labels per workplace
  - Validation (no duplicates per workplace)
  
- [ ] `modules/workplace.js` - Workplace CRUD:
  - Create implicit default on first load
  - Add/edit/delete workplaces
  - Manage roles per workplace
  - Manage labels per workplace
  
- [ ] `modules/payperiod.js` - Pay period logic:
  - Calculate period boundaries (weekly/biweekly/monthly)
  - Group shifts into periods
  - Handle alignment (e.g., bi-weekly starting on Tuesday)

#### 2.2: Calculators

**Deliverables**:
- [ ] `calculators/dashboard.js`:
  - `getTotalHours(shifts, startDate?, endDate?)` → number
  - `getTotalSales(shifts, ...)` → number
  - `getTotalTips(shifts, ...)` → number
  - `getPeriodSummary(shifts, period)` → { hours, sales, tips, shifts }
  - Excludes archived shifts, handles edge dates
  
- [ ] `calculators/paystub.js`:
  - `calculateForecast(shifts, payPeriod)` → { hours, sales, tips, breakdown }
  - `compareForecastToActual(forecast, actual)` → { match, discrepancies }
  - `calculateTaxableIncome(actual, deductions?)` → number (optional)

**Edge Cases**:
- Overnight shifts counted in correct period
- Breaks accounted for in hours
- Zero-value reports included/excluded correctly
- Empty period (no shifts) → forecast is zero
- Partial paystub (user only provided sales, not tips) → show comparison

**Tests** (Node):
```javascript
test('getTotalHours calculates correctly', () => {...})
test('overnight shift attributed to start date', () => {...})
test('break minutes subtracted from hours', () => {...})
test('forecast matches manual calculation', () => {...})
test('comparison shows discrepancies', () => {...})
```

**Verification Gate**:
```
[ ] All models CRUD tested
[ ] Calculators match manual calculations (spot checks)
[ ] Edge cases handled
[ ] Zero data loss in model conversions
```

---

### Phase 3: UI Foundation & Components (2-3 days)

**Goal**: Build responsive, accessible design system + base UI components.

#### 3.1: Design System & CSS

**Deliverables**:
- [ ] `assets/css/design-system.css`:
  - Color palette (primary, accent, neutral grays, semantic red/green)
  - Typography (font sizes, weights, line heights)
  - Spacing scale (4px grid)
  - Shadows, borders, radius tokens
  - Light + dark theme variants
  
- [ ] `assets/css/layout.css`:
  - Responsive grid (mobile/tablet/desktop)
  - Flexbox utilities
  - Responsive utility classes
  
- [ ] `assets/css/components.css`:
  - Button styles (primary, secondary, danger)
  - Form inputs (text, number, date, select, checkbox)
  - Cards, sections, headers
  - Focus states, hover states, disabled states
  
- [ ] `assets/css/theme.css`:
  - Light theme (white BG, dark text)
  - Dark theme (dark BG, light text)
  - CSS variables override via `[data-theme="dark"]`

**Design Direction**:
- **Professional, clean aesthetic**: Generous spacing, clear typography, subtle grays
- **Not minimal slop**: One carefully chosen accent color (suggest: teal/blue)
- **Accessible**: WCAG AA contrast ratios, focus visible everywhere
- **Responsive**: Mobile-first, scales beautifully to desktop
- **No animations** by default (respect prefers-reduced-motion)

**Tests** (Browser):
```
[ ] Light theme readable (contrast check)
[ ] Dark theme readable
[ ] Focus visible on all interactive elements
[ ] Responsive on 320px, 768px, 1024px+ widths
[ ] Keyboard-only navigation works
[ ] Screen reader announces all content
```

#### 3.2: Base Components

**Deliverables**:
- [ ] `ui/components.js` - Reusable helpers:
  - `renderButton(label, onClick, options)` → HTML element
  - `renderInput(type, label, value, onChange)` → HTML element
  - `renderCard(title, content)` → HTML element
  - `renderAlert(message, type)` → HTML element
  - Helper: `bindEvent(element, event, handler)` - delegation

- [ ] `ui/index.html` - Main structure (refactored):
  - Semantic HTML (main, section, article, nav)
  - Skip-to-content link
  - Bottom nav for mobile views
  - Main content area for views

---

### Phase 4: Shift Entry Form (2-3 days)

**Goal**: Build shift entry (guided + edit modes), draft persistence, undo/redo.

#### 4.1: Simple Mode (Default)

**Deliverables**:
- [ ] Shift entry form (single HTML form):
  - Date (required)
  - Start time (required)
  - End time (required)
  - Break (optional)
  - Notes (optional)
  - Report section (optional):
    - Add report button
    - For each report: label dropdown + sales total + tips total
  
- [ ] `entry/guided.js` - Guided entry flow:
  - Question 1: "What's the date?"
  - Question 2: "Start and end time?"
  - Question 3: "Any break?"
  - Question 4: "Add report or skip?"
  - Question 5: "Done. Preview?"
  - → Preview (read-only) → Save or Edit
  
- [ ] `entry/draft.js` - Draft persistence:
  - Auto-save every 5 seconds
  - Persist to store + localStorage
  - Resume on page load

**Edge Cases**:
- End time < start time → assume next day
- 00:00 times (midnight shifts)
- Zero break
- Multiple reports per shift

**Tests** (Browser):
```
Guided flow:
[ ] Can complete all questions
[ ] Can skip questions
[ ] Can go back (previous)
[ ] Draft auto-saves and resumes
[ ] Validation fails gracefully
[ ] Preview shows all data
[ ] Save updates store
[ ] Undo reverts

Edit mode:
[ ] Edit existing shift
[ ] All fields editable
[ ] Save updates store
[ ] Undo/redo works
```

**Verification Gate**:
```
[ ] Guided entry: 90 seconds to first shift
[ ] Can save and load
[ ] Draft persistence works
[ ] Undo/redo works
[ ] All validations pass
```

---

### Phase 5: Dashboard, History, Settings (2 days)

**Goal**: Core views. Connect store to UI.

#### 5.1: Dashboard

**Deliverables**:
- [ ] Dashboard view:
  - All-time: Hours, Sales, Tips (3 cards)
  - This week: Same 3 cards
  - This month: Same 3 cards
  - Recent shifts: Last 5 shifts (date, hours, sales, tips)
  
- [ ] Update when store changes (via subscription)

#### 5.2: History

**Deliverables**:
- [ ] Shift list view:
  - Cards showing: date, hours, sales, tips, notes (truncated)
  - Edit button (opens form)
  - Delete button (soft delete, with undo)
  
- [ ] Filter dialog:
  - Date range (from/to)
  - Workplace filter
  - Sort by (date, sales, tips)
  - Apply/Reset buttons
  
- [ ] Persistence: Filters saved to settings

#### 5.3: Settings

**Deliverables**:
- [ ] Theme selector (light/dark)
- [ ] Currency selector (USD, EUR, GBP, etc.)
- [ ] Workplace management:
  - List workplaces
  - Add/edit/archive
  - Define labels per workplace
  - Define pay period settings
- [ ] Advanced mode toggle
- [ ] Export/import (see Phase 6)

**Tests** (Browser):
```
[ ] Dashboard calculates correctly
[ ] History loads shifts
[ ] Filters work
[ ] Settings persist
[ ] Theme changes apply
```

---

### Phase 6: Paystubs (1-2 days)

**Goal**: Forecast vs actual comparison.

**Deliverables**:
- [ ] Paystubs view:
  - Pay period selector (dropdown)
  - Show period: Jan 1 - Jan 31
  - Forecast section: Hours, Sales, Tips (calculated from shifts)
  - Actual section: Editable fields for actual paystub
  - Comparison: Green if match, Red if discrepancy
  
- [ ] Upload/save paystub:
  - User enters actual amounts
  - Save to store
  - Mark as verified
  
- [ ] Download paystub:
  - Export forecast + actual as CSV or PDF

**Prerequisites**: Workplace has pay period configured

**Tests** (Browser):
```
[ ] Forecast calculates correctly
[ ] Can enter actual amounts
[ ] Comparison shows match/mismatch
[ ] Can save and retrieve paystub
```

---

### Phase 7: Export/Import & PWA (1 day)

**Goal**: Data portability and offline capability.

#### 7.1: Export

**Deliverables**:
- [ ] Export as JSON (full backup):
  - Includes: shifts, workplaces, settings, paystubs
  - Versioned (tracks schema version)
  - Timestamped
  
- [ ] Export as CSV (data portability):
  - Shifts with all details (date, times, sales, tips, notes)
  - One row per shift (or one row per report if multiple)
  
- [ ] Optional: Password-protected export (encryption)

#### 7.2: Import

**Deliverables**:
- [ ] Import JSON backup:
  - Validates version
  - Runs migration if needed
  - Merge or replace (user chooses)
  - Conflict resolution (older vs newer)

- [ ] Clear warnings:
  - "This will REPLACE your data. Backup first."
  - Confirm action

#### 7.3: PWA

**Deliverables**:
- [ ] Service worker caching:
  - Cache app shell on first load
  - Serve from cache offline
  - Update check on return to online
  - User prompted to reload when update available
  
- [ ] manifest.webmanifest (already exists, verify)
  - App name, icons, start URL, theme color

**Tests**:
```
[ ] Can export/import JSON
[ ] CSV export is correct
[ ] Can install as PWA
[ ] Works offline
[ ] Syncs on reconnect
[ ] Updates available notification works
```

---

### Phase 8: QA, Docs, Polish (2-3 days)

**Goal**: Production-ready quality.

#### 8.1: Testing & QA

**Deliverables**:
- [ ] Run full test suite:
  - All unit tests (Node) pass
  - All integration tests (browser) pass
  - Aim for >80% coverage
  
- [ ] Manual testing checklist:
  - iOS Safari (iPhone/iPad)
  - Android Chrome
  - Desktop (Windows Edge, Mac Safari)
  - Keyboard-only navigation
  - Screen reader (iOS VoiceOver, Windows NVDA)
  - PWA install and offline
  - Export/import data
  - Undo/redo
  
- [ ] Accessibility audit:
  - axe DevTools (WCAG AA)
  - Color contrast
  - Focus indicators

#### 8.2: Documentation

**Deliverables**:
- [ ] User guide (5 min quick start):
  - Open app
  - Add first shift
  - View dashboard
  - Export backup
  
- [ ] Developer guide:
  - Architecture overview
  - Module responsibilities
  - How to add a feature
  - Testing procedures
  
- [ ] API documentation:
  - Store interface
  - Action types
  - Storage adapter contract
  
- [ ] FAQ:
  - "Where is my data stored?"
  - "Can I use on multiple devices?"
  - "How do I back up?"
  - "What if I clear cache?"

#### 8.3: Edge Cases & Error Handling

**Deliverables**:
- [ ] Corrupt data recovery (see Phase 1 storage)
- [ ] Quota exceeded warning + guidance
- [ ] Network errors (PWA offline mode)
- [ ] Form validation error messages (clear, actionable)
- [ ] Undo/redo when unavailable (disabled state)

**Tests**:
```
[ ] Corrupt localStorage detected and recovered
[ ] Quota exceeded handled gracefully
[ ] Offline mode works
[ ] All errors show user-friendly messages
```

---

### Phase 9: Design System & Theming Review (1 day)

**Goal**: Finalize visual look (you pick direction).

**Proposal Options**:
1. **Modern Clean** (Recommended):
   - Generous padding/margins
   - Clean sans-serif (system fonts)
   - One accent color (teal/blue)
   - Light gray backgrounds
   - Strong shadows on cards (depth)
   
2. **Minimalist Elevated**:
   - Tight spacing
   - Monochrome with one accent
   - Minimal visual weight
   
3. **Data-Focused**:
   - Large, readable numbers
   - Charts/visualizations
   - Enterprise feel

**Deliverable**:
- [ ] Finalize design tokens
- [ ] Apply to all UI
- [ ] Verify accessibility
- [ ] Get your approval

---

### Phase 10: Deploy & Launch (1 day)

**Goal**: Publish to web.

**Deliverables**:
- [ ] Update version to 1.0.0
- [ ] Final bug fixes
- [ ] Deploy to Netlify (or your chosen host)
- [ ] Update README with link
- [ ] Create CHANGELOG
- [ ] Announce (optional: Product Hunt, Indie Hackers)

---

## Implementation Sequence & Parallelization

**Critical Path** (Must do in order):
1. Phase 0: Audit
2. Phase 1: Store + Storage
3. Phase 2: Models + Calculators
4. Phase 3: CSS + Components

**Can parallelize after Phase 2**:
- Phase 4: Shift entry
- Phase 5: Dashboard/History/Settings
- Phase 6: Paystubs (depends on Phase 2)

**Late stages**:
- Phase 7: Export/Import
- Phase 8: QA/Docs
- Phase 9: Design review
- Phase 10: Deploy

**Suggested sequence for single developer**:
- Weeks 1-2: Phases 0-3
- Weeks 2-3: Phases 4-6
- Weeks 4: Phases 7-8
- Weeks 5-6: Phase 9-10 + buffer for fixes

---

**[CONTINUES IN PART 3]**
