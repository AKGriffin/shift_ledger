# Baseline Test Results - 2026-12-02

**Workstream A: Baseline, verification and data safety**

**Status:** ✓ Node and browser baselines recorded; Vitest migration remains incomplete

## Current Verification Addendum

The original Workstream A baseline below is historical. The current Node suite passes **250 tests** (18 suites, 0 failures), and the browser runner passes **287/287 tests** in a real browser on an isolated localhost origin. The current coordinator scope and remaining app-owned behavior are documented in [COORDINATOR-INTEGRATION-PLAN.md](./COORDINATOR-INTEGRATION-PLAN.md).

On a fresh origin, a controlled v174 service worker cached the app shell and an offline reload succeeded without page errors. Direct-file startup also loaded without page errors. Updating an already-installed older worker was not separately exercised.

`npm test` currently runs Vitest 5.1.2 against 11 browser test files, but reports **11 failed suites and no registered tests** (`No test suite found in file`). Those files import the project's custom `describe`/`test` functions from `tests/assert.js`, not Vitest's APIs. Vitest executes their import-time code but does not recognize their cases as tests.

The Vitest setup is a scaffold, not a completed replacement: `layout.vitest.example.js` is excluded by the current `*.test.js` include pattern, and the actual browser tests still run through `tests/index.html` and `tests/run-tests.js`. The existing browser harness uses real iframes, app scripts, and browser behavior; a jsdom config alone does not migrate those tests.

## Node.js Test Suite (node --test runner)

**Command:**
```bash
node --test tests/*.node.test.js
```

**Results:**
- ✓ **250 tests passing** (current suite; original baseline was 246 before coordinator test work)
- 0 failures
- 0 cancelled/skipped/todo
- **Duration:** ~6.5 seconds (latest full run)
- **18 test suites** organized hierarchically

**Test Coverage by Module:**

| Module | Tests | Status | Notes |
|--------|-------|--------|-------|
| app-data | 4 | ✓ | Settings and workplace persistence |
| backup | 9 | ✓ | Backup serialization and restoration |
| dashboard-summary | 3 | ✓ | Dashboard calculations |
| shift-dashboard-coordinator | 25 | ✓ | Dashboard rendering and preferences |
| shift-draft-conversion | 4 | ✓ | Draft legacy compatibility |
| shift-draft-repository | 3 | ✓ | Draft persistence |
| shift-entry-coordinator | 39 | ✓ | Production module tests; current live guided-flow integration verified |
| shift-form-history | 6 | ✓ | Form undo/redo tracking |
| shift-guided-position | 6 | ✓ | Guided mode positioning |
| shift-history | 3 | ✓ | Shift filtering and sorting |
| shift-loading | 7 | ✓ | Shift loading and recovery |
| shift-math | 29 | ✓ | Financial calculations and report inference |
| shift-presentation | 2 | ✓ | Shift display and presentation |
| shift-record | 10 | ✓ | Shift record building |
| shift-report-serialization | 2 | ✓ | Report CSV export |
| shift-report-steps | 11 | ✓ | Report entry validation |
| shift-repository | 5 | ✓ | Shift persistence and undo/redo |
| shift-validation | 6 | ✓ | Shift validation logic |
| shift-worked-periods | 3 | ✓ | Worked period handling |
| storage-adapter | 10 | ✓ | Storage adapter and async coordination |
| store | 17 | ✓ | Store snapshots, dispatch, and persistence |
| workplace-shift-linking | 2 | ✓ | Workplace-shift associations |
| workplaces | 16 | ✓ | Workplace data module |

## Browser Test Suite (Custom HTML runner)

**Located:** `tests/run-tests.js`, `tests/assert.js`

**Key Finding:** The browser tests still use a **custom HTML-based test runner**. Vitest has not replaced it; migrating requires adapting test registration and preserving real-browser behavior.

**Test Files Identified:**
- layout.test.js (Branding, accessibility, mobile nav, layout)
- shift-form.test.js (Validation, guided/manual entry, saving, editing)
- guided-entry.test.js (Guided flow, reports, draft restoration)
- shift-drafts.test.js (Unfinished drafts)
- incomplete-shifts.test.js (Incomplete shift handling)
- double-shifts.test.js (Double report coverage, legacy migration)
- history.test.js (Dashboard summaries, previous shifts)
- settings.test.js (Settings page, CSV export, customization)
- workplaces.test.js (Workplace setup, management, shifts)
- pwa.test.js (PWA updates)
- store-compatibility.test.js (Store compatibility)

**Browser Test Harness:**
- Custom `describe()` and `test()` functions in `tests/assert.js`
- Runner: `tests/run-tests.js`, loaded by `tests/index.html`
- Uses `app-harness.js` to exercise the app in browser iframes
- **Original baseline:** 282/282 pass in a real browser; the current result is 287/287 (see the addendum above)
- `npm test` attempts the files under Vitest but registers zero tests and fails 11 suites

**Status:** Original baseline recorded: 282/282 pass using the manual/local browser runner

## Entry Coordinator Integration Status

The live app uses the production coordinator for guided mode, current step position, navigation, and progression updates. Browser tests exercise the integrated flow; the app retains its specialized validation, preview/review, auto-advance, and draft behavior.

The live integration is verified by the current browser run. A separate future task can redesign the entry experience.

## Identified Issues / Follow-up

1. ✓ **Node tests working** - 250 passing
2. ✓ **Browser integration verified** - 287 passing
3. ⚠️ **Vitest migration incomplete** - `npm test` registers no browser tests
4. ⚠️ **Shift-entry UX refactor remains future work** - this integration does not redesign the entry form
5. ✓ **Confirmation race reproduced and fixed** - a delayed close event could cancel the next restore confirmation. Deterministic browser tests cover consecutive prompts, overlapping requests, and failed restore followed by immediate retry.

## Test Infrastructure Notes

**Vitest Configuration:**
- `npm test` uses `vitest.config.js` (`jsdom`) and includes the custom-framework browser files, which are not Vitest suites.
- `vitest.node.config.js` is separate; the Node suites currently use Node's native `node:test` runner.
- The actual browser suite runs through the HTML test runner and has a verified baseline.

**Recommended Commands:**
```bash
# Node.js tests
node --test tests/*.node.test.js

# Browser tests: start this server from the project root, then open the URL in a browser
python -m http.server 8765 --bind 127.0.0.1
# http://127.0.0.1:8765/tests/
```

## Next Steps

- [ ] Decide whether to migrate the browser suite to Vitest Browser Mode or retain the working HTML runner.
- [ ] Reconcile coordinator navigation with live guided-entry behavior before integration.
- [ ] Verify save/retry, draft restoration, backup/restore, and offline behavior in the browser.
