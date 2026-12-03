# Shift Ledger v1.0 MVP - Architecture & Roadmap

## Strategic Context

**Purpose**: Transform Shift Ledger from a personal tool into a **shareable product**

**Key Decisions Made**:
- ✓ Workplaces & Roles: Hybrid mode (single default, power-users can add more)
- ✓ Data Migration: Fresh start (v1 is clean slate, no legacy data baggage)
- ✓ Incomplete Shifts: Defer to Phase 4 (remove from v1 MVP)
- ✓ Scope: Focus on core (entry, dashboard, history) + simplify everything else

---

## Phase 1: Architecture Modernization (1-2 weeks)

**Goal**: Transform monolithic code into clean, modular architecture

### 1.1: Modularize JavaScript

**Current State**: Single `script.js` (~3000+ lines) is hard to navigate

**Target State**: Clear modules with single responsibilities

Create new module files in `assets/js/`:

```
state.js          # Centralized state management (shifts, settings, workplaces)
ui.js             # DOM queries and rendering utilities
forms.js          # Shift form logic (fields, validation, submission)
dashboard.js      # Dashboard calculations and display
storage.js        # localStorage wrapper with versioning
entry.js          # Guided entry flow orchestration
main.js           # App initialization and navigation
```

**Work Items**:
- [ ] Extract state management into `state.js`
  - Define getState(), setState(), updateShift(), deleteShift()
  - Centralize all shift/setting/workplace reads and writes
  
- [ ] Extract DOM utilities into `ui.js`
  - Query helpers (getElement, getElements)
  - Rendering functions (showPage, updateElement)
  - Event delegation helpers
  
- [ ] Extract form logic into `forms.js`
  - Form initialization, validation, field updates
  - Save/cancel/submit handlers
  - Draft persistence
  
- [ ] Extract dashboard into `dashboard.js`
  - Calculation functions (totals, summaries, periods)
  - Rendering dashboard views
  
- [ ] Extract storage into `storage.js`
  - localStorage wrapper (get, set, clear, migrate)
  - Backup/restore functions
  - Corruption recovery
  
- [ ] Extract guided entry into `entry.js`
  - Step-by-step flow orchestration
  - Question rendering and progression
  
- [ ] Create `main.js` for app initialization
  - Load data from storage
  - Initialize state, UI, event listeners
  - Navigation setup

**Migration Strategy**:
1. Create new modules
2. Keep old `script.js` as fallback
3. Update `index.html` to load modules
4. Test thoroughly—all existing functionality must work
5. Remove old `script.js` once confident

**Success Criteria**:
- Each module <300 lines
- Each module has single responsibility
- All existing tests pass
- No change in user-facing behavior

---

### 1.2: Simplify Data Model

**Current State**: Complex flexible reports, multiple workplaces, legacy migrations

**Target State**: Clear, simple schema

**Shift Schema v1** (remove flexible reports):
```json
{
  "id": "uuid",
  "date": "YYYY-MM-DD",
  "workplaceId": "uuid or null (default)",
  "roleId": "uuid or null",
  "startTime": "HH:MM",
  "endTime": "HH:MM",
  "breakMinutes": 0,
  "notes": "",
  "sales": {
    "food": 0,
    "baw": 0,
    "liquor": 0,
    "naBev": 0,
    "additional": 0
  },
  "tips": {
    "cc": 0,
    "cash": 0,
    "autoGratuity": 0,
    "tipsPaidOut": 0,
    "tipOutReceived": 0
  }
}
```

**Settings Schema v1**:
```json
{
  "currency": "USD",
  "theme": "light",
  "visualStyle": "minimalist",
  "weekStartDay": "sunday",
  "showZeroAmounts": true
}
```

**Workplace Schema v1**:
```json
{
  "id": "uuid",
  "name": "Restaurant Name",
  "roles": [
    { "id": "uuid", "name": "Server", "capabilities": {...} }
  ],
  "isArchived": false
}
```

**Work Items**:
- [ ] Document schema in `DATA_MODEL.md`
- [ ] Update storage.js to handle new schema
- [ ] Remove flexible reports code
- [ ] Simplify workplace/role initialization
- [ ] Update form to use new schema

**Success Criteria**:
- Schema is documented and clear
- All shifts conform to new schema
- Storage handles v1 → future migrations cleanly

---

### 1.3: Restructure Test Suite

**Current State**: Tests scattered across multiple files, some untested features

**Target State**: Organized by feature, comprehensive coverage

**New test structure**:
```
tests/
  shift-entry.test.js      # Form validation, field interaction, draft save
  dashboard.test.js        # Calculations, summaries, filters
  storage.test.js          # Save, load, corruption recovery
  integration.test.js      # Full workflows (add → view → edit → delete)
  pwa.test.js              # PWA install, offline, sync (keep existing)
  workplaces.test.js       # Workplace/role setup (simplify existing)
  settings.test.js         # Settings save/load (simplify existing)
```

**Work Items**:
- [ ] Migrate relevant tests from old suite
- [ ] Add missing integration tests
  - Create shift → see on dashboard
  - Edit shift → totals update
  - Delete shift → verify removal
  - Filter and sort shifts
  
- [ ] Add storage recovery tests
  - Corrupt localStorage → recovery works
  - Version mismatch → migration handles it
  
- [ ] Update run-tests.js to load new structure
- [ ] Run full suite; aim for >80% coverage
- [ ] Remove or archive old test files

**Success Criteria**:
- All tests pass
- Coverage >80% on core modules
- Each test file focuses on one feature
- Tests document expected behavior

---

### 1.4: Documentation

**Work Items**:
- [ ] Write `ARCHITECTURE.md`
  - Module responsibilities
  - Data flow diagram (simple ASCII)
  - How to add a new feature
  - Common patterns and conventions
  
- [ ] Write `DATA_MODEL.md`
  - Shift, settings, workplace schemas
  - localStorage keys and format
  - Migration strategy for upgrades
  
- [ ] Update `README.md` for new users
  - Remove complex features from intro
  - Focus on "track shifts, see totals, download backup"
  - Add link to developer docs
  
- [ ] Write `CONTRIBUTING.md`
  - Setup instructions
  - How to run tests
  - Code style guidelines
  - Testing checklist before PR

**Success Criteria**:
- New developer can understand architecture in 30 min
- Clear examples of how to add features
- Maintenance and testing procedures documented

---

## Phase 2: MVP Feature Refinement (1 week)

**Goal**: Lock down v1.0 scope, remove/defer advanced features

### 2.1: Shift Entry Form

**Keep**:
- Guided entry flow (yes/no step-by-step)
- Full edit mode for power users
- Undo/redo in edit mode
- Draft auto-save
- Basic fields: date, time, break, sales, tips, notes

**Remove**:
- Worked periods (defer)
- Flexible reports (simplify to single report)
- Double-shift special handling (treat as normal shift with two labels)
- Report inference

**Work Items**:
- [ ] Simplify form HTML
  - Remove worked period fieldset
  - Remove report type selection
  - Keep sales and tips inputs
  
- [ ] Update form.js validation
  - Remove worked period checks
  - Simplify to essential fields
  
- [ ] Update guided entry questions
  - Reorder for clarity
  - Remove report questions if possible
  
- [ ] Test guided entry flow end-to-end

**Success Criteria**:
- Form loads in <1 second
- Guided entry takes <2 minutes
- All validations work correctly
- Drafts persist and resume

---

### 2.2: Dashboard

**Keep**:
- All-time totals
- Current week totals
- Current month totals
- By workplace breakdown (if multi-workplace enabled)

**Remove**:
- Incomplete shifts filtering
- Period summaries with complex date logic
- Worked period indicators

**Work Items**:
- [ ] Update dashboard.js calculations
  - Remove incomplete shift filters
  - Simplify period summaries
  
- [ ] Remove incomplete shift UI elements
  - Delete "Show incomplete" toggle
  - Delete "Incomplete" badge rendering
  
- [ ] Test calculations with new schema
  - Verify totals are correct
  - Verify filters work
  - Performance: should be instant

**Success Criteria**:
- Dashboard loads and renders instantly
- Totals are accurate
- No incomplete shifts UI clutter

---

### 2.3: History & Filtering

**Keep**:
- List all shifts with key details
- Filter by date range
- Filter by workplace (if multi enabled)
- Sort by date, sales, tips
- Edit/delete buttons

**Remove**:
- Worked period indicators
- Incomplete shift badge

**Work Items**:
- [ ] Simplify shift card display
  - Date, hours, sales, tips
  - Workplace (if relevant)
  - Remove extra badges/metadata
  
- [ ] Keep filter dialog
  - Date range picker
  - Workplace selector
  - Sort options
  
- [ ] Update history filtering logic
  - Remove incomplete shifts filtering
  - Keep date/workplace filters

**Success Criteria**:
- History loads quickly (<1 sec for 500 shifts)
- Filters work correctly
- Cards are clean and readable

---

### 2.4: Settings

**Keep**:
- Currency selector
- Visual style/theme selector
- Workplace management (optional)
- Backup/restore
- CSV export

**Simplify**:
- Role capabilities (if present, make optional)
- Appearance options (choose 1 great style for v1)

**Remove**:
- Worked period labels
- Multiple visual styles (keep 1-2 defaults)

**Work Items**:
- [ ] Update settings form
  - Remove unnecessary fields
  - Group related settings
  
- [ ] Keep export/backup functions
  - CSV download
  - JSON backup
  - JSON import
  
- [ ] Test settings persist correctly

**Success Criteria**:
- Settings load and save quickly
- Currency/theme changes apply immediately
- Export/import work correctly

---

### 2.5: Identify & Remove Advanced Features

**Work Items**:
- [ ] Find all incomplete shift references
  - Remove from forms
  - Remove from calculations
  - Remove from filters
  - Remove tests (save to archive)
  
- [ ] Find all worked period references
  - Remove from form UI
  - Remove from storage
  - Remove from display
  
- [ ] Find all flexible report logic
  - Remove report type selection
  - Simplify to single report entry
  - Remove inference logic
  
- [ ] Find double-shift special handling
  - Treat as normal shift
  - Remove special UI
  - Remove special calculations

**Success Criteria**:
- No "incomplete shift" code remains in active codebase
- No "worked period" code in active codebase
- No "flexible report" selection logic in active code
- Tests pass, nothing broken

---

## Phase 3: Quality & Polish (1-2 weeks)

**Goal**: Ensure v1 is reliable, fast, accessible

### 3.1: Testing & QA

**Work Items**:
- [ ] Run full test suite on major browsers
  - Chrome/Edge (Chromium)
  - Firefox
  - Safari (iOS and macOS)
  
- [ ] Manual testing checklist
  - Create a new shift (guided)
  - Create a new shift (edit mode)
  - Edit existing shift
  - Delete shift
  - Filter and sort
  - Export CSV
  - Offline behavior (turn off internet, use app)
  - Sync behavior (go offline, make changes, go online)
  
- [ ] Mobile device testing
  - iPhone (iOS)
  - Android phone
  - iPad/tablet
  - Test touch interactions, responsive layout
  
- [ ] PWA testing
  - Install app to home screen
  - Use offline
  - Return online → sync works
  - Reload → data persists

**Success Criteria**:
- All tests pass on Chrome, Firefox, Safari
- Manual checklist completed
- Mobile/touch works smoothly
- PWA install and offline work perfectly

---

### 3.2: Accessibility & Performance

**Work Items**:
- [ ] Accessibility audit (axe DevTools)
  - WCAG AA compliance check
  - Fix any critical issues
  - Test keyboard navigation (Tab, Enter, Escape)
  - Test with screen reader (NVDA, JAWS, VoiceOver)
  
- [ ] Performance profiling
  - Lighthouse audit
  - Check Core Web Vitals
  - Profile on slow 3G (Chrome DevTools)
  - Optimize if needed (caching, minification, images)
  
- [ ] Bundle size check
  - Measure total JS size (target <200KB)
  - Measure CSS size
  - Service worker cache size
  
- [ ] Database/storage performance
  - Check localStorage size
  - Test with large dataset (1000 shifts)
  - Verify no jank or lag

**Success Criteria**:
- Lighthouse score >90
- Keyboard navigation perfect
- Screen reader announces all content
- Loads quickly on 3G
- No performance jank with many shifts

---

### 3.3: User Documentation

**Work Items**:
- [ ] Write quick-start guide (5 minutes)
  - Install/open app
  - Create first shift
  - View dashboard
  - Export backup
  
- [ ] Write feature guides
  - How to add shifts
  - How to edit shifts
  - How to filter history
  - How to backup data
  - How to restore from backup
  
- [ ] Create FAQ
  - "Where is my data stored?"
  - "Can I use on multiple devices?" (No, but export/import works)
  - "What if I clear browser cache?"
  - "Can I share shifts with others?"
  
- [ ] Add in-app help
  - Tooltip hints for form fields
  - Help text for settings
  - Error messages that explain what went wrong

**Success Criteria**:
- New user can start in <5 minutes
- Features are clearly explained
- Common questions answered
- Help is accessible from app

---

### 3.4: Developer Documentation

**Work Items**:
- [ ] Update README.md
  - Brief intro (what the app does)
  - Feature list
  - Link to ARCHITECTURE.md for developers
  - Quick setup instructions
  
- [ ] Write CONTRIBUTING.md
  - Fork and clone instructions
  - Run locally (simple: open index.html)
  - Run tests (open tests/index.html)
  - Code style (simple, comments where needed)
  - Testing before PR (run full suite)
  - Issue templates
  
- [ ] Add comments to complex code
  - Not everywhere (self-documenting code preferred)
  - Only where logic is non-obvious
  - Include examples if helpful
  
- [ ] Create TROUBLESHOOTING.md
  - App won't start → check localStorage
  - Data disappeared → check recovery key
  - Offline sync failing → check service worker
  - Performance issues → check number of shifts

**Success Criteria**:
- New developer can clone, understand structure, make changes in <1 hour
- Clear procedures for testing, debugging
- Common issues documented

---

### 3.5: Edge Cases & Error Handling

**Work Items**:
- [ ] Handle data corruption
  - Detect corrupt localStorage
  - Show recovery option
  - Recover from backup key
  - Clear corrupted data if no backup
  
- [ ] Handle quota exceeded
  - Detect when localStorage full
  - Show friendly error
  - Suggest export/cleanup
  
- [ ] Handle version mismatch
  - Old version localStorage → upgrade gracefully
  - New version → new localStorage structure
  - Migration path documented
  
- [ ] Handle network errors
  - Offline → app still works
  - Sync failing → show status
  - Retry on reconnect
  
- [ ] Handle form errors
  - Validation errors → clear message
  - Save failures → user knows why
  - Undo works if save fails

**Success Criteria**:
- No silent data loss
- Clear error messages to users
- Recovery options always available
- Edge cases tested and documented

---

## Phase 4: Launch & Feedback (Ongoing)

### 4.1: Pre-Launch Checklist

**Work Items**:
- [ ] Update version to 1.0.0 in app-version.js
- [ ] Create CHANGELOG.md documenting all changes
- [ ] Review all documentation one last time
- [ ] Final QA pass on all major browsers/devices
- [ ] Get feedback from 2-3 real users (beta)
- [ ] Address critical feedback
- [ ] Deploy to production (or prepare GitHub release)

**Success Criteria**:
- Version bumped, changelog complete
- All documentation reviewed and correct
- QA passed
- Beta feedback incorporated
- Ready to share

---

### 4.2: Post-Launch (Based on Real User Feedback)

**Potential enhancements**:
- Incomplete shifts feature (if users request)
- Multiple visual styles (if aesthetic feedback)
- Advanced reporting/analytics
- Paystubs/pay period tracking
- Multi-device sync (cloud backend)
- Mobile app (iOS/Android native)

**Feedback loop**:
1. Gather user feedback (GitHub issues, surveys, usage)
2. Prioritize requests
3. Implement highest-value items
4. Release incrementally

---

## Working Backwards: What Needs to Happen Now

**To start Phase 1**, we need to:

1. ✅ Understand architecture (done—I reviewed it)
2. ✅ Get strategic decisions (done—you answered questions)
3. ✅ Create detailed plan (done—this document)
4. ⏭️ **Next**: Create module structure and begin migration

**Recommended first step**:
Start with **1.1 - Modularize JavaScript**
- Extract `state.js` first (centralizes all data reads/writes)
- Then extract `storage.js` (handles persistence)
- Then extract other modules
- Keep everything working as we go
- Tests confirm we didn't break anything

---

## Expected Timeline

- **Phase 1** (Architecture): 1-2 weeks
- **Phase 2** (MVP Features): 1 week
- **Phase 3** (Quality): 1-2 weeks
- **Phase 4** (Launch): Whenever ready, then ongoing feedback

**Total to v1.0**: 3-5 weeks of focused work

After launch, maintenance and enhancements based on real usage.

---

## Key Principles for All Phases

1. **Tests First**: Write tests, see them fail, implement, see them pass
2. **Incremental**: Make small changes, verify nothing breaks
3. **Documentation**: Document as we go, not at the end
4. **User-Focused**: Every decision: "Does this help the user?"
5. **Simplicity**: "Can we remove this feature?" before "Can we add this?"

---

**Status**: READY FOR PHASE 1

Review the plan. If anything needs adjustment, let me know. Otherwise, we can start with **Module 1.1 - Modularize JavaScript** whenever you're ready.
