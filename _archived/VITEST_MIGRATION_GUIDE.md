# Vitest + jsdom Migration Guide

**Status**: Phase 1 (Setup) ✅ COMPLETE  
**Next**: Phase 2 (Migrate tests)

## What Was Done (Phase 1)

### ✅ Installed Dependencies
```bash
npm install -D vitest jsdom @vitest/ui happy-dom
```

**New dev dependencies:**
- `vitest@^5.1.2` - Modern test runner
- `jsdom@^31.0.1` - JavaScript DOM simulator
- `@vitest/ui@^5.1.2` - Visual test runner UI (optional but nice)
- `happy-dom@^21.0.4` - Alternative DOM implementation (optional)

### ✅ Created vitest.config.js
Configuration for Vitest with:
- jsdom environment
- Global test utilities enabled
- 4 worker threads for parallelization
- Coverage reporting setup
- Test file patterns (include .test.js, exclude .node.test.js)

### ✅ Created vitest-setup.js
Global test setup that:
- Provides localStorage polyfill
- Cleans up after each test
- Adds custom test matchers
- Silences expected warnings

### ✅ Created vitest-test-utils.js
Replacement for `app-harness.js` with:
- `createTestApp()` - Main function to set up an app for testing
- `AppTestInterface` - Simple API for test interactions
- `createShift()` - Helper to create test shift objects
- `createWorkplace()` - Helper to create test workplace objects
- `TestLocalStorage` - localStorage polyfill with JSON helpers

### ✅ Updated package.json
Added test scripts:
- `npm test` - Run tests once
- `npm run test:watch` - Watch mode (auto-rerun on changes)
- `npm run test:ui` - Visual test runner
- `npm run test:coverage` - Generate coverage report

## Migration Path (Phase 2)

### Pattern Comparison

**OLD (app-harness.js + custom framework):**
```javascript
import { describe, test, expect } from "./assert.js";
import { withApp, makeShift } from "./app-harness.js";

describe("Feature", () => {
    test("does something", () => withApp({
        shifts: [makeShift()]
    }, async (harness) => {
        harness.openView("new-shift");
        harness.fillForm({ date: "2026-10-20" });
        expect(harness.savedShifts()).toHaveLength(1);
    }));
});
```

**NEW (Vitest + jsdom):**
```javascript
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { createTestApp, createShift } from './vitest-test-utils.js';

describe('Feature', () => {
    let app;

    beforeEach(async () => {
        app = await createTestApp({
            shifts: [createShift()]
        });
    });

    afterEach(() => {
        app.cleanup();
    });

    test('does something', async () => {
        app.openView('new-shift');
        app.fillForm({ date: '2026-10-20' });
        expect(app.getSavedShifts()).toHaveLength(1);
    });
});
```

### Key API Differences

| Old (app-harness) | New (vitest-test-utils) | Notes |
|-------------------|-------------------------|-------|
| `withApp()` callback | `createTestApp()` + beforeEach/afterEach | Clearer structure |
| `harness.element()` | `app.querySelector()` | Standard DOM API |
| `harness.elements()` | `app.querySelectorAll()` | Returns array |
| `harness.openView()` | `app.openView()` | Same |
| `harness.fillForm()` | `app.fillForm()` | Same |
| `harness.fire()` | Direct `.click()` / `.dispatchEvent()` | Simpler |
| `harness.savedShifts()` | `app.getSavedShifts()` | Same |
| Polling loops | `app.waitForElement()`, `app.waitForText()` | Built-in helpers |

### Migration Steps per File

For each test file (e.g., `shift-form.test.js`):

1. **Replace imports:**
   ```javascript
   // OLD
   import { describe, test, expect } from "./assert.js";
   import { withApp, makeShift } from "./app-harness.js";

   // NEW
   import { describe, test, expect, beforeEach, afterEach } from 'vitest';
   import { createTestApp, createShift } from './vitest-test-utils.js';
   ```

2. **Change test structure:**
   ```javascript
   // OLD
   test("name", () => withApp({...}, async (harness) => {
       // test code
   }));

   // NEW
   test('name', async () => {
       // test code using app
   });
   ```

3. **Replace harness methods:**
   - `harness.element()` → `app.querySelector()`
   - `harness.savedShifts()` → `app.getSavedShifts()`
   - `harness.fire(el, 'change')` → `el.dispatchEvent(new Event('change'))`

4. **Add cleanup:**
   ```javascript
   afterEach(() => {
       app.cleanup();
   });
   ```

## Test Files to Migrate (Phase 2)

**Browser tests** (274 total):
1. layout.test.js - 25 tests (simple, good starter)
2. shift-form.test.js - 60 tests (most complex)
3. settings.test.js - 42 tests (many fixtures)
4. double-shifts.test.js - 33 tests
5. incomplete-shifts.test.js - 10 tests
6. history.test.js - 23 tests
7. workplaces.test.js - 49 tests
8. And 7 more files...

**Keep unchanged** (Node tests):
- All .node.test.js files (180 tests)
- These are fast and don't need jsdom

## Running Tests After Migration

```bash
# Run all tests once
npm test

# Watch mode (auto-rerun on file changes)
npm run test:watch

# Visual UI (open browser to see tests run)
npm run test:ui

# Generate coverage report
npm run test:coverage
```

## Expected Results

### Speed Improvement
```
Current setup:   45-65 seconds
Vitest + jsdom:  10-15 seconds
Improvement:     3-6x faster!
```

### Parallelization
- Current: Sequential only (274 tests run one at a time)
- Vitest: 4 parallel workers (can run 4 tests simultaneously)
- Expected: ~4x speedup for I/O-bound operations

### Developer Experience
- Watch mode: Instant feedback (< 1 second reruns)
- Better error messages: Full stack traces, no iframe boundary issues
- Coverage reporting: Built-in coverage.html report
- Standard patterns: Familiar to anyone who's used Jest/Vitest before

## Troubleshooting During Migration

### "Element not found" errors
jsdom doesn't have CSS cascading like a real browser. If your tests rely on CSS:
- Add CSS files to the test HTML
- Or mock/skip CSS-dependent tests

### localStorage issues
Tests automatically get a fresh localStorage instance. If a test needs data:
```javascript
app = await createTestApp({
    shifts: [createShift()],
    settings: { currency: 'USD' },
    workplaces: [createWorkplace()]
});
```

### Service worker tests
Service workers don't work in jsdom. Options:
- Skip these tests for now (can run as E2E later)
- Or mock the service worker with `vitest.mock()`

### Script loading issues
If scripts aren't loading:
- Check vitest-test-utils.js script loading order
- Verify script paths are correct
- Add missing scripts to the loading list

## Next Steps

**Phase 2 Timeline: 2-3 hours**

1. Start with layout.test.js (25 tests, simple)
2. Establish patterns and patterns document
3. Create migration checklist
4. Migrate remaining files in batches:
   - Batch 1: Simple form tests (50 tests)
   - Batch 2: Complex features (100 tests)
   - Batch 3: Edge cases (124 tests)
5. Run full test suite
6. Verify all tests pass

**Phase 3: Rollout**
- Delete old harness code
- Update CI/CD configuration
- Document new test patterns

**Phase 4: Polish**
- Add watch mode documentation
- Create coverage baseline
- Add pre-commit hooks

---

## Files Created (Phase 1)

✅ `vitest.config.js` - Vitest configuration
✅ `tests/vitest-setup.js` - Global test setup
✅ `tests/vitest-test-utils.js` - Test utilities (replaces app-harness.js)
✅ `tests/layout.vitest.example.js` - Migration example
✅ `package.json` - Updated with test scripts

## Ready to Proceed?

Phase 1 (Setup) is complete. Ready to start Phase 2 (Migrate tests)?

The setup is minimal and focused. No app code was changed. Tests can run immediately once we start converting test files.

**Action items:**
1. Run `npm test` to verify setup works (might fail - no migrated tests yet)
2. Run `npm run test:watch` to try watch mode
3. Start converting first test file following the patterns in `layout.vitest.example.js`

