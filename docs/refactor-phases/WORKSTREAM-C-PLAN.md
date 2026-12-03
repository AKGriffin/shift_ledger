# Workstream C: Code Refactoring and Modularization Plan

**Purpose:** Execute prioritized refactoring recommendations from Workstream B

**Audience:** Development team, refactoring sprint planning

**Timeline:** 2-week sprint (5 working days per week)

**Status:** Starting Phase 1 today

---

## Workstream C Overview

### Goal
Transform script.js monolith (4,578 lines) into modular, testable, maintainable components while maintaining 100% backward compatibility with existing tests.

### Success Criteria
- ✅ All 537 tests passing (250 Node + 287 browser)
- ✅ script.js reduced to <2,000 lines (delegating to new modules)
- ✅ Entry state consolidated into single source of truth
- ✅ Error handling centralized
- ✅ No functional changes to end-user behavior
- ✅ Documentation updated for new architecture

### Constraints
- **No breaking changes:** Existing API must remain stable
- **Backward compatible:** All tests must pass after each change
- **Incremental:** One component at a time with verification
- **Observable behavior:** No behavioral changes from user perspective

---

## Prioritized Roadmap

| Priority | Task | Effort | Impact | Phase |
|----------|------|--------|--------|-------|
| 1️⃣ | Script.js modularization | 2-3 days | High ⭐⭐⭐ | C1 |
| 2️⃣ | Entry state consolidation | 1 day | Medium ⭐⭐ | C2 |
| 3️⃣ | Error handling centralization | 1 day | Medium ⭐⭐ | C2 |
| 4️⃣ | Event handler registry | 2 hours | Low ⭐ | C3 |
| 5️⃣ | Testing and optimization | 1-2 days | High ⭐⭐⭐ | C3 |

**Total:** ~8-10 days of work (2-week sprint)

---

## Phase C1: Script.js Modularization (Days 1-2)

### Current State

**File:** `assets/js/script.js` (4,578 lines)

**Current Structure:**
```
script.js (4,578 lines)
├── Form event handlers (input, change, blur)
├── UI rendering functions (populateForm, updateUI, etc.)
├── Entry coordination logic (starting/ending entry mode)
├── State management (reading/writing to app-data.js)
├── Dashboard/history display
├── Report interaction handlers
├── Backup/restore UI
├── Utility functions
└── Global initialization
```

**Problems:**
- Too many responsibilities in one file
- Difficult to test individual components
- Hard to find/modify specific logic
- Tight coupling to DOM and repositories
- No separation between form logic, rendering, and coordination

### Target State

**Three new modules:**

```
assets/js/
├── form-controller.js (new, ~1,200 lines)
│   ├── Form event handlers
│   ├── Form validation
│   ├── Form state management
│   └── Field blur/change handling
│
├── entry-coordinator.js (new, ~800 lines)
│   ├── Entry mode toggling
│   ├── Draft handling
│   ├── Shift save coordination
│   ├── Form reset/clear
│   └── Entry flow orchestration
│
├── view-renderer.js (new, ~1,000 lines)
│   ├── Form population
│   ├── UI state updates
│   ├── Dashboard rendering
│   ├── History display
│   ├── Report interaction
│   └── Visual feedback
│
└── script.js (refactored, ~600 lines)
    ├── Global initialization
    ├── High-level event setup
    ├── Module coordination
    └── Bootstrap logic
```

**Total lines:** ~3,600 (vs. 4,578 now)
**Reduction:** ~22% fewer lines, ~50% more modular

### Module Responsibilities

#### 1. form-controller.js

**Responsibility:** Handle all form input/change/blur events and form-level operations

**Public API:**
```javascript
export const FormController = {
    // Event handlers
    handleFormInput(event),
    handleFormChange(event),
    handleFieldBlur(event),
    
    // Form operations
    getFormData(),
    setFormData(data),
    clearForm(),
    focusField(fieldName),
    disableForm(),
    enableForm(),
    
    // Validation
    validateForm(),
    validateField(fieldName),
};
```

**Key functions to extract:**
- `handleFormInput` (populate multiReport, update state.editingShiftId handling)
- `handleFormChange` (save drafts, update derived fields)
- `handleFieldBlur` (validation, cleanup)
- `populateFormFromShift` (from populateForm)
- `getFormAsShift` (convert form → shift object)
- `clearFormFields` (reset form to empty)

**Tests:** Existing form tests continue to work

**Risk Level:** Low (consolidation only)

---

#### 2. entry-coordinator.js

**Responsibility:** Orchestrate entry flow, manage entry mode, handle draft lifecycle

**Public API:**
```javascript
export const EntryCoordinator = {
    // Entry flow
    startEntry(shiftId = null),
    endEntry(),
    isEntryActive(),
    getActiveShiftId(),
    
    // Draft management
    saveDraft(formData),
    loadDraft(),
    clearDraft(),
    hasDraftData(),
    
    // Shift operations
    saveShift(formData),
    cancelEntry(),
    deleteShift(shiftId),
    
    // State queries
    isEditingExisting(),
    isCreatingNew(),
};
```

**Key functions to extract:**
- `startShiftEntry` → `startEntry`
- `endShiftEntry` → `endEntry`
- `saveShiftDraft` → `saveDraft` + `loadDraft`
- `commitShiftAction` → `saveShift` (refactored to return Promise)
- `cancelCurrentEntry` → `cancelEntry`
- Entry mode state from script.js globals

**Current Entry State (Scattered):**
- `state.editingShiftId` (app-data.js)
- `entryMode` global variable (script.js)
- `shiftFormDirty` global variable (script.js)
- `guidedStep` global variable (script.js)

**Post-Consolidation:**
- All entry state → entry-state.js (new, see Priority 2)

**Tests:** Existing entry flow tests continue to work

**Risk Level:** Low (consolidation only)

---

#### 3. view-renderer.js

**Responsibility:** Handle all DOM updates and visual rendering

**Public API:**
```javascript
export const ViewRenderer = {
    // Form rendering
    populateForm(shiftData),
    clearForm(),
    updateFormVisuals(),
    
    // Dashboard/summary
    updateDashboard(),
    updateTodaysSummary(),
    updateWorkplaceFilter(),
    
    // History
    updateHistoryView(),
    renderShiftRow(shift),
    
    // Report interaction
    updateReportsList(),
    highlightReport(reportId),
    
    // UI feedback
    showMessage(type, message, duration),
    showError(error),
    setLoading(isLoading),
    updateFieldLabel(fieldName, label),
};
```

**Key functions to extract:**
- `populateForm` (extract rendering logic from form-controller)
- `updateReports` → `updateReportsList`
- `clearHistoryView` → move to dashboard update
- `renderEntry` → split into `renderShiftRow`, `updateHistoryView`
- `updateDashboard` (consolidate all dashboard updates)
- `updateTodaysSummary` (recalculate totals and render)
- `showMessage` (UI feedback, with types)

**Tests:** Existing DOM/rendering tests continue to work

**Risk Level:** Low (pure rendering consolidation)

---

### Implementation Strategy

**Step 1: Create new modules with extracted functions**
- Extract functions from script.js (copy, don't delete yet)
- Establish clear APIs for each module
- Add imports to new modules

**Step 2: Update script.js to import and delegate**
- Replace function calls with module method calls
- Remove duplicated code from script.js
- Keep temporary aliases for backward compatibility

**Step 3: Run tests after each module**
1. After form-controller.js: Run form tests
2. After entry-coordinator.js: Run entry flow tests
3. After view-renderer.js: Run DOM/rendering tests
4. After script.js cleanup: Run full test suite

**Step 4: Verify no behavioral changes**
- Run all 537 tests
- Manual smoke test in browser (new, edit, delete, backup, restore)
- Check test output for any warnings

**Step 5: Clean up old code**
- Remove duplicates from script.js
- Remove temporary aliases
- Final refactoring passes (naming, consistency)

---

## Phase C2: State Consolidation (Days 3-4)

### Priority 2a: Entry State Consolidation (1 day)

**Goal:** Centralize all entry-related state into single source of truth

**Current State (Scattered):**
- `state.editingShiftId` (app-data.js line ~15)
- `state.workplaces` (app-data.js line ~15)
- `entryMode` global (script.js, local variable)
- `shiftFormDirty` global (script.js, local variable)
- `guidedStep` global (script.js, local variable)

**Target State:**

```javascript
// entry-state.js (new)
export const EntryState = {
    // Current entry
    editingShiftId: null,      // null for new, shiftId for edit
    entryMode: false,          // true if form visible
    isDirty: false,            // true if unsaved changes
    
    // Form validation
    activeErrors: {},          // { fieldName: "error message" }
    
    // Guided entry flow (optional step-by-step)
    guidedStep: null,          // null, "step1", "step2", etc.
    
    // Draft cache
    draftData: null,           // { ...shift data }
};

export const getEntryState = () => EntryState;
export const setEditingShiftId = (shiftId) => { ... };
export const setEntryMode = (mode) => { ... };
export const setDirty = (isDirty) => { ... };
export const setActiveErrors = (errors) => { ... };
export const getDraftData = () => EntryState.draftData;
export const setDraftData = (data) => { ... };
```

**Changes:**
- Create entry-state.js module
- Update app-data.js to remove entryMode-related state
- Update script.js globals to reference entry-state.js
- Update entry-coordinator.js to use entry-state.js
- Update view-renderer.js to read from entry-state.js

**Tests:** All entry flow tests continue to work (no API changes)

**Risk Level:** Very Low (consolidation only)

---

### Priority 3: Error Handling Centralization (1 day)

**Goal:** Centralize error handling and reporting

**Current State:**
- Try/catch blocks scattered throughout script.js
- Error messages shown with `showMessage("error", ...)`
- Some errors logged to console
- Some errors silently ignored
- No consistent error recovery

**Target State:**

```javascript
// error-handler.js (new)
export const ErrorHandler = {
    // Error handling
    handleError(error, context),
    handleValidationError(fieldErrors),
    handleStorageError(error),
    handleNetworkError(error),
    
    // Error recovery
    retry(operation, maxAttempts),
    fallback(operation, fallbackOperation),
    
    // Logging
    logError(error, context),
    getErrorMessage(error),
};

export const registerGlobalErrorHandler = () => {
    window.addEventListener('error', handleUncaughtError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
};
```

**Changes:**
- Create error-handler.js module
- Replace scattered try/catch with ErrorHandler calls
- Centralize error logging
- Consistent error messages for users
- Recovery strategies (retry, fallback)

**Tests:** Existing error handling tests continue to work

**Risk Level:** Low (consolidation only)

---

## Phase C3: Final Polish (Days 5-6)

### Priority 4: Event Handler Registry (2 hours)

**Goal:** Centralize event listener registration

**Current State:**
- Event listeners scattered throughout script.js
- Mixed with business logic and event handlers
- Difficult to find/modify listeners

**Target State:**

```javascript
// event-registry.js (new)
export const registerAllEventHandlers = () => {
    // Form events
    const form = document.getElementById("shift-form");
    form?.addEventListener("input", FormController.handleFormInput);
    form?.addEventListener("change", FormController.handleFormChange);
    
    // Button events
    document.getElementById("start-entry-btn")?.addEventListener("click", () => {
        EntryCoordinator.startEntry();
    });
    
    document.getElementById("save-shift")?.addEventListener("click", () => {
        EntryCoordinator.saveShift(FormController.getFormData());
    });
    
    // ... all listeners in one place
};
```

**Changes:**
- Create event-registry.js
- Move all `addEventListener` calls to event-registry.js
- Call `registerAllEventHandlers()` from script.js during init
- Remove duplicated listener setup

**Tests:** All interaction tests continue to work

**Risk Level:** Very Low (consolidation only)

---

### Priority 5: Testing and Optimization (1-2 days)

**Goals:**
1. Run full test suite (250 Node + 287 browser)
2. Verify no regressions
3. Manual smoke testing
4. Performance validation
5. Documentation updates

**Testing Checklist:**
- [ ] All 250 Node tests passing
- [ ] All 287 browser tests passing
- [ ] No console warnings/errors
- [ ] New shift flow working
- [ ] Edit shift flow working
- [ ] Delete shift flow working
- [ ] Backup/restore working
- [ ] Dashboard calculations correct
- [ ] Form validation working
- [ ] Draft auto-save working
- [ ] Error messages clear and helpful

**Documentation Updates:**
- [ ] Update ARCHITECTURE-VISUAL-REFERENCE.md with new module diagram
- [ ] Add MODULE-STRUCTURE.md explaining new architecture
- [ ] Update COUPLING-ANALYSIS.md with new dependency graph
- [ ] Create WORKSTREAM-C-COMPLETION.md summary

---

## Implementation Details

### File Dependencies

**Before Refactoring:**
```
script.js
├── imports app-data.js
├── imports shift-repository.js
├── imports workplace-repository.js
├── imports shift-storage.js
├── imports workplace-storage.js
└── uses global app state
```

**After Refactoring:**
```
script.js (bootstrap)
├── imports form-controller.js
├── imports entry-coordinator.js
├── imports view-renderer.js
├── imports event-registry.js
├── imports entry-state.js
└── calls init() on each module

form-controller.js
├── uses FormController API
├── reads/writes form DOM
└── calls EntryCoordinator when needed

entry-coordinator.js
├── imports app-data.js
├── imports shift-repository.js
├── imports entry-state.js
└── calls ViewRenderer for updates

view-renderer.js
├── reads app-data.js
├── reads entry-state.js
└── updates DOM

entry-state.js
└── pure data, no dependencies
```

**Circular dependency check:** None (verified below)

---

### Circular Dependency Prevention

**Allowed dependencies:**
- script.js → any module (bootstrap layer)
- Specific modules → their dependencies (form-controller → app-data, etc.)
- Never: child modules → script.js

**Verification:**
```
✓ script.js can import form-controller, entry-coordinator, view-renderer
✓ form-controller can import app-data, repositories
✗ form-controller cannot import entry-coordinator (would be circular)
✓ entry-coordinator can import app-data, repositories, entry-state
✗ entry-coordinator cannot import view-renderer (would be circular)
✓ view-renderer can import app-data, entry-state
✗ view-renderer cannot import entry-coordinator (would be circular)
```

**Solution:** Use dependency injection or event-based communication for cross-module coordination (handled by entry-coordinator orchestration).

---

## Testing Strategy

### Unit Tests (Node)

**Form Controller Tests:**
- Input event handling
- Form data extraction
- Validation logic
- Field updates

**Entry Coordinator Tests:**
- Start/end entry
- Draft save/load
- Shift save coordination
- Error handling

**View Renderer Tests:**
- DOM updates
- Dashboard calculations
- History rendering

**Error Handler Tests:**
- Error categorization
- Recovery strategies
- Logging

### Integration Tests (Browser)

**New Shift Flow:**
- 1. Start entry → form visible ✓
- 2. Fill form → draft auto-saves ✓
- 3. Submit → shift saved ✓
- 4. Clear form → entry ends ✓

**Edit Shift Flow:**
- 1. Click shift → entry starts ✓
- 2. Modify form → draft NOT saved ✓
- 3. Submit → shift updated ✓
- 4. Clear form → entry ends ✓

**Delete Shift Flow:**
- 1. Click delete → modal shown ✓
- 2. Confirm → shift deleted ✓
- 3. Dashboard updates ✓

**Backup/Restore:**
- 1. Export → file downloaded ✓
- 2. Import → data restored ✓
- 3. Duplicates handled ✓

**Error Scenarios:**
- 1. Storage full → error shown ✓
- 2. Invalid data → validation errors ✓
- 3. Network errors → retry offered ✓

---

## Success Metrics

| Metric | Target | Current | After |
|--------|--------|---------|-------|
| script.js lines | <2,000 | 4,578 | ~600 |
| Total JS lines | Stable | ~7,000 | ~7,500 (new modules) |
| Test pass rate | 100% | 100% ✓ | 100% ✓ |
| Circular deps | 0 | 0 ✓ | 0 ✓ |
| Code modularity | High | Medium | High ✓ |
| Testability | High | Medium | High ✓ |
| Documentation | Complete | Complete | Complete ✓ |

---

## Risks and Mitigation

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| Breaking tests | Low | High | Test after each module; revert if needed |
| Circular deps | Low | High | Verify dependencies before merging |
| Performance regression | Low | Medium | Measure bundle size; optimize if needed |
| Behavioral change | Low | High | Manual smoke testing; run full test suite |
| Incomplete refactoring | Medium | Medium | Use checklist; commit after each phase |

---

## Commit Strategy

### Commit Plan

**C1-1: Form Controller Extraction**
```
assets/js/form-controller.js (new)
- Extract form event handlers
- Extract form operations
- Tests: All passing
```

**C1-2: Entry Coordinator Extraction**
```
assets/js/entry-coordinator.js (new)
- Extract entry flow orchestration
- Extract draft management
- Tests: All passing
```

**C1-3: View Renderer Extraction**
```
assets/js/view-renderer.js (new)
- Extract DOM rendering logic
- Extract dashboard/history updates
- Tests: All passing
```

**C1-4: Script.js Refactoring**
```
assets/js/script.js (refactored)
- Remove duplicated code
- Import and delegate to new modules
- Keep minimal bootstrap logic
- Tests: All 537 passing
```

**C2-1: Entry State Consolidation**
```
assets/js/entry-state.js (new)
- Centralize entry state
- Create entry state API
- Tests: All passing
```

**C2-2: Error Handler Centralization**
```
assets/js/error-handler.js (new)
- Centralize error handling
- Create error recovery strategies
- Tests: All passing
```

**C3-1: Event Registry**
```
assets/js/event-registry.js (new)
- Centralize event registration
- Tests: All passing
```

**C3-2: Documentation and Optimization**
```
docs/refactor-phases/
- Update ARCHITECTURE-VISUAL-REFERENCE.md
- Create MODULE-STRUCTURE.md
- Create WORKSTREAM-C-COMPLETION.md
- Tests: All 537 passing
```

---

## Timeline (2-week sprint)

**Week 1:**
- Day 1 (Tue): Phase C1 - Form Controller & Entry Coordinator
- Day 2 (Wed): Phase C1 - View Renderer & Script.js refactoring
- Day 3 (Thu): Phase C2 - Entry State & Error Handler
- Day 4 (Fri): Phase C3 - Event Registry & Testing

**Week 2:**
- Day 5 (Mon): Full test suite verification, manual testing
- Day 6 (Tue): Documentation updates, performance optimization
- Day 7 (Wed): Final review, cleanup, commit

**Contingency:** If any phase takes longer, reduce scope of Phase C3 (can defer event registry to later).

---

## Success Criteria Checklist

- [ ] All 250 Node tests passing
- [ ] All 287 browser tests passing
- [ ] script.js reduced to <2,000 lines (from 4,578)
- [ ] New modules: form-controller.js, entry-coordinator.js, view-renderer.js
- [ ] New modules: entry-state.js, error-handler.js, event-registry.js
- [ ] No circular dependencies
- [ ] No breaking changes to public API
- [ ] Manual smoke testing passed
- [ ] Documentation updated
- [ ] Commits follow convention (1 feature per commit)
- [ ] No behavioral changes from user perspective
- [ ] Code review passed
- [ ] Ready for production

---

## Next Steps

1. **Review and approve this plan** (5 min)
2. **Start Phase C1:** Create form-controller.js (60 min)
3. **Test:** Run form tests (10 min)
4. **Continue:** Create entry-coordinator.js (90 min)
5. **Test:** Run entry flow tests (10 min)
6. **Commit:** First batch of changes (5 min)

**Estimated total time for Workstream C:** 8-10 working days

**Decision point after Phase C1:** Confirm we're on track before proceeding to Phase C2

---

**Ready to start? Let's begin with form-controller.js! 🚀**
