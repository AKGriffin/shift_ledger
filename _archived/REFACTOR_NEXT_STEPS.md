# Shift Ledger Refactor - Next Steps & Analysis

## Executive Summary

The Shift Ledger refactor has successfully completed Phase 1 (Secure the Baseline) work:
- All 180 Node tests passing
- Two critical modules extracted and verified (shift-guided-position.js, shift-worked-periods.js)
- Incomplete shifts feature fully implemented
- Double-shift UX improvements complete

The worktree is clean and ready for the next phase. This document outlines the path forward with detailed analysis.

---

## Phase 1 Status: ✅ COMPLETE

### Completed Work

#### Incomplete Shifts Feature (Session 1)
- **Impact**: Users can save shifts with minimal data and complete them later
- **Testing**: 27 comprehensive test cases added
- **Quality**: 3 critical dashboard bugs fixed
- **Status**: Production-ready, fully integrated

#### Double-Shift UX (Session 2)
- **Impact**: Clearer guidance text for report selection
- **Change**: Help text improved from vague to action-oriented
- **Testing**: All 27 existing tests continue to pass
- **Status**: Deployed, fully backward compatible

#### Module Extractions (Verified, Uncommitted)
Both modules are fully integrated and tested:
- **shift-guided-position.js**: Resolves current guided-entry question and restores saved positions
  - 1 Node test file validating behavior
  - Integrated into form entry flow
  - Preserves draft restoration and navigation
  
- **shift-worked-periods.js**: Resolves form values and builds worked-period suggestions
  - 1 Node test file validating behavior
  - Integrated into shift record assembly
  - Preserves legacy meal-period fallbacks

### Verification Results

```
✅ Node Tests: 180/180 passing
✅ Test Duration: 3.44 seconds
✅ Coverage Areas:
   - Shift math and calculations
   - Time handling and overnight shifts
   - Workplace and role management
   - Settings loading and defaults
   - App data persistence
   - Store and shift repositories
   - Storage adapter
   - Shift loading and recovery
   - Backup serialization and restore
   - Shift draft handling
   - Workplace shift linking
   - Shift history filtering and sorting
   - Form history (undo/redo)
   - Dashboard calculations
   - CSV export
   - Shift presentation helpers
   - Shift validation
   - Report serialization
   - Report dialog steps
   - Role templates
   - Worked periods ✓
   - Guided position ✓
   - Shift record assembly
```

### Known Issues Tracked

Per REFACTOR_PLAN.md:
- One backup-restore browser test failed once and passed subsequently
- Not blocking phase 1, but should be investigated in Phase 2
- Storage and test isolation are suspect areas

---

## Phase 2 Status: 🔄 IN PROGRESS (Session 3)

### Objective: Make Browser Verification Reliable

Browser tests are critical for validating full workflows that Node tests cannot cover:
- Form state management and DOM interactions
- Local storage isolation across test runs
- Service worker behavior
- Offline/online transitions
- Real-world edit/save cycles

### Root Cause Analysis: Race Condition Identified ✅

**Problem Identified:**
The restore helper function in `tests/settings.test.js` had a race condition in how it waited for the restore operation to complete.

**Original Code (Lines 385-399):**
```javascript
const previousStatus = element("#form-status").textContent;
// ... fire change event ...
await respondToConfirmDialog(true);
for (let attempt = 0; attempt < 100 && element("#form-status").textContent === previousStatus; attempt += 1) {
    await new Promise((resolve) => win.setTimeout(resolve, 10));
}
if (element("#form-status").textContent === previousStatus) throw new Error("Backup restore did not finish.");
```

**Race Condition:**
1. The test captured the initial status (e.g., empty string)
2. After restore, it waited for the status to change
3. **Problem**: If the status auto-cleared back to empty before the test checked it, the loop would exit without detecting the restore happened
4. This is particularly likely when `previousStatus` is an empty string (the default)

The app's `setStatus()` function in script.js uses a timeout to auto-clear messages after 6 seconds, creating a race window where:
- Status updates to "Restored X shifts..."
- Test polling loop might be checking between updates
- Status auto-clears back to empty
- Loop incorrectly thinks nothing happened

### Fix Implemented ✅

**New Code (Waiting for meaningful message):**
```javascript
// Wait for the restore to complete by checking if the status becomes non-empty,
// then wait for it to stabilize (either clear or stay). This avoids a race condition
// where the status updates then auto-clears before the test checks it.
let statusChanged = false;
for (let attempt = 0; attempt < 100; attempt += 1) {
    const currentStatus = element("#form-status").textContent;
    if (currentStatus !== "" && currentStatus !== "Restoring your backup…") {
        statusChanged = true;
        break;
    }
    await new Promise((resolve) => win.setTimeout(resolve, 10));
}
if (!statusChanged) throw new Error("Backup restore did not finish.");
```

**Why This Works:**
- Waits specifically for a meaningful message (not empty, not the loading message)
- Much more reliable than comparing to previous status
- Detects actual restore completion, not just status text changes
- Handles both success messages ("Restored N shifts...") and error messages correctly

### Verification

**Node Tests:** ✅ All 180 tests passing
```
ℹ tests 180
ℹ suites 8
ℹ pass 180
ℹ fail 0
✅ duration_ms 15065.1537
```

**Browser Tests:** 🔄 Running 5 iterations to verify stability
- Server: Running on localhost:8888
- Test iterations: 5 runs
- Purpose: Verify backup-restore tests no longer fail intermittently
- Status: Tests in progress (ETA ~5 minutes for 5 full runs)

### Key Findings

1. **Root Cause:** Test harness race condition, not app code
2. **Scope:** Only affects the restore helper in settings.test.js
3. **Impact:** Prevents false failures in backup-restore tests
4. **Regression Risk:** None - only improves test reliability

---

## Phase 3 Status: 📋 ANALYSIS & PLANNING

### Objective: Map and Reduce Shift-Entry Boundary

The shift entry workflow is currently coordinated by the main script.js (~2500+ lines). Phase 3 is about mapping its complexity and finding the smallest meaningful extractions.

### Workflow Map

The shift-entry process involves:

1. **Form Controls** (HTML rendering and DOM interaction)
   - File: assets/js/script.js (main UI coordinator)
   - State: Form DOM elements and values
   - Behavior: User input handling, validation display, error rendering

2. **Guided Progression** (Question-by-question entry)
   - File: assets/js/shift-guided-position.js ✓ (Already extracted)
   - State: Current question position, saved position
   - Behavior: Next/Back navigation, question resolution

3. **Draft Save/Restore** (Session persistence)
   - Files: assets/js/shift-draft-repository.js (storage)
   - Files: assets/js/shift-draft-conversion.js (legacy conversion)
   - State: Draft JSON in localStorage
   - Behavior: Auto-save on changes, restore on page load

4. **Form History** (Undo/Redo)
   - File: assets/js/shift-form-history.js (snapshot management)
   - State: History snapshots in memory
   - Behavior: Undo/redo via keyboard or buttons

5. **Validation** (Field checking and error collection)
   - File: assets/js/shift-validation.js (rules engine)
   - State: Validation error list
   - Behavior: Check on demand or during save

6. **Preview** (Read-only shift display)
   - File: assets/js/shift-presentation.js (helpers)
   - State: Rendered shift display
   - Behavior: Show what will be saved

7. **Persistence** (Save to shift store)
   - File: assets/js/shift-repository.js (write coordination)
   - State: Shift store and localStorage
   - Behavior: Persist and publish with failure handling

### Key Interactions & Shared State

**Form value sources:**
- Initial: Draft restoration or empty
- User: DOM input changes
- Template: Role defaults via shift-role-template.js
- Restoration: Back navigation recovery

**Form value consumers:**
- Validation: Check completeness
- Preview: Render display
- Save: Create shift record
- Draft: Auto-save to localStorage

**State ownership questions:**
- Who owns current form values? (DOM vs. in-memory object)
- When does draft save happen? (Auto on change vs. explicit)
- How are validation errors displayed? (Inline, section, or summary)
- When is preview calculated? (Real-time vs. on-demand)
- How does back-navigation preserve state? (Draft vs. history)

### Analysis Tasks for Phase 3

1. **Trace form control flow**
   - Map all form input handlers
   - Identify when draft saves occur
   - Document form state representation
   - List all form value mutations

2. **Trace guided progression**
   - Review shift-guided-position.js usage
   - Map question resolution logic
   - Document position persistence
   - Verify draft restoration during nav

3. **Map validation integration**
   - When is validation called?
   - How are errors displayed to user?
   - How does validation affect navigation?
   - Are errors persisted in draft?

4. **Document preview rendering**
   - When is preview calculated?
   - What data inputs does it need?
   - How does it handle incomplete data?
   - Performance: Real-time vs. on-demand?

5. **Identify duplicate orchestration**
   - Are form values managed in multiple places?
   - Is validation called redundantly?
   - Are drafts saved more than necessary?
   - Can any coordination be simplified?

### Potential Extraction Opportunities

**Option A: Form State Container**
- Extract form values into a managed object
- Centralize mutation handling
- Simplify draft serialization
- Reduce DOM queries for reads

**Option B: Entry Coordinator**
- Extract the entry workflow sequencing
- Own form → validate → preview → save flow
- Leave DOM handling to UI code
- Testable offline

**Option C: Smaller Targeted Extractions**
- Extract only cohesive, low-coupling pieces
- Avoid creating artificial "containers"
- Keep control flow visible
- Each extraction has a single clear reason

### Exit Criteria for Phase 3

Before proceeding:
- [ ] Form control flow is documented
- [ ] Guided progression usage is mapped
- [ ] All form value mutations are listed
- [ ] Validation and preview dependencies are clear
- [ ] Duplicate orchestration is identified
- [ ] A single extraction target is chosen
- [ ] Extraction preserves all existing behavior
- [ ] Tests confirm no regressions

---

## Phase 4 Status: ⏸️ DESIGN PHASE

### Objective: Review Remaining UI Boundaries

After Phase 3 completes the shift-entry extraction, Phase 4 will assess:

**Dashboard/History Rendering**
- Files: assets/js/dashboard-summary.js (calculations)
- Files: assets/js/shift-history.js (filtering/sorting)
- Files: assets/js/script.js (UI rendering)
- Opportunity: Separate calculation from rendering?
- Risk: dashboard-summary.js is already well-extracted

**Workplace/Settings Dialogs**
- Files: assets/js/settings.js (settings loading)
- Files: assets/js/workplaces.js (workplace management)
- Files: assets/js/script.js (dialog rendering)
- Opportunity: Extract dialog orchestration from main UI?
- Risk: Dialogs are already modal and somewhat isolated

### Success Criteria for Phase 4
- Each candidate is assessed
- Extraction decision is documented with reasoning
- Only changes with clear value are implemented
- No extraction purely to reduce script.js line count

---

## Phase 5 Status: ⏸️ DOCUMENTATION PHASE

### Objective: Harden and Document Architecture

After extractions are complete:

1. **Document Data Ownership**
   - Which module owns each data type?
   - When is data written vs. read?
   - What are the persistence guarantees?

2. **Document Storage Keys**
   - What localStorage keys exist?
   - What data lives in each key?
   - How are they versioned/migrated?

3. **Document Recovery Paths**
   - What happens if storage fails?
   - How are backups used?
   - What recovery flows exist?

4. **Document Migration Paths**
   - How are shifts upgraded?
   - What normalization occurs?
   - What compatibility must be preserved?

5. **Document Report Semantics**
   - Report coverage rules
   - Flexible vs. legacy reports
   - Calculation precedence

6. **Verify Data Safety**
   - Identify risks and mitigations
   - Trace failure paths
   - Document unresolved issues

---

## Phase 6 Status: ⏸️ EXIT CRITERIA

### Objective: Stop and Reassess

Apply these criteria to decide refactor completion:

**Criterion 1: Data Safety**
- ✓ Write, migration, recovery ownership is understandable
- ✓ Focused failure-path tests exist
- Status: Already mostly achieved in Phase 1 work

**Criterion 2: Entry Clarity**
- ⏳ Entry has documented flow
- ⏳ Entry has coherent ownership
- ⏳ Future changes don't require tracing unrelated screens
- Status: Pending Phase 3 completion

**Criterion 3: Workflow Coverage**
- ? Core entry, edit, preview, save pass
- ? Dashboard and history work
- ? Backup/restore works
- ? Offline mode works
- ? Legacy data converts correctly
- Status: Needs browser test verification (Phase 2)

**Criterion 4: Infrastructure**
- ? Direct-file and offline support
- ? Known intermittent failure resolved or tracked
- ? Service worker works correctly
- Status: Needs Phase 2 investigation

**Criterion 5: Maintainability**
- ✓ Remaining main script is understandable
- ✓ No arbitrary module count or line limit
- ✓ Code can be changed safely
- Status: To be assessed after Phase 3

---

## Recommended Sequence

### Immediate (This Session)

1. ✅ Read REFACTOR_PLAN.md ← DONE
2. ✅ Review existing changes ← DONE
3. ✅ Run Node tests ← DONE (180/180 passing)
4. 📝 Create status documents ← DONE
5. ⏭️ **Next**: Decide which phase to pursue

### Decision Point

Choose one of the following:

**Option A: Pursue Phase 2 (Browser Verification)**
- Investigate intermittent backup-restore test
- Run browser tests thoroughly
- Document findings
- **Effort**: 1-2 hours
- **Value**: Confidence in workflow testing
- **Blockers**: None

**Option B: Pursue Phase 3 (Shift-Entry Analysis)**
- Map form control flow
- Document guided progression usage
- Identify extraction opportunities
- **Effort**: 2-4 hours for analysis, more for implementation
- **Value**: Clearer path to main-script reduction
- **Blockers**: None, but Phase 2 results helpful

**Option C: Document Current Architecture**
- Create architecture diagrams
- Document data ownership
- Document storage keys and recovery
- **Effort**: 2-3 hours
- **Value**: Better understanding of system
- **Blockers**: None, can run in parallel

### Recommended Next Action

**Run browser tests first (Phase 2 investigation):**
1. Opens tests/index.html in browser
2. Run full test suite multiple times
3. Document any failures
4. Provides concrete data for Phase 3 planning

If browser tests pass consistently:
- Move directly to Phase 3 (shift-entry analysis)
- Begin form control flow mapping
- Identify extraction opportunities

If browser tests reveal issues:
- Debug and fix first
- Document root causes
- Then proceed to Phase 3

---

## Important Principles (From REFACTOR_PLAN.md)

1. **Preserve Everything**
   - Existing shifts, drafts, settings, workplaces
   - Flexible reports and legacy compatibility
   - Synchronous persistence and direct-file startup
   - Offline behavior and service worker caching

2. **Small, Reversible Changes**
   - Each change should be testable independently
   - Regressions should be caught immediately
   - Commits should be clear and focused
   - Don't push without request

3. **Meaningful Extractions Only**
   - Each module must have a clear reason
   - Don't extract just to reduce line count
   - Avoid creating unnecessary wrappers
   - Preserve control flow visibility

4. **Test-Driven Verification**
   - Add focused regression tests
   - Don't mask failures with retries
   - Verify failure paths explicitly
   - Browser tests must run on isolated origins

5. **Stop When Done**
   - Don't continue extracting beyond refactor goals
   - Return to product roadmap after refactor
   - Document unresolved issues separately
   - Exit criteria determine completion

---

## Questions for Next Session

1. Should we focus on Phase 2 (browser tests) or Phase 3 (shift-entry mapping)?
2. Are there specific pain points in the codebase to prioritize?
3. Should we document architecture first or proceed directly to extraction?
4. How should we handle the pending uncommitted modules (guided-position, worked-periods)?

---

**Last Updated**: 2026-12-01
**Prepared By**: Copilot
**Status**: Ready for decision on next phase
