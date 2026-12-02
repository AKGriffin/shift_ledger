# Phase 2: Priority 1 - Entry State Consolidation

**Branch:** improvement/phase-2
**Priority:** 1 of 6
**Timeline:** 1 day
**Status:** ⏳ Ready to Start

---

## 🎯 Objective

Consolidate all entry-related state into a single `entry-state.js` module.

### Current Problem

Entry state is scattered across 3 locations:
1. **app-data.js** (line ~40-50)
   - `state.editingShiftId` - Which shift is being edited?
   - `state.shifts` - List of all shifts

2. **script.js** (global variables)
   - `let entryMode` - Are we in entry mode? (NONE, NEW, EDIT)
   - `let shiftFormDirty` - Has user made changes?
   - `let formDirty` (possibly duplicate)

3. **entry-coordinator.js** (already refactored)
   - Manages entry state transitions
   - But pulls from multiple sources

### Result

- Multiple sources of truth
- Hard to understand entry state
- Easy to create inconsistencies
- Difficult to test

---

## ✅ Solution

Create **entry-state.js** module that consolidates:
- Entry mode (NONE, NEW, EDIT)
- Editing shift ID (which shift are we editing?)
- Form dirty flag (has user made changes?)
- Entry state subscriptions

---

## 📋 Implementation Steps

### Step 1: Create entry-state.js Module

**File:** `shift_ledger/assets/js/entry-state.js`

```javascript
// Entry state constants
const ENTRY_MODES = {
  NONE: 'NONE',
  NEW: 'NEW',
  EDIT: 'EDIT',
};

class EntryState {
  constructor() {
    this.mode = ENTRY_MODES.NONE;
    this.editingShiftId = null;
    this.formDirty = false;
    this.subscribers = [];
  }

  // State getters
  getMode() {
    return this.mode;
  }

  getEditingShiftId() {
    return this.editingShiftId;
  }

  isFormDirty() {
    return this.formDirty;
  }

  isInEntry() {
    return this.mode !== ENTRY_MODES.NONE;
  }

  isEditing() {
    return this.mode === ENTRY_MODES.EDIT;
  }

  // State setters with subscribers
  setMode(newMode) {
    if (this.mode !== newMode) {
      this.mode = newMode;
      this.notifySubscribers();
    }
  }

  setEditingShiftId(shiftId) {
    if (this.editingShiftId !== shiftId) {
      this.editingShiftId = shiftId;
      this.notifySubscribers();
    }
  }

  setFormDirty(dirty) {
    if (this.formDirty !== dirty) {
      this.formDirty = dirty;
      this.notifySubscribers();
    }
  }

  // Start entry operations
  startNew() {
    this.mode = ENTRY_MODES.NEW;
    this.editingShiftId = null;
    this.formDirty = false;
    this.notifySubscribers();
  }

  startEdit(shiftId) {
    this.mode = ENTRY_MODES.EDIT;
    this.editingShiftId = shiftId;
    this.formDirty = false;
    this.notifySubscribers();
  }

  exit() {
    this.mode = ENTRY_MODES.NONE;
    this.editingShiftId = null;
    this.formDirty = false;
    this.notifySubscribers();
  }

  // Subscriptions
  subscribe(callback) {
    this.subscribers.push(callback);
  }

  unsubscribe(callback) {
    this.subscribers = this.subscribers.filter(cb => cb !== callback);
  }

  notifySubscribers() {
    this.subscribers.forEach(callback => callback(this.getState()));
  }

  getState() {
    return {
      mode: this.mode,
      editingShiftId: this.editingShiftId,
      formDirty: this.formDirty,
      isInEntry: this.isInEntry(),
      isEditing: this.isEditing(),
    };
  }

  // Reset to initial state
  reset() {
    this.mode = ENTRY_MODES.NONE;
    this.editingShiftId = null;
    this.formDirty = false;
    this.subscribers = [];
  }
}

// Export singleton instance
export const entryState = new EntryState();
export const ENTRY_MODES_EXPORT = ENTRY_MODES;
```

### Step 2: Update app-data.js

**Remove from app-data.js:**
```javascript
// DELETE these lines:
editingShiftId: null,
```

**Add to app-data.js:**
```javascript
// At top with other imports:
import { entryState } from './entry-state.js';

// In comments, note that editingShiftId is now in entry-state.js
```

### Step 3: Update script.js

**Find and replace global variables:**

```javascript
// BEFORE (remove these):
let entryMode = 'none';
let shiftFormDirty = false;

// AFTER (add this import):
import { entryState, ENTRY_MODES_EXPORT } from './entry-state.js';
```

**Update all references to `entryMode`:**

```javascript
// OLD: if (entryMode === 'new') { ... }
// NEW: if (entryState.getMode() === ENTRY_MODES_EXPORT.NEW) { ... }

// OLD: entryMode = 'edit';
// NEW: entryState.startEdit(shiftId);

// OLD: entryMode = 'none';
// NEW: entryState.exit();
```

**Update all references to `shiftFormDirty`:**

```javascript
// OLD: shiftFormDirty = true;
// NEW: entryState.setFormDirty(true);

// OLD: if (shiftFormDirty) { ... }
// NEW: if (entryState.isFormDirty()) { ... }

// OLD: shiftFormDirty = false;
// NEW: entryState.setFormDirty(false);
```

**Update form submission:**

```javascript
// OLD: Use global shiftFormDirty
// NEW: Use entryState.isFormDirty()

const handleFormSubmit = async () => {
  if (entryState.isEditing()) {
    // Handle edit
  } else {
    // Handle new
  }
  entryState.exit();
};
```

### Step 4: Update entry-coordinator.js

**Replace manual state management with entryState calls:**

```javascript
// OLD: Manually update multiple globals
// NEW: Use entryState methods

startNewEntry() {
  entryState.startNew();
  viewRenderer.showFormEntry('new');
}

startEditEntry(shiftId) {
  entryState.startEdit(shiftId);
  formController.populateForm(shiftId);
  viewRenderer.showFormEntry('edit');
}

exitEntry() {
  entryState.exit();
  viewRenderer.hideFormEntry();
}
```

### Step 5: Update Tests

**Add tests for entry-state.js:**

```javascript
// File: shift_ledger/tests/entry-state.test.js

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { entryState, ENTRY_MODES_EXPORT } from '../assets/js/entry-state.js';

describe('EntryState', () => {
  beforeEach(() => {
    entryState.reset();
  });

  it('starts in NONE mode', () => {
    expect(entryState.getMode()).toBe(ENTRY_MODES_EXPORT.NONE);
    expect(entryState.isInEntry()).toBe(false);
  });

  it('transitions to NEW mode', () => {
    entryState.startNew();
    expect(entryState.getMode()).toBe(ENTRY_MODES_EXPORT.NEW);
    expect(entryState.getEditingShiftId()).toBe(null);
    expect(entryState.isInEntry()).toBe(true);
    expect(entryState.isEditing()).toBe(false);
  });

  it('transitions to EDIT mode', () => {
    entryState.startEdit('shift-123');
    expect(entryState.getMode()).toBe(ENTRY_MODES_EXPORT.EDIT);
    expect(entryState.getEditingShiftId()).toBe('shift-123');
    expect(entryState.isEditing()).toBe(true);
  });

  it('exits entry mode', () => {
    entryState.startNew();
    entryState.exit();
    expect(entryState.getMode()).toBe(ENTRY_MODES_EXPORT.NONE);
    expect(entryState.isInEntry()).toBe(false);
  });

  it('tracks form dirty state', () => {
    entryState.startNew();
    entryState.setFormDirty(true);
    expect(entryState.isFormDirty()).toBe(true);
    entryState.setFormDirty(false);
    expect(entryState.isFormDirty()).toBe(false);
  });

  it('notifies subscribers on state change', () => {
    const subscriber = vi.fn();
    entryState.subscribe(subscriber);
    entryState.startNew();
    expect(subscriber).toHaveBeenCalled();
  });
});
```

### Step 6: Verify All Tests Still Pass

```bash
cd shift_ledger
npm test
# Should show: 287/287 tests passing ✅
```

If any tests fail:
1. Check the error message
2. Likely references to old globals that need updating
3. Update the references in script.js or related files
4. Re-run tests

### Step 7: Code Review Checklist

Before considering Priority 1 complete:

- [ ] `entry-state.js` created with all state management
- [ ] `app-data.js` updated (removed editingShiftId)
- [ ] `script.js` updated (removed global variables)
- [ ] All references to old globals updated
- [ ] `entry-coordinator.js` uses new entryState module
- [ ] Tests created for entry-state.js
- [ ] All 287 tests passing
- [ ] No console errors
- [ ] Code review (if team process)
- [ ] Ready to merge to main

---

## 🧪 Testing

### Manual Testing

After implementation:

1. **Test new shift entry:**
   - Click "New Shift"
   - Verify form opens
   - Fill form and submit
   - Verify entry-state goes to EDIT then NONE

2. **Test edit shift:**
   - Click edit on existing shift
   - Verify form populates with data
   - Make changes
   - Submit and verify state transitions

3. **Test cancel:**
   - Start new entry
   - Click cancel without submitting
   - Verify entry-state returns to NONE

4. **Test form dirty flag:**
   - Start new entry
   - Make changes in form
   - Verify formDirty = true
   - Submit and verify formDirty = false

### Automated Testing

```bash
npm test
# All 287 tests should pass
# Especially entry-state.test.js should cover all scenarios
```

---

## 🎯 Success Criteria

✅ **Priority 1 is complete when:**

1. Entry state is consolidated in single module
2. All old globals removed from script.js and app-data.js
3. All references updated throughout codebase
4. All 287 tests passing (no regressions)
5. Code clean and well-documented
6. Ready to merge to main for next iteration

---

## 📊 Effort Estimate

| Task | Time |
|------|------|
| Create entry-state.js | 30 min |
| Update app-data.js | 15 min |
| Update script.js | 30 min |
| Update entry-coordinator.js | 20 min |
| Add tests | 30 min |
| Testing + fixes | 30 min |
| **Total** | **~2.5 hours** |

Should be complete in 1 day of work.

---

## 📝 Next After Priority 1

After Priority 1 is complete and merged to main:
1. Create new feature branch for Priority 2
2. Centralize error handling (error-handler.js)
3. Similar pattern: consolidate scattered code into focused module

---

## 💡 Tips

- Commit frequently (after each step)
- Run tests after every change
- Use find-and-replace carefully (review changes)
- Ask if anything is unclear

---

**Ready to start? Let's go!** 🚀
