/**
 * EntryCoordinator - Manages entry mode state and transitions
 * Extracted from script.js to consolidate scattered entry state
 * Owns: editingShiftId, entryMode, formDirty state
 */

import { appData, updateAppData } from './app-data.js';
import { formController } from './form-controller.js';

export const ENTRY_MODES = {
  NONE: 'none',
  NEW: 'new',
  EDIT: 'edit',
};

class EntryCoordinator {
  constructor() {
    this.state = {
      entryMode: ENTRY_MODES.NONE,
      formDirty: false,
      editingShiftId: null,
    };
  }

  /**
   * Start new shift entry
   */
  startNewEntry() {
    this.state.entryMode = ENTRY_MODES.NEW;
    this.state.editingShiftId = null;
    this.state.formDirty = false;
    
    updateAppData({ editingShiftId: null });
    formController.clearForm();
    formController.clearErrors();
    
    this.notifyListeners();
  }

  /**
   * Start editing existing shift
   */
  startEditEntry(shiftId) {
    this.state.entryMode = ENTRY_MODES.EDIT;
    this.state.editingShiftId = shiftId;
    this.state.formDirty = false;
    
    updateAppData({ editingShiftId: shiftId });
    formController.populateForm(shiftId);
    formController.clearErrors();
    
    this.notifyListeners();
  }

  /**
   * Exit entry mode (cancel or complete)
   */
  exitEntry() {
    this.state.entryMode = ENTRY_MODES.NONE;
    this.state.editingShiftId = null;
    this.state.formDirty = false;
    
    updateAppData({ editingShiftId: null });
    formController.clearForm();
    formController.clearErrors();
    
    this.notifyListeners();
  }

  /**
   * Mark form as dirty (user made changes)
   */
  markFormDirty() {
    this.state.formDirty = true;
    this.notifyListeners();
  }

  /**
   * Check if currently in entry mode
   */
  isInEntry() {
    return this.state.entryMode !== ENTRY_MODES.NONE;
  }

  /**
   * Check if editing (vs creating new)
   */
  isEditing() {
    return this.state.entryMode === ENTRY_MODES.EDIT;
  }

  /**
   * Get current entry mode
   */
  getMode() {
    return this.state.entryMode;
  }

  /**
   * Get editing shift ID (null if creating new)
   */
  getEditingShiftId() {
    return this.state.editingShiftId;
  }

  /**
   * Check if form has unsaved changes
   */
  isFormDirty() {
    return this.state.formDirty;
  }

  /**
   * Subscribe to state changes
   */
  subscribe(callback) {
    if (!this.listeners) this.listeners = [];
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  /**
   * Notify all listeners of state change
   */
  notifyListeners() {
    if (!this.listeners) return;
    this.listeners.forEach(cb => cb(this.state));
  }
}

export const entryCoordinator = new EntryCoordinator();
