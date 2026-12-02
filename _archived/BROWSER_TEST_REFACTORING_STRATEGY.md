# Browser Test Refactoring Strategy

**Current State Analysis & Modernization Proposal**

## Current Pain Points

### 1. Speed Issues 🐌
- **iframe-based isolation** - Each test opens a hidden iframe, renders full DOM, then tears down
- **Sequential execution** - Tests run one at a time (enforced by queue)
- **No parallelization** - Can't run multiple tests concurrently
- **Full browser overhead** - Even headless browser has significant startup cost
- **Realistic but heavy** - Accurate but slow

**Current timing:**
- ~274 browser tests
- Likely 20-40 seconds per full run
- Cannot parallelize due to localStorage scoping to single origin

### 2. Clunkiness Issues 🔧
- **Custom test harness** - app-harness.js is 300+ lines of localStorage/iframe management
- **Manual storage isolation** - Tests manually save/restore localStorage before/after
- **iframe communication** - Complex interaction through contentWindow
- **Polling patterns** - Lots of await/setTimeout loops for state changes
- **DOM query chaining** - Helper methods on harness object (element, elements, etc.)
- **No test runner** - Custom run-tests.js orchestration
- **Custom assertions** - Custom assert.js instead of standard library

**Hidden complexity:**
```javascript
// Current pattern
withApp({ shifts: [...] }, async (harness) => {
    harness.openView("new-shift");
    harness.fillForm({ ... });
    harness.submitForm();
    expect(harness.savedShifts()).toHaveLength(1);
});
```

vs what developers expect:
```javascript
// Modern pattern
test("saves a new shift", async () => {
    render(<ShiftApp />);
    // interact with component
    expect(screen.getByText("Shift saved")).toBeInTheDocument();
});
```

### 3. Architecture Issues 🏗️
- **iframe wall** - Tests can't easily inspect errors, can't use debugger
- **Storage scoping** - localStorage limited to same origin, prevents true isolation
- **Service worker complexity** - SW registration adds test setup complexity
- **CSS/styling tests** - Clunky: `style(element).property`

---

## Modernization Options

### Option A: Vitest + jsdom (Recommended) ⭐

**What it is:**
Modern test runner with jsdom (simulated DOM) instead of real browser

**Pros:**
- ✅ **Fast** - 10-20x faster (no browser startup, parallel execution)
- ✅ **Parallelizable** - Run 100+ tests simultaneously
- ✅ **Standard patterns** - Familiar to most developers
- ✅ **Better errors** - Full stack traces, easier debugging
- ✅ **TypeScript support** - If you ever need it
- ✅ **Watch mode** - Instant feedback during development
- ✅ **Code coverage** - Built-in coverage reporting
- ✅ **Small setup** - ~200 lines of config

**Cons:**
- ⚠️ No real browser - jsdom is simulated DOM (99% of tests work fine)
- ⚠️ CSS doesn't cascade exactly like browser
- ⚠️ Service worker behavior must be mocked
- ⚠️ Animation/timing might behave differently

**Implementation effort:** Medium (1-2 hours)

**Example structure:**
```javascript
// tests/browser/shift-form.test.js
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { JSDOM } from 'jsdom';

describe('Shift Form', () => {
    let dom, window, document, localStorage;
    
    beforeEach(() => {
        dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
        window = dom.window;
        document = window.document;
        localStorage = new LocalStoragePolyfill();
    });
    
    test('saves a new shift', async () => {
        // Load app
        await loadApp(document, localStorage);
        
        // Interact
        document.getElementById('open-new-shift').click();
        document.getElementById('shift-date').value = '2026-10-20';
        // ... fill form
        
        // Assert
        expect(localStorage.getItem('shift-ledger-shifts-v1')).toContain('2026-10-20');
    });
});
```

---

### Option B: Vitest + Real Browser (Hybrid) ⭐⭐

**What it is:**
Vitest with Playwright/Puppeteer for real browser tests only where needed

**Pros:**
- ✅ **Best of both** - Fast jsdom tests + real browser for critical workflows
- ✅ **Still parallelizable** - 95% of tests run in jsdom, only 5% need browser
- ✅ **Maximum coverage** - Can test real browser behavior when needed
- ✅ **Fast iteration** - Most development with jsdom, regression tests with browser
- ✅ **Reasonable cost** - 20-30 seconds for full suite

**Cons:**
- ⚠️ Two test environments to maintain
- ⚠️ Slightly more complex setup

**Implementation effort:** Medium-High (2-3 hours)

**Test split strategy:**
- **jsdom tests (90%)** - Form state, calculation logic, storage operations
- **Browser tests (10%)** - Service worker, offline mode, real storage quota, actual rendering

---

### Option C: Upgrade Playwright (Current Approach++)

**What it is:**
Keep browser-based testing but optimize the harness

**Pros:**
- ✅ Minimal refactoring
- ✅ Closest to current approach
- ✅ Real browser guarantees
- ✅ No behavior divergence

**Cons:**
- ❌ Still slow (20-40 seconds)
- ❌ Can't parallelize
- ❌ Won't solve "clunkiness"
- ❌ Playwright complexity

**Implementation effort:** Low (1 hour)

---

## Recommended Path: Option A (Vitest + jsdom)

### Why Vitest?

1. **Purpose-built for modern testing**
   - Made by Vue team, used by massive projects
   - Drop-in Vitest replacement
   - Zero config (almost)

2. **Perfect for your use case**
   - Your app has no real browser dependencies
   - localStorage can be mocked
   - DOM interactions are straightforward
   - Service worker can be stubbed

3. **Developer experience**
   - Watch mode watches file changes
   - Instant feedback (< 1 second reruns)
   - Better error messages
   - Can use `describe.only`, `test.only` for focus

4. **Performance**
   - 180 Node tests: 15 seconds
   - 274 browser tests with jsdom: estimate 5-10 seconds
   - Total: **20-25 seconds** vs current 35-50 seconds
   - **But** can run in parallel, so realistic: **10-15 seconds**

### Migration Path

**Phase 1: Setup** (30 min)
- Install vitest, jsdom, happy-dom (or @testing-library/dom)
- Create vitest.config.ts
- Create test utilities for app setup

**Phase 2: Migrate** (2-3 hours)
- Migrate one test file (e.g., shift-form.test.js)
- Update assertions from custom to vitest
- Update harness to use jsdom helpers
- Establish patterns for other tests

**Phase 3: Rollout** (1-2 hours)
- Migrate remaining browser test files
- Delete old harness code
- Update CI/CD configuration
- Verify all tests pass

**Phase 4: Polish** (30 min)
- Add watch mode script
- Add coverage reporting
- Document new test patterns

---

## Comparison: Before vs After

### Current (Custom iframe harness)

```javascript
// tests/settings.test.js
test("restores a valid backup", () => withApp({
    shifts: [makeShift({ job: "Bar" })]
}, async (app) => {
    const payload = JSON.stringify({ shifts: [...] });
    const transfer = new win.DataTransfer();
    transfer.items.add(new win.File([payload], "backup.json"));
    app.element("#backup-file").files = transfer.files;
    app.fire(app.element("#backup-file"), "change");
    
    for (let attempt = 0; attempt < 100; attempt++) {
        const status = app.element("#form-status").textContent;
        if (status !== "" && status !== "Restoring...") break;
        await new Promise(r => win.setTimeout(r, 10));
    }
    
    expect(app.savedShifts()).toHaveLength(1);
}));
```

**Problems:**
- Polling loops
- iframe indirection
- Custom assertions
- Lots of setup/teardown overhead

### Modernized (Vitest + jsdom)

```javascript
// tests/browser/backup.test.js
import { describe, test, expect, beforeEach } from 'vitest';
import { createAppDOM, getStorageData } from '../test-utils';

describe('Backup restore', () => {
    let app, localStorage;
    
    beforeEach(() => {
        ({ app, localStorage } = createAppDOM());
        app.loadShifts([{ id: 1, job: "Bar", ... }]);
    });
    
    test('restores a valid backup', async () => {
        const backup = JSON.stringify({ 
            shifts: [{ id: 2, job: "Host", ... }]
        });
        
        // Simple file input simulation
        const file = new File([backup], "backup.json");
        await app.restoreBackup(file);
        
        // Direct assertions
        expect(getStorageData(localStorage).shifts).toHaveLength(1);
        expect(app.getStatusMessage()).toContain("Restored");
    });
});
```

**Benefits:**
- Clear, readable flow
- No polling
- Direct assertions
- Faster execution
- Parallel-safe

---

## Technical Details

### Setup Example (vitest.config.ts)

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./tests/setup.ts'],
        include: ['tests/browser/**/*.test.js'],
        exclude: ['node_modules', 'tests/*.node.test.js'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html'],
            include: ['assets/js/**/*.js'],
            exclude: ['assets/js/app-version.js']
        }
    }
});
```

### localStorage Polyfill

```javascript
// tests/test-utils.ts
export class LocalStoragePolyfill {
    constructor() {
        this.data = {};
    }
    
    getItem(key) { return this.data[key] || null; }
    setItem(key, value) { this.data[key] = String(value); }
    removeItem(key) { delete this.data[key]; }
    clear() { this.data = {}; }
    get length() { return Object.keys(this.data).length; }
}

export function createAppDOM() {
    const dom = new JSDOM(htmlString, { url: 'http://localhost' });
    const localStorage = new LocalStoragePolyfill();
    
    // Inject app scripts into jsdom
    const script = dom.window.document.createElement('script');
    // ... load app modules
    
    return {
        window: dom.window,
        document: dom.window.document,
        localStorage,
        app: new AppInterface(dom.window, localStorage)
    };
}
```

---

## Decision Matrix

| Factor | Option A (Vitest) | Option B (Hybrid) | Option C (Upgrade) |
|--------|-------------------|-------------------|-------------------|
| Speed | ⭐⭐⭐⭐⭐ Fast | ⭐⭐⭐⭐ Medium | ⭐⭐ Slow |
| Parallelizable | ⭐⭐⭐⭐⭐ Yes | ⭐⭐⭐⭐ Mostly | ❌ No |
| Developer UX | ⭐⭐⭐⭐⭐ Excellent | ⭐⭐⭐⭐ Good | ⭐⭐ Clunky |
| Real browser | ❌ No | ⭐⭐⭐ Limited | ⭐⭐⭐⭐⭐ Full |
| Effort | ⭐⭐⭐ Medium | ⭐⭐⭐⭐ High | ⭐ Low |
| Maintenance | ⭐⭐⭐⭐⭐ Low | ⭐⭐⭐⭐ Medium | ⭐⭐ High |

---

## My Recommendation

**Start with Option A (Vitest + jsdom)**

**Reasoning:**
1. Your app is PWA but doesn't require browser-specific behavior for most tests
2. 95% of tests are about form state, storage, and calculations (jsdom is perfect)
3. 5% of tests (offline, service worker) can stay as Node mocks for now
4. Fast feedback loop improves developer productivity significantly
5. Can always add Option B (hybrid) later if needed

**Phased approach:**
- **Week 1**: Migrate ~50 tests to verify vitest setup works
- **Week 2**: Migrate remaining tests (should be faster with patterns established)
- **Week 3**: Polish and document new patterns

**Expected outcome:**
- ✅ Tests run in 10-15 seconds (vs 30-50 now)
- ✅ Can parallelize (8-16 test workers)
- ✅ Better DX (watch mode, clearer errors)
- ✅ Maintainable codebase (standard patterns)

---

## Questions to Consider

Before starting, would you want to:

1. **Keep all 274 browser tests?** Or prioritize and reduce to ~150 high-value tests?
2. **Keep service worker tests?** (These are harder in jsdom, might skip or mock)
3. **Coverage reporting?** Worth setting up?
4. **TypeScript?** Worth migrating test files to .ts?
5. **Keep Node tests?** (Definitely yes - they're fast and comprehensive)

