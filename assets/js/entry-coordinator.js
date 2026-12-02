/**
 * Entry Coordinator Module
 * Responsible for orchestrating entry flow:
 * - Starting/ending entry mode
 * - Managing draft lifecycle
 * - Coordinating shift save/delete operations
 * - Entry state management
 */

import { state } from './app-data.js';
import * as shiftRepository from './shift-repository.js';

// Entry mode state - will be consolidated into entry-state.js in next phase
let entryMode = "default"; // "default" or "guided"
let isEntryActive = false;
let activeShiftId = null;

/**
 * Start a new shift entry
 * @param {string|null} shiftId - Shift ID if editing, null for new
 */
export function startEntry(shiftId = null) {
    isEntryActive = true;
    activeShiftId = shiftId;
    state.editingShiftId = shiftId;
    
    // Delegate to existing script.js function (will refactor in Workstream C Phase 2)
    if (typeof window.startShiftEntry === 'function') {
        window.startShiftEntry();
    }
}

/**
 * End current shift entry
 */
export function endEntry() {
    isEntryActive = false;
    activeShiftId = null;
    state.editingShiftId = null;
    
    // Delegate to existing script.js function
    if (typeof window.endShiftEntry === 'function') {
        window.endShiftEntry();
    }
}

/**
 * Check if entry is currently active
 */
export function isEntryActive() {
    return isEntryActive;
}

/**
 * Get the ID of the shift being edited
 * Returns null if creating new shift
 */
export function getActiveShiftId() {
    return activeShiftId;
}

/**
 * Check if currently editing an existing shift
 */
export function isEditingExisting() {
    return activeShiftId !== null && activeShiftId !== undefined;
}

/**
 * Check if creating a new shift
 */
export function isCreatingNew() {
    return activeShiftId === null;
}

/**
 * Save draft for current entry
 * Only saves for new shifts (not editing)
 */
export function saveDraft(formData) {
    if (isEditingExisting()) {
        // No draft for edits - intentional design choice
        return true;
    }
    
    // Delegate to existing script.js function
    if (typeof window.saveShiftDraft === 'function') {
        window.saveShiftDraft();
        return true;
    }
    return false;
}

/**
 * Load draft from storage if available
 */
export function loadDraft() {
    // Delegate to existing script.js function
    if (typeof window.loadShiftDraft === 'function') {
        return window.loadShiftDraft();
    }
    return null;
}

/**
 * Clear draft from storage
 */
export function clearDraft() {
    // Delegate to existing script.js function
    if (typeof window.clearShiftDraft === 'function') {
        return window.clearShiftDraft();
    }
    return false;
}

/**
 * Check if draft data exists
 */
export function hasDraft() {
    // Delegate to existing script.js function
    if (typeof window.hasDraftData === 'function') {
        return window.hasDraftData();
    }
    return false;
}

/**
 * Save shift - calls appropriate action (new or update)
 * @param {Object} shift - Shift object to save
 * @returns {boolean} - True if saved, false if error
 */
export function saveShift(shift) {
    try {
        const isNewShift = isCreatingNew();
        const action = isNewShift
            ? window.ShiftDomain.addShift(shift)
            : window.ShiftDomain.replaceShift(shift);
        
        // Delegate to existing script.js function
        if (typeof window.commitShiftAction === 'function') {
            return window.commitShiftAction(action);
        }
        return false;
    } catch (error) {
        console.error("Error saving shift:", error);
        return false;
    }
}

/**
 * Delete shift
 * @param {string} shiftId - ID of shift to delete
 * @returns {boolean} - True if deleted, false if error
 */
export function deleteShift(shiftId) {
    try {
        const action = window.ShiftDomain.removeShift(shiftId);
        
        // Delegate to existing script.js function
        if (typeof window.commitShiftAction === 'function') {
            return window.commitShiftAction(action);
        }
        return false;
    } catch (error) {
        console.error("Error deleting shift:", error);
        return false;
    }
}

/**
 * Cancel current entry without saving
 */
export function cancelEntry() {
    clearDraft();
    endEntry();
    
    // Delegate to existing script.js function
    if (typeof window.resetForm === 'function') {
        window.resetForm(false);
    }
}

/**
 * Set entry mode (default or guided)
 */
export function setEntryMode(mode) {
    if (mode === "default" || mode === "guided") {
        entryMode = mode;
    }
}

/**
 * Get current entry mode
 */
export function getEntryMode() {
    return entryMode;
}

/**
 * Check if in guided entry mode
 */
export function isGuidedMode() {
    return entryMode === "guided";
}
