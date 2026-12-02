# Workstream A: Next Steps for Baseline Verification

**Status:** Phase 2A exploration completed and documented. Returning focus to Workstream A per implementation plan.

**Current Baseline:** ✅ 250 Node tests passing, 287 browser tests passing (custom harness)

## Why Workstream A First?

Workstream A is the gating work. Per `V1_IMPLEMENTATION_PLAN.md`:

> **Gate:** Reproducible baseline and known gaps recorded; no unverified "zero regressions" claims. Blocking data-safety defects are resolved before changing affected persistence.

This means:
1. We need a reproducible, verified baseline before making changes
2. We need to document known gaps (e.g., Vitest migration incomplete)
3. We need confidence that changes won't regress critical workflows

## Current State

### ✅ What's Done
- Node test baseline recorded (250 passing)
- Browser test baseline recorded (287 passing in app-harness)
- Backup-restore race condition fixed and tested
- Storage architecture documented

### ⚠️ What Needs Verification

From the implementation plan, these workflows need verification:

1. **Save and Failure Paths**
   - [ ] Save shift (happy path)
   - [ ] Failed save and retry
   - [ ] Edit existing shift
   - [ ] Incomplete shifts
   - [ ] Draft handling (create, restore, convert to shift)

2. **Persistence and Recovery**
   - [ ] Backup/restore workflow
   - [ ] Rollback after failed restore
   - [ ] Migration and legacy format handling
   - [ ] Recovery from corrupt data

3. **Entry Workflows**
   - [ ] New shift entry (guided mode)
   - [ ] Manual edit mode
   - [ ] Form validation and error handling
   - [ ] Undo/redo functionality
   - [ ] Flexible reports (multiple reports per shift)

4. **Environment and Offline**
   - [ ] Direct-file startup (file:// protocol)
   - [ ] Service worker caching
   - [ ] Offline reload
   - [ ] PWA behavior

5. **Storage Architecture**
   - [ ] Verify all 6 primary storage keys documented
   - [ ] Write order and atomicity
   - [ ] Recovery boundaries
   - [ ] Data migration paths

### 📋 Specific Gaps from PHASE-STATUS.md

> Vitest migration is incomplete: `npm test` registers no tests because browser files use the custom test API.

**Implication:** We can verify browser workflows via the app-harness runner (working), but Vitest integration needs work. This is noted but not blocking.

## Recommended Next Session

### Priority 1: Reproduce Verification Results
Run the full test suite with exact commands and environments:

```bash
# Node tests (baseline)
node --test tests/*.node.test.js

# Browser tests (via app-harness)
npm run test:app-harness  # (if available)
# Or open http://127.0.0.1:8775/tests/ manually
```

Document:
- Exact Node version
- Exact browser/environment
- Test count and pass/fail
- Duration and performance notes

### Priority 2: Trace Critical Workflows
Pick 2-3 critical paths and trace them through the code:

1. **New shift entry → Save** (happy path)
   - Entry coordinator state management
   - Form persistence to draft storage
   - Shift save to repository
   - UI updates and confirmation

2. **Edit shift** (single change scenario)
   - Load existing shift
   - Modify one field
   - Save
   - Verify only changed data was written

3. **Backup and restore** (recovery path)
   - Trigger backup
   - Export data
   - Restore on a fresh page
   - Verify all shifts and settings restored

For each: Document code paths, test coverage, and any gaps.

### Priority 3: Document Known Limitations
Create a file listing:
- [ ] Vitest migration incomplete (browser tests not wired up)
- [ ] Any environment constraints (browsers, Node versions)
- [ ] Intentional design decisions (e.g., synchronous persistence)
- [ ] Edge cases not covered by tests (if any)

## Success Criteria

Workstream A is complete when:

1. ✅ Reproducible baseline with exact commands recorded
2. ✅ Known gaps and limitations documented
3. ✅ No unverified "zero regressions" claims
4. ✅ Critical workflows traced and tested
5. ✅ Ready to move to Workstream B with confidence

## Notes on Phase 2A Decision

**Why we deferred Phase 2A:**

- **Not a user pain point** - You don't find the multi-step dialog annoying
- **Undefined requirements** - You want "overall improved experience" but that needs holistic design
- **Better approach exists** - Workstream B asks for comprehensive entry-flow review before piecemeal improvements
- **Dependencies** - Phase 2A code changes should come after Workstream A verification, not before

**What we kept:**
- `docs/refactor-phases/PHASE-2A-DETAILED-PLAN.md` - Research and design exploration for future reference

**What we discarded:**
- Phase 2A code implementation
- Phase 2A test suite
- Version bump (reverted to v172)

This keeps the codebase clean and focused on the gating work (Workstream A).

---

**Next session:** Focus on Workstream A verification. This will give you confidence to make larger changes later.
