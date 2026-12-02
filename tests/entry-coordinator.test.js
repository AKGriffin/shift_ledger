/**
 * Tests for entry-coordinator.js
 * Verifies entry state management and transitions
 */

import { entryCoordinator, ENTRY_MODES } from '../assets/js/entry-coordinator.js';

export const entryCoordinatorTests = [];

entryCoordinatorTests.push({
  name: 'EntryCoordinator: startNewEntry sets correct mode',
  test: () => {
    entryCoordinator.startNewEntry();
    return entryCoordinator.getMode() === ENTRY_MODES.NEW &&
           entryCoordinator.getEditingShiftId() === null &&
           !entryCoordinator.isFormDirty();
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: startEditEntry sets correct mode and shift ID',
  test: () => {
    const shiftId = 'shift-123';
    entryCoordinator.startEditEntry(shiftId);
    
    return entryCoordinator.getMode() === ENTRY_MODES.EDIT &&
           entryCoordinator.getEditingShiftId() === shiftId &&
           !entryCoordinator.isFormDirty();
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: exitEntry resets state',
  test: () => {
    entryCoordinator.startEditEntry('shift-123');
    entryCoordinator.markFormDirty();
    
    entryCoordinator.exitEntry();
    
    return entryCoordinator.getMode() === ENTRY_MODES.NONE &&
           entryCoordinator.getEditingShiftId() === null &&
           !entryCoordinator.isFormDirty();
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: markFormDirty sets flag',
  test: () => {
    entryCoordinator.startNewEntry();
    entryCoordinator.markFormDirty();
    
    return entryCoordinator.isFormDirty();
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: isInEntry returns true when in entry mode',
  test: () => {
    entryCoordinator.startNewEntry();
    const inEntryNew = entryCoordinator.isInEntry();
    
    entryCoordinator.startEditEntry('shift-123');
    const inEntryEdit = entryCoordinator.isInEntry();
    
    entryCoordinator.exitEntry();
    const notInEntry = entryCoordinator.isInEntry();
    
    return inEntryNew && inEntryEdit && !notInEntry;
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: isEditing returns true only in EDIT mode',
  test: () => {
    entryCoordinator.startNewEntry();
    const isEditingNew = entryCoordinator.isEditing();
    
    entryCoordinator.startEditEntry('shift-123');
    const isEditingEdit = entryCoordinator.isEditing();
    
    entryCoordinator.exitEntry();
    const isEditingNone = entryCoordinator.isEditing();
    
    return !isEditingNew && isEditingEdit && !isEditingNone;
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: subscribe and notify listeners on state change',
  test: () => {
    let callCount = 0;
    let lastState = null;
    
    const unsubscribe = entryCoordinator.subscribe((state) => {
      callCount++;
      lastState = state;
    });
    
    entryCoordinator.startNewEntry();
    
    const success = callCount > 0 && lastState.entryMode === ENTRY_MODES.NEW;
    unsubscribe();
    
    return success;
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: unsubscribe stops receiving notifications',
  test: () => {
    let callCount = 0;
    
    const unsubscribe = entryCoordinator.subscribe((state) => {
      callCount++;
    });
    
    entryCoordinator.startNewEntry();
    const countAfterSubscribe = callCount;
    
    unsubscribe();
    entryCoordinator.exitEntry();
    entryCoordinator.startNewEntry();
    
    return callCount === countAfterSubscribe;
  }
});

entryCoordinatorTests.push({
  name: 'EntryCoordinator: state transitions are atomic',
  test: () => {
    const transitions = [];
    
    entryCoordinator.subscribe((state) => {
      transitions.push(state.entryMode);
    });
    
    entryCoordinator.startNewEntry();
    entryCoordinator.startEditEntry('shift-123');
    entryCoordinator.exitEntry();
    
    return transitions.length === 3 &&
           transitions[0] === ENTRY_MODES.NEW &&
           transitions[1] === ENTRY_MODES.EDIT &&
           transitions[2] === ENTRY_MODES.NONE;
  }
});
