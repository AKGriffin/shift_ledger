/**
 * Entry Coordinator Module
 * Responsible for orchestrating entry flow
 */

(function() {
    'use strict';

    function startEntry(shiftId = null) {
        if (window.startShiftEntry) {
            return window.startShiftEntry();
        }
    }

    function endEntry() {
        if (window.endShiftEntry) {
            return window.endShiftEntry();
        }
    }

    function isEntryActive() {
        return typeof entryMode !== 'undefined' ? entryMode !== "default" : false;
    }

    function getActiveShiftId() {
        return state?.editingShiftId ?? null;
    }

    function isEditingExisting() {
        return getActiveShiftId() !== null && getActiveShiftId() !== undefined;
    }

    function isCreatingNew() {
        return getActiveShiftId() === null;
    }

    function saveDraft(formData) {
        if (window.saveShiftDraft) {
            return window.saveShiftDraft();
        }
        return true;
    }

    function loadDraft() {
        if (window.loadShiftDraft) {
            return window.loadShiftDraft();
        }
        return null;
    }

    function clearDraft() {
        if (window.clearShiftDraft) {
            return window.clearShiftDraft();
        }
        return false;
    }

    function hasDraft() {
        if (window.hasDraftData) {
            return window.hasDraftData();
        }
        return false;
    }

    function saveShift(shift) {
        try {
            const isNewShift = isCreatingNew();
            const action = isNewShift
                ? window.ShiftDomain?.addShift(shift)
                : window.ShiftDomain?.replaceShift(shift);
            
            if (window.commitShiftAction) {
                return window.commitShiftAction(action);
            }
            return false;
        } catch (error) {
            console.error("Error saving shift:", error);
            return false;
        }
    }

    function deleteShift(shiftId) {
        try {
            const action = window.ShiftDomain?.removeShift(shiftId);
            if (window.commitShiftAction) {
                return window.commitShiftAction(action);
            }
            return false;
        } catch (error) {
            console.error("Error deleting shift:", error);
            return false;
        }
    }

    function cancelEntry() {
        clearDraft();
        endEntry();
        if (window.resetForm) {
            window.resetForm(false);
        }
    }

    function setEntryMode(mode) {
        if (mode === "default" || mode === "guided") {
            if (typeof entryMode !== 'undefined') {
                entryMode = mode;
            }
        }
    }

    function getEntryMode() {
        return typeof entryMode !== 'undefined' ? entryMode : "default";
    }

    function isGuidedMode() {
        return getEntryMode() === "guided";
    }

    // Export to window
    window.EntryCoordinator = {
        startEntry,
        endEntry,
        isEntryActive,
        getActiveShiftId,
        isEditingExisting,
        isCreatingNew,
        saveDraft,
        loadDraft,
        clearDraft,
        hasDraft,
        saveShift,
        deleteShift,
        cancelEntry,
        setEntryMode,
        getEntryMode,
        isGuidedMode,
    };
})();
