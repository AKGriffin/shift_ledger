# Developer Quick Reference: Documentation

**TL;DR**: Keep docs updated as you code. Small frequent updates, not post-mortems.

---

## The Documentation Path

```
README.md                          ← User/contributor entry point
  ↓ See v1.0 status and links
V1_LAUNCH_SUMMARY.md              ← High-level vision & success criteria
  ↓ For detailed implementation
V1_IMPLEMENTATION_PLAN.md         ← Phase breakdown & deliverables
  ↓ For deep-dives on specific topics
docs/ARCHITECTURE.md              ← System design
docs/STATE_MANAGEMENT.md          ← Store patterns
docs/STORAGE_LAYER.md             ← Persistence design
docs/DATA_MODELS.md               ← Schemas & validation
  ↓ For implementation details
Code + Comments + Tests           ← Source of truth
```

---

## Per-Phase Checklist

### Starting a Phase
- [ ] Read phase objectives in V1_IMPLEMENTATION_PLAN.md
- [ ] Read deliverables list
- [ ] Review testing strategy
- [ ] Understand verification checklist
- [ ] Create related docs if needed (e.g., architecture doc for state store)

### During Development
```javascript
// Comment complex logic
/**
 * Merge incoming shift data with existing reports.
 * 
 * Important: Preserves historical role capability flags
 * even if role capabilities change later.
 * 
 * @param {Shift} existingShift - Current saved shift
 * @param {Shift} incomingShift - Updated shift data
 * @returns {Shift} Merged shift with preserved history
 */
function mergeShifts(existingShift, incomingShift) {
  // ...
}
```

### After Each Commit
```bash
# Good commit message pattern
git commit -m "Phase N: Add [feature]

[What changed - 2-3 lines of substance]

Tests:
- Added X new tests
- All existing tests passing
- 0 regressions

Documentation:
- Updated V1_IMPLEMENTATION_PLAN.md (phase progress)
- Added [new doc] if architectural change

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### End of Phase
```bash
# 1. Verify completion
node --test tests/*.node.test.js  # All pass? ✓

# 2. Update main docs
# - V1_IMPLEMENTATION_PLAN.md: Mark phase ✅ COMPLETE
# - V1_LAUNCH_SUMMARY.md: Update "Next Phase" section
# - README.md: Update status if needed

# 3. Create phase summary (if significant)
# README_PHASE_N.md or SESSION_SUMMARY.md

# 4. Commit
git add README.md ROADMAP.md V1_*.md docs/*
git commit -m "Phase N complete: [Name]

[Summary of what was built]

Tests: [count] total
Documentation updated: [files]"
```

---

## File Update Guide

### V1_IMPLEMENTATION_PLAN.md
**When to update**: After each phase  
**What to change**:
```markdown
# Before (In Progress)
| **1** | Centralized state store + storage layer | 2-3 days | ⏳ **In Progress** |

# After (Complete)
| **1** | Centralized state store + storage layer | 2-3 days | ✅ **COMPLETE** |

# Also update the phase itself:
## Phase 1: Centralized State Store + Storage Layer

### Status: ✅ COMPLETE
- Completed: 2026-12-05
- Tests: 20 new tests added, all passing
- Deliverables: [list what was built]
```

### V1_LAUNCH_SUMMARY.md
**When to update**: After each phase  
**What to change**:
```markdown
# Before
**Next Phase**: 1 (Centralized State Store)  
**Start Date**: Now  

# After
**Current Phase**: 1 ✅ Complete  
**Next Phase**: 2 (Data Models + Calculators)  
**Timeline Phase 1**: 2026-12-05 (3 days)
**Timeline Phase 2**: Estimated 2026-12-07 (2 days)
```

### README.md
**When to update**: After major milestone or when status changes  
**What to change**:
```markdown
# Before
## Project direction & current work

**Current Status**: v1.0 Redesign in Progress

# After
## Project direction & current work

**Current Status**: v1.0 Redesign - Phase 2 in Progress  
Phase 1 (State Store) ✅ Complete  
See [V1_LAUNCH_SUMMARY.md](./V1_LAUNCH_SUMMARY.md) for details.
```

### ROADMAP.md
**When to update**: As scope/priorities change  
**What to change**:
```markdown
# If scope changes
❌ Feature X (Defer to v1.1+)
   → Reason: [Why we deferred it]

✅ Feature Y (Added to v1.0)
   → Reason: [Why it's core value]
```

---

## Documentation Commands

```bash
# Check all doc files exist
ls -la *.md                           # Main docs
ls -la docs/                          # Architecture docs
ls -la _archived/                     # Historical docs

# Find docs about a topic
grep -r "state store" *.md docs/      # Find all mentions
grep -r "migration" docs/             # Find data migration docs

# Check for broken links (manual)
grep -n "\[" *.md | grep "\](./"      # Find markdown links
# Then manually verify files exist

# View a specific doc
cat V1_IMPLEMENTATION_PLAN.md | head -100   # First 100 lines
cat DOCUMENTATION_MAINTENANCE.md | grep -A 5 "Phase Completion"
```

---

## Common Mistakes & Fixes

### ❌ Mistake: Forgot to update docs after phase
**Fix**: Update immediately (memory fresh, easy to remember)
```bash
# Just finished phase 1? Update docs right now.
# Don't wait until phase 2 starts.
# Update V1_IMPLEMENTATION_PLAN.md
# Update V1_LAUNCH_SUMMARY.md
# Commit with "Phase 1 complete" message
```

### ❌ Mistake: Documentation is out of sync with code
**Fix**: Review docs at start of each phase
```bash
# Kick off phase 2:
# 1. Read V1_IMPLEMENTATION_PLAN.md Phase 2 section
# 2. Check test list - do those tests exist?
# 3. Check deliverables - are those files in the plan?
# 4. If docs wrong, fix them before starting
```

### ❌ Mistake: Big vague commit message
**Fix**: Specific messages with documentation references
```bash
# Bad
git commit -m "Work on phase stuff"

# Good
git commit -m "Phase 2: Implement Shift model validation

- Added ShiftModel.validate() with comprehensive rules
- Added ReportModel and WorkplaceModel
- 12 new tests for validation edge cases
- Updated V1_IMPLEMENTATION_PLAN.md (Phase 2 progress)
- All 246 existing tests still passing

See V1_IMPLEMENTATION_PLAN.md Phase 2 for deliverables."
```

### ❌ Mistake: Too many small commits with vague messages
**Fix**: Squash related work into one commit with narrative
```bash
# Instead of:
git commit -m "Add validation"
git commit -m "Fix tests"
git commit -m "Update docs"

# Do:
git commit -m "Phase 2: Complete data models and validation

Implements:
- ShiftModel with validation and edge cases
- ReportModel with coverage rules
- WorkplaceModel with role management
- Comprehensive calculators (dashboard, paystub, periods)

Tests:
- 18 new tests added
- All 246 existing tests passing
- 0 regressions

Documentation:
- Updated V1_IMPLEMENTATION_PLAN.md Phase 2 (now ✅ COMPLETE)
- Created docs/DATA_MODELS.md with schema reference
- Created docs/CALCULATORS.md with algorithm docs"
```

---

## Writing Good Code Comments

### ✅ Good: Explains WHY, not WHAT
```javascript
// ✅ Good - explains the reasoning
// Preserve historical role capabilities even if role definition changes later.
// This ensures old shifts keep their original field visibility rules
// and reports maintain their historical coverage flags.
function preserveRoleCapabilities(shift, oldRole, newRole) {
  shift.roleCapabilities = oldRole.capabilities;
  return shift;
}

// ❌ Bad - just restates the code
// Set shift.roleCapabilities to oldRole.capabilities
shift.roleCapabilities = oldRole.capabilities;
```

### ✅ Good: Documents assumptions and contracts
```javascript
/**
 * Calculate paystub forecast from shifts in a pay period.
 * 
 * Assumptions:
 * - All shifts are in UTC (timezone handling done by caller)
 * - Pay period is complete (no partial weeks)
 * - Hourly wages set at workplace level (not per-shift)
 * 
 * Does NOT:
 * - Handle incomplete shifts (they're excluded from totals)
 * - Apply tax/deduction logic (that's in paystub import)
 * 
 * @param {Shift[]} shifts - Shifts in period
 * @param {PayPeriod} period - Period definition
 * @returns {Object} Forecast with hours, sales, tips totals
 */
function calculateForecast(shifts, period) {
  // ...
}
```

### ✅ Good: Documents edge cases
```javascript
// Edge case: If shift spans midnight, date is shift start date
// Example: Clock in 2026-11-30 22:00, clock out 2026-12-01 06:00
// → Stored under 2026-11-30 (start date, not end date)
// This is intentional for historical grouping
function normalizeOvernightShift(shift) {
  // ...
}
```

---

## Testing Documentation

### ✅ Good: Test file documents what it tests
```javascript
/**
 * tests/app-store.node.test.js
 * 
 * Tests the centralized AppStore implementation.
 * 
 * Coverage:
 * - State initialization and deep freezing
 * - Action dispatch and reducer execution
 * - Subscriber notifications
 * - Undo/redo history management
 * - Recursive dispatch prevention
 * - Listener error handling
 * 
 * Does NOT cover:
 * - Storage persistence (StorageAdapter tests)
 * - Action validation (each action type tests itself)
 * - Serialization (JSON.parse/stringify edge cases)
 */
```

### ✅ Good: Test describes edge case it covers
```javascript
test("shift in different timezone is stored with shift-start date, not local date", () => {
  // User in UTC-8 at 2026-11-30 22:00 local time
  // = 2026-12-01 06:00 UTC
  // But we store it under 2026-11-30 (shift start date)
  // This is intentional so shifts group by when they started, not when they ended
  
  const shift = {
    date: "2026-11-30",  // ← This date, even though clock-out is next day
    startTime: "22:00",
    endTime: "06:00",    // Next day
  };
  
  const result = calculateShiftDate(shift);
  expect(result).toBe("2026-11-30");
});
```

---

## Linking Between Docs

### ✅ Good: Specific, relative links
```markdown
See [Phase 1 details](./V1_IMPLEMENTATION_PLAN.md#phase-1-centralized-state-store--storage-layer) for deliverables.

For state management architecture, read [STATE_MANAGEMENT.md](./docs/STATE_MANAGEMENT.md).

The [DOCUMENTATION_MAINTENANCE.md](./DOCUMENTATION_MAINTENANCE.md) guide explains how to keep docs updated.
```

### ❌ Bad: Absolute URLs or vague links
```markdown
See https://github.com/AKGriffin/shift_ledger/blob/v1.0-refactor/V1_IMPLEMENTATION_PLAN.md
See the docs
See more details elsewhere
```

---

## Weekly Documentation Review

**Every Friday (5 minutes)**:
- [ ] Any docs become stale this week?
- [ ] Any broken links?
- [ ] Any conflicting information?
- [ ] Any TODOs added to code that should be in roadmap?

**Monthly Review (30 minutes)**:
- [ ] Read V1_IMPLEMENTATION_PLAN.md - still accurate?
- [ ] Read V1_LAUNCH_SUMMARY.md - still our goals?
- [ ] Check docs/ folder - anything obsolete?
- [ ] Check _archived/ - anything should come back?
- [ ] Update version/date stamps

---

## Pro Tips

1. **Link as you code**: Add links to relevant docs in your code comments
   ```javascript
   // See DOCUMENTATION_MAINTENANCE.md for why we preserve this
   shift.roleCapabilities = oldRole.capabilities;
   ```

2. **Title your commits after docs**: Makes it easy to find documentation
   ```bash
   git commit -m "Phase 1: State Store - add undo/redo support"
   # Easy to find with: git log | grep "Phase 1"
   ```

3. **Use dates for session summaries**: Makes timeline clear
   ```markdown
   # Session 2026-12-05: Phase 1 Complete
   Started: 2026-12-02
   Ended: 2026-12-05
   Duration: 3 days (est. 2-3 days) ✓
   ```

4. **Link docs in code review**: Point reviewers to relevant docs
   ```
   Great work! A few notes:
   - Please add JSDoc to public functions (see docs/CODE_STYLE.md)
   - This change affects storage contract (see docs/STORAGE_LAYER.md)
   - Add test for edge case (see test pattern in phase 1 tests)
   ```

5. **Keep a Changelog**: For user-facing changes
   ```markdown
   # Changelog
   
   ## v1.0 (2026-12-30)
   - Added paystubs feature (forecast vs actual)
   - Redesigned dashboard with modern minimalist aesthetic
   - Implemented centralized state store
   ```

---

**Remember**: Documentation is not overhead. It's the structure that lets teams scale.

Good docs = fast onboarding = fewer bugs = happy maintainers
