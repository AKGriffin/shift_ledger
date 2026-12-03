# Phase 2: Test Migration Checklist

**Start Date**: [Ready to begin]  
**Estimated Duration**: 2-3 hours  
**Target**: Convert all 274 browser tests to Vitest  

---

## Pre-Migration Setup

- [ ] Review README_VITEST_SETUP.md
- [ ] Read CONVERSION_PATTERNS.md (5 min)
- [ ] Look at tests/layout.vitest.example.js (2 min)
- [ ] Verify setup works: `npm test` (30 sec)
- [ ] Open CONVERSION_PATTERNS.md as reference document

---

## Batch 1: Simple Tests (25 total)

### File: tests/layout.test.js (25 tests)

**Overview**: Branding, accessibility, mobile navigation, form layout

**Checklist**:
- [ ] Open tests/layout.test.js
- [ ] Open CONVERSION_PATTERNS.md alongside
- [ ] Update imports (lines 1-2)
  - [ ] Remove "./assert.js"
  - [ ] Remove "./app-harness.js"
  - [ ] Add 'vitest'
  - [ ] Add './vitest-test-utils.js'
- [ ] Add beforeEach/afterEach (after first describe)
- [ ] Convert first test:
  - [ ] Remove withApp callback
  - [ ] Replace harness.element() with app.querySelector()
  - [ ] Flatten structure
- [ ] Run: `npm test -- layout.test.js`
- [ ] Verify: "25 passed" message
- [ ] Check console for any errors
- [ ] Git commit: "refactor: migrate layout.test.js to vitest"

**Troubleshooting**:
- [ ] "Element not found" → Check selector matches DOM
- [ ] "Module not found" → Check imports are correct
- [ ] "0 tests found" → Check describe/test use 'vitest' imports
- [ ] "Test timed out" → May need await app.waitForSettlement()

---

## Batch 2: Core Form Tests (60 total)

### File: tests/shift-form.test.js (60 tests)

**Overview**: Most complex file. Forms, validation, state, editing.

**Checklist**:
- [ ] Open tests/shift-form.test.js
- [ ] This is the complex one - take time
- [ ] Update imports
- [ ] Add beforeEach/afterEach
- [ ] Convert section by section (not all at once):
  - [ ] === Shift form validation === (10 tests)
  - [ ] === Full shift validation === (5 tests)
  - [ ] === Guided and manual entry === (8 tests)
  - [ ] === Saving shifts === (12 tests)
  - [ ] === Editing and deleting shifts === (15 tests)
  - [ ] === Shift notes === (5 tests)
  - [ ] === Number field focus === (5 tests)
- [ ] After each section, run: `npm test -- shift-form.test.js`
- [ ] Fix issues before moving to next section
- [ ] Run final: `npm test -- shift-form.test.js`
- [ ] Verify: "60 passed" message
- [ ] Git commit: "refactor: migrate shift-form.test.js to vitest"

**Key Patterns for This File**:
- [ ] Form filling: Use app.fillForm({ date: "...", time: "..." })
- [ ] State checking: Use app.getSavedShifts()
- [ ] Multiple operations: Break into steps, use await app.waitForSettlement()
- [ ] Error messages: Use app.waitForText() to find error messages
- [ ] DOM inspection: Use app.querySelector() and check properties

---

## Batch 3: Moderate Complexity (124 total)

### File: tests/settings.test.js (42 tests)

**Checklist**:
- [ ] Update imports
- [ ] Add beforeEach/afterEach
- [ ] Convert test by test
- [ ] Special focus:
  - [ ] Currency tests (may need storage setup)
  - [ ] CSV export tests (may check file content)
  - [ ] Dashboard customization (UI state)
- [ ] Run: `npm test -- settings.test.js`
- [ ] Verify: "42 passed"
- [ ] Commit: "refactor: migrate settings.test.js to vitest"

### File: tests/workplaces.test.js (49 tests)

**Checklist**:
- [ ] Update imports
- [ ] Add beforeEach/afterEach
- [ ] Convert test by test
- [ ] Special focus:
  - [ ] Workplace setup (data initialization)
  - [ ] Workplace manager (form interactions)
  - [ ] Shift form with workplaces (complex state)
- [ ] Run: `npm test -- workplaces.test.js`
- [ ] Verify: "49 passed"
- [ ] Commit: "refactor: migrate workplaces.test.js to vitest"

### File: tests/double-shifts.test.js (33 tests)

**Checklist**:
- [ ] Update imports
- [ ] Add beforeEach/afterEach
- [ ] Convert test by test
- [ ] Run: `npm test -- double-shifts.test.js`
- [ ] Verify: "33 passed"
- [ ] Commit: "refactor: migrate double-shifts.test.js to vitest"

---

## Batch 4: Remaining Files (60 total)

### File: tests/incomplete-shifts.test.js (10 tests)
- [ ] Convert
- [ ] Run: `npm test -- incomplete-shifts.test.js`
- [ ] Verify: "10 passed"
- [ ] Commit

### File: tests/history.test.js (23 tests)
- [ ] Convert
- [ ] Run: `npm test -- history.test.js`
- [ ] Verify: "23 passed"
- [ ] Commit

### File: tests/guided-entry.test.js (8 tests)
- [ ] Convert
- [ ] Run: `npm test -- guided-entry.test.js`
- [ ] Verify: "8 passed"
- [ ] Commit

### File: tests/shift-drafts.test.js (9 tests)
- [ ] Convert
- [ ] Run: `npm test -- shift-drafts.test.js`
- [ ] Verify: "9 passed"
- [ ] Commit

### File: tests/pwa.test.js (6 tests)
- [ ] Convert
- [ ] Run: `npm test -- pwa.test.js`
- [ ] Verify: "6 passed"
- [ ] Commit

### File: tests/store-compatibility.test.js (4 tests)
- [ ] Convert
- [ ] Run: `npm test -- store-compatibility.test.js`
- [ ] Verify: "4 passed"
- [ ] Commit

---

## Final Verification

### Full Test Suite
- [ ] Run: `npm test`
- [ ] Verify: "274 passed"
- [ ] Check runtime: Should be 10-15 seconds
- [ ] No errors or warnings
- [ ] All tests show as "PASS"

### Watch Mode
- [ ] Run: `npm run test:watch`
- [ ] Make a small change to app code
- [ ] Verify tests rerun (should be < 1 second)
- [ ] Press 'q' to exit

### Visual UI
- [ ] Run: `npm run test:ui`
- [ ] Browser opens to test UI
- [ ] Can see all test results visually
- [ ] Can click to see individual test details
- [ ] Close browser

### Coverage Report
- [ ] Run: `npm run test:coverage`
- [ ] Check coverage/index.html in browser
- [ ] Verify 70%+ coverage targets met
- [ ] Review uncovered lines

---

## Cleanup & Documentation

- [ ] Delete tests/layout.vitest.example.js (reference file)
- [ ] Delete CONVERSION_PATTERNS.md (can keep if useful)
- [ ] Update REFACTOR_NEXT_STEPS.md with completion
- [ ] Update README_REFACTOR_STATUS.md
- [ ] Create PHASE2_COMPLETE.md summary

**Optional Cleanup** (after verification):
- [ ] Delete app-harness.js (old harness)
- [ ] Delete assert.js (custom framework)
- [ ] Delete tests/index.html (old browser test harness)
- [ ] Delete VITEST_MIGRATION_GUIDE.md (can keep)
- [ ] Delete CONVERSION_PATTERNS.md (can keep)

---

## Common Issues & Fixes

### "Element not found: #..."
**Fix**: 
1. Check selector matches actual DOM elements
2. May need: `await app.waitForElement("#...")`
3. Verify element loads in app initialization

### "Cannot read property 'click' of null"
**Fix**:
1. Element selector is wrong
2. Use correct CSS selector
3. Example: `app.querySelector("#button")` not `element("#button")`

### "Test timed out"
**Fix**:
1. Test might be waiting for something
2. Add: `await app.waitForSettlement()`
3. Or: `await app.waitForElement("#expected")`
4. Check app initialization doesn't hang

### "0 tests found in file"
**Fix**:
1. Missing import: `import { describe, test, expect } from 'vitest'`
2. Verify imports are from 'vitest', not './assert.js'
3. Check describe/test are not inside a callback

### "localStorage is not defined"
**Fix**:
1. This shouldn't happen (jsdom provides it)
2. Check vitest-setup.js is loading
3. Verify vitest.config.js has setupFiles configured

### "Module not found: './app-harness.js'"
**Fix**:
1. This is expected during conversion
2. Replace import with: `import { createTestApp } from './vitest-test-utils.js'`
3. Remove reference to 'app-harness.js'

---

## Progress Tracking

### Batch 1: Simple Tests (25 tests)
- [ ] layout.test.js ✅ Completed: ___/___

**Running Total**: 25/274 ✅

---

### Batch 2: Core Form (60 tests)
- [ ] shift-form.test.js ✅ Completed: ___/___

**Running Total**: 85/274 ✅

---

### Batch 3: Moderate (124 tests)
- [ ] settings.test.js ✅ Completed: ___/___
- [ ] workplaces.test.js ✅ Completed: ___/___
- [ ] double-shifts.test.js ✅ Completed: ___/___

**Running Total**: 209/274 ✅

---

### Batch 4: Remaining (65 tests)
- [ ] incomplete-shifts.test.js ✅ Completed: ___/___
- [ ] history.test.js ✅ Completed: ___/___
- [ ] guided-entry.test.js ✅ Completed: ___/___
- [ ] shift-drafts.test.js ✅ Completed: ___/___
- [ ] pwa.test.js ✅ Completed: ___/___
- [ ] store-compatibility.test.js ✅ Completed: ___/___

**Running Total**: 274/274 ✅

---

## Final Completion

- [ ] All 274 tests converted
- [ ] All tests passing: `npm test` → "274 passed"
- [ ] Watch mode works: `npm run test:watch`
- [ ] Coverage working: `npm run test:coverage`
- [ ] Performance target: 10-15 seconds full run
- [ ] Documentation updated
- [ ] Git history clean

**Completion Date**: _______________  
**Total Time Spent**: _______________ hours  
**Tests Passing**: 274/274 ✅  
**Speedup Achieved**: _____x  

---

## Notes

```
[Space for notes and observations during migration]
```

---

**Start When Ready** 🚀

You have everything needed. CONVERSION_PATTERNS.md has 95% of patterns covered. Take it one file at a time, verify each before moving to the next.

**Expected timeline**: 2-3 hours total work.  
**Difficulty**: Moderate (mostly pattern matching).  
**Risk**: Very low (old tests still work, can roll back).  

Good luck! 🎯

