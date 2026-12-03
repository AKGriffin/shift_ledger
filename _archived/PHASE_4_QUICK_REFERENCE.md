# Quick Reference - Phase 4: Dashboard Extraction

**Current Phase**: 4 - Dashboard Coordinator Extraction  
**Previous Phase**: 3 ✅ COMPLETE (215 tests passing)  
**Current Status**: 🚀 Starting extraction  

---

## Phase 4 Goal

Extract dashboard rendering logic into an independent, testable **Dashboard Coordinator** module.

**Primary Task**: Create `assets/js/dashboard-coordinator.js`  
**Expected Result**: 150-200 line module + 25-30 tests  
**Outcome**: script.js reduced ~60 lines, dashboard logic independently testable

---

## What We're Extracting

**From script.js** (functions 2564-2823):
- `renderDashboard()` - Dashboard totals and recent shifts
- `applyDashboardPreferences()` - Preference visibility logic
- `renderPeriodSummaries()` - Week/month summaries
- `renderPeriodSummary()` - Individual period rendering

**Key Pattern**:
- Uses callbacks, not DOM manipulation
- Caller owns all updates
- Configuration via options object
- Similar to shift-entry-coordinator

---

## Dashboard Coordinator API (Target)

```javascript
const coordinator = window.DashboardCoordinator.create({
    // Data providers
    getSettings: () => state.settings,
    getShifts: () => state.shifts,
    
    // Rendering callbacks
    onDashboardUpdate: (data) => { /* render totals and recent */ },
    onPeriodUpdate: (data) => { /* render period summaries */ },
    onPreferencesApplied: (prefs) => { /* update visibility */ },
});

// Usage
coordinator.renderDashboard();
coordinator.renderPeriodSummaries();
coordinator.applyPreferences();
```

---

## Test Plan

**File**: `tests/shift-dashboard-coordinator.node.test.js`  
**Target**: 25-30 tests covering:

1. **Dashboard Totals** (5 tests)
   - Calculate shifts/hours/sales/tips
   - Handle empty shifts
   - Handle mixed complete/incomplete

2. **Recent Shifts** (5 tests)
   - Get last 3 non-incomplete shifts
   - Sort by date descending
   - Handle fewer than 3 shifts
   - Exclude incomplete shifts

3. **Period Calculations** (5 tests)
   - Week summary calculation
   - Month summary calculation
   - Correct date ranges
   - Stat filtering

4. **Preference Application** (5 tests)
   - Visibility toggling
   - Stat selection
   - Section hiding
   - Combined preferences

5. **Integration** (5 tests)
   - Callback execution
   - Settings changes
   - Multiple calls
   - State capture

---

## Files to Create/Modify

### Create
- [ ] `assets/js/dashboard-coordinator.js` (150-200 lines)
- [ ] `tests/shift-dashboard-coordinator.node.test.js` (25-30 tests)

### Modify
- [ ] `index.html` - Add script tag
- [ ] `sw.js` - Add to precache
- [ ] `assets/js/app-version.js` - Bump version (v171 → v172)
- [ ] `assets/js/script.js` - Remove old functions (Phase 5)

### Integration Step (after testing)
- Replace old calls in script.js with coordinator usage
- Verify all 240+ tests pass
- Test on browser with fresh origin

---

## Expected Size Comparison

**Before extraction**:
- script.js: 4,260 lines
- Dashboard functions: ~90 lines

**After extraction**:
- script.js: ~4,200 lines (90 removed - calls integrated later)
- dashboard-coordinator.js: ~170 lines (new)
- Net reduction: ~20 lines (but much cleaner separation)

**Test additions**:
- 25-30 new tests
- Total: 240-245 tests (up from 215)

---

## Implementation Checklist

### Phase 4a: Module Creation
- [ ] Create dashboard-coordinator.js with public API
- [ ] Implement create() factory function
- [ ] Extract calculation logic from renderDashboard()
- [ ] Extract preference application from applyDashboardPreferences()
- [ ] Extract period summaries from renderPeriodSummaries/Summary()
- [ ] Add window.DashboardCoordinator namespace

### Phase 4b: Testing
- [ ] Create comprehensive test file
- [ ] Write 25-30 test cases
- [ ] Achieve 100% pass rate
- [ ] Test edge cases (empty, boundaries, settings combinations)
- [ ] Verify zero regressions

### Phase 4c: Integration
- [ ] Add script tag to index.html
- [ ] Add to service worker precache
- [ ] Bump app version
- [ ] Run full test suite (240+ tests)
- [ ] Browser test on fresh origin
- [ ] Verify dashboard rendering
- [ ] Check period calculations

### Phase 4d: Documentation
- [ ] Create PHASE_4_COMPLETION_REPORT.md
- [ ] Document API and usage
- [ ] Record integration guidance
- [ ] Update PHASE_4_QUICK_REFERENCE.md

---

## Commands

**Run specific tests:**
```powershell
cd C:\Users\DEV\Documents\shift_ledger\shift_ledger
node --test tests\shift-dashboard-coordinator.node.test.js
```

**Run all tests:**
```powershell
node --test tests\shift-math.node.test.js `
              tests\shift-time.node.test.js `
              ... [all test files] ...
              tests\shift-dashboard-coordinator.node.test.js
```

**Expected**: 240+ tests passing, 0 failures

---

## Success Criteria

- [x] Dashboard Coordinator designed
- [x] API defined and documented
- [ ] Module implemented (170 lines)
- [ ] 25-30 tests written and passing
- [ ] Zero regressions in 215 existing tests
- [ ] Integration complete
- [ ] Browser testing passed
- [ ] Ready for script.js integration (Phase 5)

---

## Notes

- Dashboard Coordinator follows shift-entry-coordinator pattern
- Callbacks instead of DOM manipulation
- Configuration via options object
- No external dependencies (uses provided functions)
- Module is completely independent
- Can be tested without browser environment

**Next**: Start with module implementation
