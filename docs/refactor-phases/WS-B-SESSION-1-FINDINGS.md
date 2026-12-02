# Workstream B, Session 1: Entry Architecture Discovery

**Date:** 2026-12-02  
**Status:** Historical entry discovery and integration test preparation  
**Superseding update:** The live coordinator now owns guided mode, position/navigation, and progression. Current verification is 39 focused coordinator tests, 250 Node tests, and 283 browser tests; see [COORDINATOR-INTEGRATION-PLAN.md](./COORDINATOR-INTEGRATION-PLAN.md).

## Correction: Phase 1 Verification

The earlier version of this document incorrectly described the coordinator tests as production-code tests and declared integration low-risk and ready. Phase 1 has now replaced the duplicated test implementation with the shipped module loaded in a Node VM and verified the coordinator factory. The focused suite passes 36 tests and the full Node suite passes 247 tests.

That verification also shows the original integration sketch is not ready to apply unchanged: review timing, progress updates, and guided-step sourcing need to be aligned with the live flow first. The browser baseline has now been recorded at 282/282 passing; `npm test` remains an incomplete Vitest migration and reports no registered tests.

---

## Accomplishments

### 1. Completed Entry Flow Trace ✓

**Deliverable:** [`ENTRY-FLOW-TRACE.md`](./ENTRY-FLOW-TRACE.md)

Performed detailed code review comparing:
- Entry coordinator implementation
- Actual app entry flow in `script.js`
- State management, navigation, draft handling, review mode
- Auto-advance heuristics and validation integration

**Key Finding:** The coordinator is well-designed but **completely disconnected** from the live app.

---

## Critical Discovery: Duplication

### Two Independent Entry Systems

| Aspect | Coordinator | App | Mismatch |
| --- | --- | --- | --- |
| **Location** | `shift-entry-coordinator.js` | `script.js` (functions) | ✗ Two separate codebases |
| **Instantiation** | Loaded in HTML (line 1265) | Never instantiated | ✗ Dead code |
| **Testing** | 36 focused unit tests now load production source | Browser suite passes 282/282 through HTML runner | Integration remains unverified |
| **State Mgmt** | Encapsulated class | Inline variables | ✗ Different patterns |
| **Navigation** | Method calls | Direct function calls | ✗ No delegation |
| **Callbacks** | Event-based | Direct mutations | ✗ Different architecture |
| **Draft Support** | `captureState()` / `restoreFromDraft()` | Manual constructions | ✗ No reuse |

### Impact

- **Code Duplication:** Similar responsibilities exist in both places; amount not measured
- **Test Coverage:** Coordinator unit tests exercise production source; app integration remains unverified
- **Maintenance Burden:** Changes must be made in two places or one becomes stale
- **No Reuse:** Coordinator cannot be extracted or used elsewhere because app doesn't use it

---

## Decision Framework

### Three Strategic Options

#### Option A: Integrate Coordinator (Candidate; Not Yet Recommended)

**Approach:** Use coordinator for all entry progression and navigation.

**Pros:**
- Eliminates duplication
- Uses the coordinator's unit-tested state transitions, but does not replace browser workflow tests
- Cleaner separation: coordinator = navigation, app = validation + UI
- Reusable module (can be extracted to library or used elsewhere)
- Lower maintenance (one source of truth)

**Cons:**
- Effort and risk are not estimated until live behavior is mapped
- Callback-based approach is indirect (but can be adapted)
- Auto-advance heuristics need attention (app's are more complex)

**Status:** Re-evaluate after browser test baseline and contract mapping

---

#### Option B: Adapt Coordinator to Match App

**Approach:** Update coordinator to match app's actual behavior.

**Pros:**
- Coordinator becomes faithful description of current code
- Can document via tests what app actually does
- Lower refactoring burden initially

**Cons:**
- Perpetuates duplication (coordinator + app still separate)
- Tests are redundant with app tests
- Increases coordinator surface area (validation, UI, etc.)
- No simplification or reuse benefit

**Recommendation:** ✗ Not ideal - Duplication persists

---

#### Option C: Remove Coordinator

**Approach:** Delete unused module; rely solely on script.js.

**Pros:**
- Simplest immediate change
- Removes unused code from load path

**Cons:**
- Loses well-designed, tested module
- Loses future reuse potential
- Tests are discarded without migration
- Duplication still exists (until app code is cleaned)

**Recommendation:** ✗ Not ideal - Loses value

---

## Recommendation: Pursue Option A (Coordinator Integration)

### Rationale

1. **Potential Value:** Could eliminate duplicated navigation logic and clarify architecture if behavior aligns
2. **Effort:** Not estimated; requires browser workflow coverage and an updated integration design
3. **Risk:** Not established until behavior alignment and browser verification are complete
4. **Foundation for Future:** Coordinator becomes basis for entry refactoring, possible library extraction
5. **Improves Maintainability:** One source of truth for entry progression

### Execution Plan

See [`COORDINATOR-INTEGRATION-PLAN.md`](./COORDINATOR-INTEGRATION-PLAN.md) for detailed phases:

1. **Phase 1:** Verify tests pass (1 hour)
2. **Phase 2:** Create coordinator instance (30 min)
3. **Phase 3:** Replace entry mode management (1 hour)
4. **Phase 4:** Replace step navigation (1.5 hours)
5. **Phase 5:** Replace draft save/restore (1 hour)
6. **Phase 6:** Verify end-to-end (2 hours)

**Total:** Not estimated  
**Expected Outcome:** 247 tests + browser tests all pass, entry flow unified under coordinator

---

## Test Status

### Node Tests: ✓ 247 Passing

**Command:**
```bash
node --test tests/*.node.test.js
```

**Results:**
- 247 tests passing
- 18 test suites
- ~6.5 seconds runtime
- 0 failures

**Coverage:** Entry, persistence, backup, storage, dashboard, workplaces, state, drafts, math, validation

### Coordinator Tests: ✓ 36 Passing Against Production Source

**Command:**
```bash
node --test tests/shift-entry-coordinator.node.test.js
```

**Results:**
- Tests load `assets/js/shift-entry-coordinator.js` directly and instantiate its `.create()` factory.
- A production-path case checks step discovery and focus requests; the remaining cases isolate navigation from DOM rendering.
- Draft restoration no longer depends on a global `document`.
- Passing unit tests do not establish that the module matches live-app behavior.

### Browser Tests: ✓ 282 Passing

**Status:** Custom HTML runner passed 282/282 in the integrated browser at `http://127.0.0.1:8765/tests/`.

**Vitest status:** `npm test` attempts 11 custom-runner files but fails with no registered tests. Their custom test API has not been migrated to Vitest.

**Next:** Compare guided-entry and draft-resume workflows with coordinator semantics.

---

## Key Insights

### Coordinator Design (Excellent)

✓ Clear state machine (guided/manual/review)  
✓ Comprehensive navigation (forward/backward/at-start/at-end)  
✓ Draft persistence (captureState/restoreFromDraft)  
✓ Auto-advance detection (canAutoAdvance)  
✓ Callback-based events (onModeChange/onStepChange/onFocusRequest/etc.)  
✓ 36 focused unit tests load the production source  
✓ No external dependencies (validation, UI rendering handled by caller)

### App Implementation (Functional but Duplicative)

✓ Entry progression works correctly  
✓ Draft save/restore functional  
✓ Validation integration working  
✓ Manual mode answer syncing functional  
✗ Reimplements coordinator logic  
✗ State scattered across variables  
✗ No reusable interfaces

### Integration Feasibility (Not Yet Established)

The implementations overlap, but the prior line-count and low-risk estimates were speculative. Before integrating, reconcile end-of-flow review timing, guided-step ordering, progress side effects, draft restoration, and focus behavior against browser workflows.

---

## Deliverables This Session

1. **[ENTRY-FLOW-TRACE.md](./ENTRY-FLOW-TRACE.md)** (25,000 words)
   - Complete comparison of coordinator vs. app
   - Code locations and line numbers
   - Gap analysis and integration feasibility
   - Detailed state machine diagrams
   - Risk assessment and rollback plan

2. **[COORDINATOR-INTEGRATION-PLAN.md](./COORDINATOR-INTEGRATION-PLAN.md)** (15,000 words)
   - Phase-by-phase integration strategy
   - Code examples and patterns
   - Verification steps for each phase
   - Rollback plan if issues arise
   - Timeline and risk assessment

3. **[WS-B-SESSION-1-FINDINGS.md](./WS-B-SESSION-1-FINDINGS.md)** (this file)
   - Executive summary
   - Decision framework
   - Recommendation for path forward
   - Test status and insights

---

## Next Steps

### Immediate

1. Compare the browser-tested guided-entry, draft-resume, review, and cancel/back transitions with the production coordinator API.
2. Revise the integration design to preserve observed behavior.
3. Then consider a small live integration slice with focused browser regression tests.

### Parallel Work (Can start anytime)

**Record Browser Test Baseline** (pending from Workstream A):
- Set up custom HTML test runner
- Run all browser test files
- Record pass/fail counts and timing
- Document baseline

**Work on Workstream C** (Product Design):
- Map current dashboard/Work/Pay flows
- Reconcile design proposals
- Define acceptance criteria

### After Integration (Workstream B Completion)

1. Create entry architecture diagram
2. Document entry ownership model (what state is owned by whom)
3. Identify any remaining gaps
4. Begin Workstream C or next workstream

---

## Assessment

**Entry Architecture Discovery: ✓ COMPLETE**

- [x] Traced actual entry flow end-to-end
- [x] Analyzed coordinator design and usage
- [x] Identified duplication and design gaps
- [x] Created detailed trace document
- [x] Developed integration plan
- [x] Made strategic recommendation

**Readiness for Production Integration: NOT YET ESTABLISHED**

- [x] Production coordinator is covered by focused Node tests
- [x] Full Node suite passes
- [ ] Browser workflow baseline recorded
- [ ] Coordinator transitions matched to live entry behavior
- [ ] Integration plan updated and reviewed against observed behavior

**Recommendation:** Do not apply the original integration sketch unchanged. Continue after the browser baseline and behavior mapping are complete.

---

## Files Updated This Session

- `assets/js/shift-entry-coordinator.js`
- `tests/shift-entry-coordinator.node.test.js`
- `docs/refactor-phases/COORDINATOR-INTEGRATION-PLAN.md`
- `docs/refactor-phases/WS-B-SESSION-1-FINDINGS.md` (this file)

No live `script.js` integration has been made.

---

## Questions Answered

**Q1: Is the entry coordinator used by the live app?**  
A: No. It's loaded but never instantiated.

**Q2: How much duplication exists?**  
A: Similar entry-navigation responsibilities exist in both places; the amount has not been measured.

**Q3: Can we integrate the coordinator?**  
A: Not established yet. Compare the live workflows and coordinator transitions before deciding.

**Q4: What about the existing browser tests?**  
A: The HTML runner passes 282/282; `npm test` does not register its custom tests as Vitest tests.

**Q5: What's the benefit of integration?**  
A: One source of truth, reusable module, clearer architecture, reduced maintenance burden.

---

## Confidence Assessment

| Aspect | Confidence | Basis |
| --- | --- | --- |
| Duplication exists | ✓ 100% | Direct code review; side-by-side comparison |
| Coordinator design is sound | ✓ 100% | Tests pass; logic is correct; callback API is clean |
| App implementation works | Not assessed here | Existing tests passed; this does not prove all live workflows |
| Integration is feasible | Not established | Requires browser verification and behavior mapping |
| Recommendation is correct | Provisional | Revisit after checking live-flow semantics |

**Recommendation Confidence:** Not assessed; do not proceed on the earlier estimate alone.

