# Phase 5A: Dashboard Redesign - Implementation Plan

> Historical implementation sketch, not the current build plan. Its assumptions, APIs, test commands, schema and timeline require review; in particular, reuse existing workplace pay-period settings and account for semimonthly periods. See the [active plan](./V1_IMPLEMENTATION_PLAN.md).

**Goal**: Build workplace-centric, pay-period-aware dashboard with customizable cards  
**Timeline**: 3 days (12-13 hours of focused work)  
**Status**: Ready to start  
**Success Criteria**: 
- All 246 existing tests pass
- Dashboard shows active pay periods by workplace
- Cards can be toggled on/off and preferences persist
- Responsive on mobile/tablet/desktop
- Zero data loss

---

## 📋 Pre-Implementation Setup

### Review These First
1. [DASHBOARD_REDESIGN_REFINED.md](DASHBOARD_REDESIGN_REFINED.md) - Full design
2. [V1_IMPLEMENTATION_PLAN.md](V1_IMPLEMENTATION_PLAN.md) - v1.0 roadmap context
3. Current `assets/js/dashboard-coordinator.js` - Existing structure
4. Current `assets/js/dashboard-summary.js` - Existing calculations
5. `index.html` - Dashboard HTML structure

### Verification Before Starting
- [ ] All 246 tests pass: `npm test`
- [ ] Current dashboard renders: open in browser
- [ ] No console errors
- [ ] All data intact in localStorage

---

## 🗂️ Files to Create (New)

### 1. `assets/js/pay-period-calculator.js`
**Purpose**: Core calculations for pay periods by workplace

**Public API**:
```javascript
// Get current pay period for a specific workplace
getCurrentPayPeriod(workplace, shifts, referenceDate = new Date())
  → { start, end, daysRemaining, percentComplete, shiftsInPeriod, earnings }

// Get all active pay periods across workplaces
getActivePayPeriods(workplaces, shifts, referenceDate = new Date())
  → [{ workplaceId, workplace, start, end, percentComplete, earnings }, ...]

// Calculate percent complete (0-100)
calculatePercentComplete(periodStart, periodEnd, referenceDate = new Date())
  → number

// Get pay period bounds
getPayPeriodBounds(workplace, referenceDate = new Date())
  → { start, end }

// Validate pay period config
validatePayPeriodConfig(config)
  → { valid, errors }
```

**Implementation Details**:
- Handle weekly (Mon-Sun or custom day)
- Handle bi-weekly (14 days from start day)
- Handle monthly (1st-last day or custom range)
- Handle edge cases: leap years, month boundaries, overnight shifts
- All dates as ISO strings (YYYY-MM-DD)
- Use existing `window.ShiftMath` for shift calculations

**Tests** (`tests/pay-period-calculator.test.js`):
```javascript
✓ getCurrentPayPeriod with weekly (Mon-Sun)
✓ getCurrentPayPeriod with bi-weekly
✓ getCurrentPayPeriod with monthly
✓ Percent complete calculation (0, 50, 100)
✓ Edge case: shift on period boundary
✓ Edge case: empty shifts
✓ Edge case: future date in period
✓ getActivePayPeriods with multiple workplaces
✓ validatePayPeriodConfig (valid, invalid cases)
✓ Date boundary edge cases
```

---

### 2. `assets/js/dashboard-preferences.js`
**Purpose**: Save/load dashboard customization preferences

**Public API**:
```javascript
// Get visible cards (uses localStorage)
getVisibleCards()
  → ["active-pay-periods", "this-week", ...]

// Set visible cards (saves to localStorage)
setVisibleCards(cardIds)
  → void

// Get default cards (what shows initially)
getDefaultCards()
  → ["active-pay-periods", "this-week"]

// Reset to defaults
resetToDefaults()
  → void

// Storage key
STORAGE_KEY
  → "shift-ledger-dashboard-preferences-v1"
```

**Implementation Details**:
- Store in localStorage with key `shift-ledger-dashboard-preferences-v1`
- Default: ["active-pay-periods", "this-week"]
- JSON serialization
- Validation on load (ignore unknown cards)

**Tests** (`tests/dashboard-preferences.test.js`):
```javascript
✓ getVisibleCards returns defaults initially
✓ setVisibleCards saves to localStorage
✓ Preferences persist across page load
✓ setVisibleCards filters unknown cards
✓ resetToDefaults clears localStorage
✓ Partial updates (add/remove single card)
```

---

### 3. `assets/js/dashboard-cards.js`
**Purpose**: Card definitions and rendering logic

**Public API**:
```javascript
// Card definitions (metadata + render function)
CARD_DEFINITIONS
  → {
      "active-pay-periods": { name, description, renderFn },
      "this-week": { name, description, renderFn },
      "lifetime-stats": { name, description, renderFn },
      ...
    }

// Render a specific card
renderCard(cardId, data)
  → HTML string

// Render all visible cards
renderVisibleCards(visibleCardIds, dashboardData)
  → HTML string (cards concatenated)

// Card data requirements
getCardDataRequirements(cardId)
  → { shifts, workplaces, ... }
```

**Card Definitions**:

**TIER 1 (Required)**:
1. `active-pay-periods`
   - Shows: One card per workplace with current pay period
   - Data: workplaces, shifts, settings
   - Displays: workplace name, period dates, hours, earnings, % progress
   - Responsive: 1 col (mobile), 2 col (tablet), scrollable (3+ workplaces)
   - Click behavior: (future) expand to detailed view

**TIER 2 (Default, can hide)**:
2. `this-week`
   - Shows: This week (Mon-Sun) summary
   - Data: shifts, settings (weekStartsOn)
   - Displays: Total hours, total earnings (hourly + tips), shift count
   - Responsive: Single card all sizes

**TIER 3 (Optional, hidden by default)**:
3. `lifetime-stats`
   - Shows: All-time totals
   - Data: shifts
   - Displays: Total shifts, hours, sales, tips
   - Responsive: 2x2 grid (mobile), 4 col (desktop)

4. `this-month`
   - Shows: Calendar month (1st-last) summary
   - Data: shifts, date
   - Displays: Total hours, total earnings, shift count
   - Format: "Month YYYY", date range

5. `week-breakdown`
   - Shows: Day-by-day breakdown for this week
   - Data: shifts, settings (weekStartsOn)
   - Display: Table with Mon-Sun, hours, earnings per day

6. `workplace-comparison` (shown only if 2+ workplaces with shifts)
   - Shows: Which workplace earns more
   - Data: workplaces, shifts
   - Display: Table or bar chart (workplace, hours, earnings, %)

**Tests** (`tests/dashboard-cards.test.js`):
```javascript
✓ renderCard returns HTML string
✓ Card HTML is valid structure
✓ Active pay periods card shows all workplaces
✓ This week card shows correct totals
✓ Lifetime stats card shows correct totals
✓ Card data missing → graceful empty state
✓ Responsive layout classes applied
✓ All cards accessible (aria labels, semantic HTML)
```

---

### 4. `tests/pay-period-calculator.test.js`
**Purpose**: Comprehensive tests for pay period logic

**Coverage**: (See card definition above)

---

### 5. `tests/dashboard-preferences.test.js`
**Purpose**: Tests for localStorage preferences

**Coverage**: (See preferences definition above)

---

### 6. `tests/dashboard-cards.test.js`
**Purpose**: Tests for card rendering

**Coverage**: (See cards definition above)

---

## 📝 Files to Update (Existing)

### 1. `index.html`
**Changes**:

A. Find the `<section id="dashboard" class="view is-hidden">` section

B. Replace the entire dashboard section with new structure:
```html
<section id="dashboard" class="view is-hidden">
    <header class="dashboard-heading view-header">
        <div class="view-heading">
            <p class="eyebrow">At a glance</p>
            <h1>Your overview</h1>
            <p>See how your shifts, hours, sales, and tips are adding up.</p>
        </div>
        <div class="dashboard-heading-actions">
            <button type="button" id="open-dashboard-customize" class="secondary-button" 
                    aria-haspopup="dialog" aria-controls="dashboard-customize-dialog">
                Customize
            </button>
            <button type="button" class="primary-button" data-view="new-shift">
                ＋ Log a shift
            </button>
        </div>
    </header>

    <!-- Cards container -->
    <div id="dashboard-cards" class="dashboard-cards" role="region" aria-label="Dashboard cards">
        <!-- Cards render here via JavaScript -->
    </div>

    <!-- Customize dialog (unchanged, keep existing) -->
    <dialog id="dashboard-customize-dialog" class="history-filter-dialog" aria-labelledby="dashboard-customize-title">
        <div class="filter-dialog-header">
            <div>
                <h3 id="dashboard-customize-title">Customize dashboard</h3>
                <p>Choose which sections to show.</p>
            </div>
            <button type="button" id="close-dashboard-customize" class="ghost-button" aria-label="Close customization">
                &times;
            </button>
        </div>
        <fieldset class="dashboard-options">
            <legend>Cards</legend>
            <label>
                <input type="checkbox" data-dashboard-card="active-pay-periods" checked disabled> 
                Active Pay Periods
            </label>
            <label>
                <input type="checkbox" data-dashboard-card="this-week" checked> 
                This Week at a Glance
            </label>
            <label>
                <input type="checkbox" data-dashboard-card="lifetime-stats"> 
                Lifetime Stats
            </label>
            <label>
                <input type="checkbox" data-dashboard-card="this-month"> 
                This Month
            </label>
            <label>
                <input type="checkbox" data-dashboard-card="week-breakdown"> 
                Week Breakdown
            </label>
            <label>
                <input type="checkbox" data-dashboard-card="workplace-comparison"> 
                Workplace Comparison
            </label>
        </fieldset>
        <div class="dialog-actions">
            <button type="button" id="dashboard-customize-reset" class="secondary-button">
                Reset to Default
            </button>
            <button type="button" id="dashboard-customize-save" class="primary-button">
                Save
            </button>
        </div>
    </dialog>
</section>
```

C. Remove old customize dialog if different structure exists

**CSS Changes Needed** (see below)

---

### 2. `assets/css/style.css`
**Add Card Styling**:

```css
/* Dashboard cards container */
.dashboard-cards {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.5rem;
    margin: 2rem 0;
}

@media (min-width: 768px) {
    .dashboard-cards {
        grid-template-columns: repeat(2, 1fr);
    }
}

@media (min-width: 1024px) {
    .dashboard-cards {
        grid-template-columns: repeat(2, 1fr);
    }
}

/* Individual card styling */
.dashboard-card {
    background: var(--color-bg-card);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-card);
    padding: 1.5rem;
    box-shadow: var(--shadow-card);
    transition: all 0.2s ease;
}

.dashboard-card:hover {
    box-shadow: var(--shadow-card-hover);
}

.dashboard-card-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 1rem;
    border-bottom: 1px solid var(--color-border);
    padding-bottom: 0.75rem;
}

.dashboard-card-title {
    font-size: 1.1rem;
    font-weight: 600;
    margin: 0;
    color: var(--color-text-primary);
}

.dashboard-card-eyebrow {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-secondary);
    margin-bottom: 0.5rem;
}

.dashboard-card-content {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.dashboard-card-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0;
}

.dashboard-card-label {
    color: var(--color-text-secondary);
    font-size: 0.95rem;
}

.dashboard-card-value {
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--color-text-primary);
}

/* Pay period progress bar */
.pay-period-progress {
    width: 100%;
    height: 0.5rem;
    background: var(--color-bg-secondary);
    border-radius: 0.25rem;
    overflow: hidden;
    margin-top: 0.5rem;
}

.pay-period-progress-fill {
    height: 100%;
    background: var(--color-accent-primary);
    border-radius: 0.25rem;
    transition: width 0.3s ease;
}

/* Customize dialog styling */
.dashboard-options {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin: 1rem 0;
    border: none;
    padding: 0;
}

.dashboard-options legend {
    font-weight: 600;
    margin-bottom: 0.5rem;
    padding: 0;
}

.dashboard-options label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem;
    cursor: pointer;
    border-radius: 0.25rem;
    transition: background 0.2s ease;
}

.dashboard-options label:hover {
    background: var(--color-bg-secondary);
}

.dashboard-options input[type="checkbox"] {
    cursor: pointer;
}

.dashboard-options input[type="checkbox"]:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.dashboard-options input[type="checkbox"]:disabled + label {
    opacity: 0.5;
    cursor: not-allowed;
}

/* Workplace card grid (3+ workplaces scrolls horizontally) */
.active-pay-periods-scroll {
    display: flex;
    gap: 1rem;
    overflow-x: auto;
    padding-bottom: 0.5rem;
    scroll-behavior: smooth;
}

.active-pay-periods-scroll::-webkit-scrollbar {
    height: 4px;
}

.active-pay-periods-scroll::-webkit-scrollbar-track {
    background: var(--color-bg-secondary);
}

.active-pay-periods-scroll::-webkit-scrollbar-thumb {
    background: var(--color-border);
    border-radius: 2px;
}
```

---

### 3. `assets/js/script.js`
**Changes**:

A. Add these scripts to the loading sequence (after dashboard-coordinator loads):
```javascript
// At top of script.js, in the script loading section:
// (After existing script loads)

function loadDashboardDependencies() {
    return Promise.all([
        loadScript("assets/js/pay-period-calculator.js"),
        loadScript("assets/js/dashboard-preferences.js"),
        loadScript("assets/js/dashboard-cards.js"),
    ]);
}
```

B. Update the dashboard rendering function:
```javascript
// Find: existing renderDashboard() or similar
// Replace with:

function renderDashboard() {
    const shifts = window.ShiftRepository.getAllShifts();
    const workplaces = window.workplaceManager.getWorkplaces();
    const settings = window.appData.getSettings();
    
    // Get visible cards
    const visibleCards = window.DashboardPreferences.getVisibleCards();
    
    // Collect dashboard data
    const dashboardData = {
        shifts,
        workplaces,
        settings,
        date: new Date(),
    };
    
    // Render all visible cards
    const cardsHTML = window.DashboardCards.renderVisibleCards(visibleCards, dashboardData);
    
    // Insert into DOM
    const cardsContainer = document.getElementById("dashboard-cards");
    if (cardsContainer) {
        cardsContainer.innerHTML = cardsHTML;
    }
}
```

C. Add event listeners for customize dialog:
```javascript
// Find customize button and wire it up
document.getElementById("open-dashboard-customize")?.addEventListener("click", (e) => {
    const dialog = document.getElementById("dashboard-customize-dialog");
    dialog?.showModal();
});

document.getElementById("close-dashboard-customize")?.addEventListener("click", (e) => {
    const dialog = document.getElementById("dashboard-customize-dialog");
    dialog?.close();
});

document.getElementById("dashboard-customize-save")?.addEventListener("click", (e) => {
    const cards = Array.from(
        document.querySelectorAll("[data-dashboard-card]:checked")
    ).map(el => el.dataset.dashboardCard);
    
    window.DashboardPreferences.setVisibleCards(cards);
    renderDashboard();
    
    const dialog = document.getElementById("dashboard-customize-dialog");
    dialog?.close();
});

document.getElementById("dashboard-customize-reset")?.addEventListener("click", (e) => {
    window.DashboardPreferences.resetToDefaults();
    
    // Update checkboxes to reflect defaults
    const defaults = window.DashboardPreferences.getDefaultCards();
    document.querySelectorAll("[data-dashboard-card]").forEach(el => {
        el.checked = defaults.includes(el.dataset.dashboardCard);
    });
});
```

D. Wire dashboard re-render on data changes:
```javascript
// When shifts change, re-render dashboard
// (Add to existing shift save/update/delete handlers)

function onShiftsChanged() {
    renderDashboard();
}

// Connect to shift repository change events
window.ShiftRepository.on("change", onShiftsChanged);
```

---

### 4. `assets/js/workplaces.js`
**Changes** (if doesn't already have):

Add to Workplace model (or create if missing):
```javascript
// Workplace model structure
{
  id: "uuid",
  name: "Restaurant A",
  
  // NEW: Pay period configuration
  payPeriodConfig: {
    type: "weekly" | "biweekly" | "monthly",  // default: "weekly"
    startDay: "Monday" | 1,                     // default: "Monday" or 1
    // Examples:
    // { type: "weekly", startDay: "Monday" }
    // { type: "biweekly", startDay: 1 }  // 1 = 1st of month
    // { type: "monthly", startDay: 1 }   // 1st of month
  },
  
  // Existing fields (unchanged)
  roles: [...],
  labels: [...],
  isActive: true,
  createdAt: "...",
  archivedAt: null,
}
```

Add migration if loading existing workplaces without payPeriodConfig:
```javascript
// When loading workplace from storage:
function loadWorkplace(workplace) {
  // Provide defaults for existing workplaces
  if (!workplace.payPeriodConfig) {
    workplace.payPeriodConfig = {
      type: "weekly",
      startDay: "Monday"
    };
  }
  return workplace;
}
```

---

## ✅ Implementation Checklist

### Day 1: Data Model & Calculations

**Morning (3 hours)**:
- [ ] Review existing `dashboard-coordinator.js` and `dashboard-summary.js`
- [ ] Create `pay-period-calculator.js` with:
  - [ ] `getPayPeriodBounds()` - calculate start/end dates
  - [ ] `calculatePercentComplete()` - percentage done in period
  - [ ] `getCurrentPayPeriod()` - single workplace period
  - [ ] `getActivePayPeriods()` - all workplaces
  - [ ] `validatePayPeriodConfig()` - validation
- [ ] Create tests for `pay-period-calculator.js`
- [ ] All tests passing

**Afternoon (3 hours)**:
- [ ] Create `dashboard-preferences.js`:
  - [ ] `getVisibleCards()` - read from localStorage
  - [ ] `setVisibleCards()` - save to localStorage
  - [ ] `getDefaultCards()` - return defaults
  - [ ] `resetToDefaults()` - clear prefs
- [ ] Create tests for `dashboard-preferences.js`
- [ ] Verify localStorage integration
- [ ] All tests passing

**End of Day 1**:
- [ ] All 246 existing tests still pass
- [ ] New tests passing (20+ tests total)
- [ ] No data loss
- [ ] Commit: "Phase 5A Day 1: Pay period + preferences logic"

---

### Day 2: Dashboard UI & Cards

**Morning (3 hours)**:
- [ ] Update `index.html`:
  - [ ] New dashboard section structure
  - [ ] Cards container (`#dashboard-cards`)
  - [ ] New customize dialog
  - [ ] Remove old customize code if needed
- [ ] Add CSS to `style.css`:
  - [ ] `.dashboard-cards` grid
  - [ ] `.dashboard-card` styling
  - [ ] Progress bar styling
  - [ ] Customize dialog styling
  - [ ] Responsive breakpoints
- [ ] Verify HTML valid and styled correctly

**Afternoon (3 hours)**:
- [ ] Create `dashboard-cards.js`:
  - [ ] `CARD_DEFINITIONS` object
  - [ ] `renderCard()` function
  - [ ] Implement card rendering for each type:
    - [ ] `active-pay-periods` card
    - [ ] `this-week` card
    - [ ] `lifetime-stats` card
    - [ ] `this-month` card (optional)
    - [ ] `week-breakdown` card (optional)
    - [ ] `workplace-comparison` card (optional)
- [ ] Test card rendering manually
- [ ] Create tests for `dashboard-cards.js`

**End of Day 2**:
- [ ] All cards render with correct data
- [ ] Cards are responsive (mobile/tablet/desktop)
- [ ] All tests passing (60+ tests total)
- [ ] No breaking changes to existing functionality
- [ ] Commit: "Phase 5A Day 2: Dashboard cards + UI structure"

---

### Day 3: Integration & Testing

**Morning (3 hours)**:
- [ ] Update `script.js`:
  - [ ] Load new modules
  - [ ] Update `renderDashboard()` function
  - [ ] Wire customize dialog events
  - [ ] Connect to shift change events
  - [ ] Handle data updates
- [ ] Update `workplaces.js`:
  - [ ] Add `payPeriodConfig` to model
  - [ ] Add migration for existing workplaces
  - [ ] Add UI for editing pay period config (in settings)
- [ ] Test dashboard manually:
  - [ ] Dashboard loads
  - [ ] Active pay periods card shows workplaces
  - [ ] Cards update when shift added/deleted
  - [ ] Customize dialog opens/closes

**Afternoon (3 hours)**:
- [ ] Browser tests:
  - [ ] All cards render correctly
  - [ ] Responsive on mobile/tablet/desktop
  - [ ] Customize dialog works (toggle, save, reset)
  - [ ] Preferences persist across reload
  - [ ] Keyboard accessible
  - [ ] Screen reader announces content
- [ ] Run all tests: `npm test`
  - [ ] All 246 existing tests pass ✓
  - [ ] All new tests pass ✓
  - [ ] No warnings or errors
- [ ] Manual regression testing:
  - [ ] Add shift → dashboard updates
  - [ ] Edit shift → dashboard updates
  - [ ] Delete shift → dashboard updates
  - [ ] All data intact

**End of Day 3**:
- [ ] All 246+ tests passing
- [ ] Dashboard fully functional
- [ ] No data loss
- [ ] Zero regressions
- [ ] Commit: "Phase 5A Complete: Dashboard redesign with customizable cards"

---

## 🧪 Testing Strategy

### Unit Tests (Node)
- `tests/pay-period-calculator.test.js` (20+ tests)
- `tests/dashboard-preferences.test.js` (10+ tests)
- `tests/dashboard-cards.test.js` (15+ tests)
- **Goal**: 45+ new tests, all passing

### Integration Tests (Node)
- Dashboard data flow with multiple workplaces
- Pay period transitions (edge dates)
- Preferences loading/saving
- Card rendering with missing data

### Browser Tests
- Customize dialog interaction
- Card visibility toggle
- Responsive layout
- Keyboard navigation
- Screen reader compatibility

### Regression Tests
- All 246 existing tests still pass
- No data loss from existing shifts/workplaces
- Backward compatibility maintained

---

## 🚀 Success Criteria

✅ **Functionality**:
- Active Pay Periods card shows all workplaces + current status
- Dashboard cards can be customized (toggle on/off)
- Preferences persist across page reload
- Dashboard updates when shifts change
- All 246 existing tests pass

✅ **User Experience**:
- Base user: Opens dashboard, immediately sees earnings by workplace
- Power user: Clicks customize, adds optional cards, saves
- No learning curve (cards are self-explanatory)
- Responsive design works on all screen sizes

✅ **Code Quality**:
- 45+ new tests with high coverage
- Clear separation of concerns (calculator, preferences, cards)
- No breaking changes
- Well-commented code

✅ **Data Integrity**:
- Zero data loss
- Backward compatible
- Existing workplaces + shifts + settings preserved

---

## 📋 Ready to Start!

**Next Action**: Begin Day 1 morning
1. Review existing dashboard code
2. Create `pay-period-calculator.js`
3. Create tests
4. Verify all pass

**Questions Before Starting**?
- Need clarification on any card?
- Want to adjust data model?
- Want to change CSS styling?

---

**Branch**: `v1.0-refactor`  
**Estimated End Date**: 2026-12-05 (3 calendar days)  
**Team**: Just me (Copilot) + you reviewing  

Let's build! 🚀
