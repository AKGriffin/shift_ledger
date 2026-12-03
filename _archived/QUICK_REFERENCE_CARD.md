# Quick Reference Card: Vitest Migration

## Phase 1: Setup ✅ COMPLETE

| Component | Status | File |
|-----------|--------|------|
| Vitest + jsdom | ✅ Installed | package.json |
| Config | ✅ Created | vitest.config.js |
| Setup | ✅ Created | tests/vitest-setup.js |
| Test Utils | ✅ Created | tests/vitest-test-utils.js |
| npm Scripts | ✅ Added | package.json |
| Docs | ✅ 8 files | README_*.md |
| Example | ✅ Working | layout.vitest.example.js |

## Phase 2: Migration (Ready to Start)

| Phase | Tests | Time | Status |
|-------|-------|------|--------|
| Batch 1 | 25 | 15-20m | 🔄 Ready |
| Batch 2 | 60 | 30-45m | 🔄 Ready |
| Batch 3 | 124 | 1-1.5h | 🔄 Ready |
| Batch 4 | 65 | 1-1.5h | 🔄 Ready |
| **Total** | **274** | **2-3h** | **🔄 Ready** |

## Migration Pattern (Template)

```javascript
// BEFORE (Old Harness)
import { describe, test, expect } from "./assert.js";
import { withApp } from "./app-harness.js";

test("example", () => withApp({}, ({ element }) => {
    element("#btn").click();
}));

// AFTER (Vitest)
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { createTestApp } from './vitest-test-utils.js';

let app;
beforeEach(async () => { app = await createTestApp(); });
afterEach(() => { app.cleanup(); });

test('example', () => {
    app.click("#btn");
});
```

## Most Used Methods

```javascript
// DOM Queries
app.querySelector(selector)      // Get one element
app.querySelectorAll(selector)   // Get all elements
app.getText(selector)             // Get text content
app.getAttribute(selector, attr)  // Get attribute

// Interactions
app.click(selector)               // Click element
app.setValue(selector, value)     // Set input value
app.fillForm({ key: value })     // Fill multiple fields
app.openView(name)                // Navigate to view

// Async Operations
await app.waitForElement(selector)        // Wait for element
await app.waitForText(selector, text)     // Wait for text
await app.waitForSettlement(ms)           // Wait duration

// State Access
app.getState()                    // Get app state
app.getSavedShifts()              // Get shifts from storage
app.getSavedSettings()            // Get settings from storage
```

## npm Commands

```bash
npm test                    # Run all 274 tests
npm test -- file.js         # Run single file
npm run test:watch          # Watch mode (auto-rerun)
npm run test:ui             # Open visual UI
npm run test:coverage       # Generate coverage
```

## Documentation Map

| Need | File | Time |
|------|------|------|
| Overview | README_VITEST_SETUP.md | 5m |
| Patterns | CONVERSION_PATTERNS.md | 15m |
| Migration | PHASE2_MIGRATION_CHECKLIST.md | Use during |
| Index | DOCUMENTATION_INDEX.md | Browse |
| Technical | VITEST_SETUP_COMPLETE.md | 10m |

## Common Conversions

| Old | New | Use When |
|-----|-----|----------|
| `element()` | `app.querySelector()` | Getting single element |
| `elements()` | `app.querySelectorAll()` | Getting multiple |
| `fire()` | `app.setValue()` | Setting inputs |
| `.click()` | `app.click()` | Clicking elements |
| `openView()` | `app.openView()` | Navigation |
| `makeShift()` | `createShift()` | Test data |
| `withApp()` callback | `beforeEach/afterEach` | Setup/teardown |

## Troubleshooting Quick Fixes

| Error | Likely Cause | Fix |
|-------|--------------|-----|
| "Element not found" | Wrong selector | Check DOM with devtools |
| "0 tests found" | Wrong imports | Use 'vitest' not './assert.js' |
| "Module not found" | Missing dependency | Check imports exist |
| Test times out | Waiting for something | Add `await` or `waitFor` |
| Cannot read property | Element is null | Use `app.querySelector()` |

## Performance Expectations

| Metric | Before | After | Speedup |
|--------|--------|-------|---------|
| Full suite | 45-65s | 10-15s | 3-6x |
| Single file (5 tests) | 2-5s | 0.3-0.5s | 5-10x |
| Watch mode rerun | 2-5s | 0.1-0.3s | 10-20x |

## Setup Verification Checklist

```
✅ vitest installed (npm test works)
✅ jsdom environment (app loads)
✅ Config files created (no errors)
✅ Test utilities ready (methods exist)
✅ npm scripts added (all 4 work)
✅ Documentation complete (8 guides)
✅ No app code changed (zero regressions)
✅ Old tests still work (can roll back)
```

## Files to Edit During Phase 2

| Phase | Files |
|-------|-------|
| **Batch 1** | layout.test.js (25 tests) |
| **Batch 2** | shift-form.test.js (60 tests) |
| **Batch 3** | settings, workplaces, double-shifts (124 tests) |
| **Batch 4** | incomplete-shifts, history, guided-entry, shift-drafts, pwa, store-compat (65 tests) |

## Key Insight: Why This Works

1. **jsdom simulates browser** - App runs same code, just in jsdom
2. **Parallel execution** - 4 workers run 4 tests simultaneously
3. **No browser overhead** - No iframe, no rendering, just logic
4. **Result**: 3-6x faster + cleaner patterns + better DX

## Success Criteria

✅ All 274 tests converted  
✅ All tests passing  
✅ 10-15 second runtime (vs 45-65s)  
✅ < 1 second watch mode reruns  
✅ No regression in test functionality  

## Next Step: JUST START!

1. Open: CONVERSION_PATTERNS.md (keep reference open)
2. Open: layout.test.js (file to convert)
3. Follow: PHASE2_MIGRATION_CHECKLIST.md
4. Convert: First test using pattern matching
5. Run: `npm test -- layout.test.js` to verify
6. Repeat for remaining files

---

**You have everything you need. Ready to start Phase 2?** 🚀

