/**
 * Form Controller Module
 * Responsible for handling all form-related operations:
 * - Form event handling (input, change, blur)
 * - Form data extraction and population
 * - Form validation
 * - Form state management
 */

(function() {
    'use strict';

    // Cache references to frequently accessed elements
    let form, fields, flexibleReportList, notesList;

    /**
     * Initialize form controller
     * Must be called after DOM is ready
     */
    function initFormController() {
        form = document.getElementById("shift-form");
        fields = {
            date: document.getElementById("shift-date"),
            mealPeriod: document.getElementById("shift-meal-period"),
            workplace: document.getElementById("shift-workplace"),
            role: document.getElementById("shift-role"),
            job: document.getElementById("shift-job"),
            clockIn: document.getElementById("shift-clock-in"),
            clockOut: document.getElementById("shift-clock-out"),
            breakStart: document.getElementById("shift-break-start"),
            breakEnd: document.getElementById("shift-break-end"),
        };
        flexibleReportList = document.getElementById("shift-flexible-reports");
        notesList = document.getElementById("shift-notes");
    }

    /**
     * Get form DOM element
     */
    function getFormElement() {
        return form;
    }

    /**
     * Get a specific form field by name
     */
    function getFormField(fieldName) {
        return fields[fieldName];
    }

    /**
     * Get all form fields
     */
    function getFormFields() {
        return { ...fields };
    }

    /**
     * Read all form values and construct shift object
     * Uses window.ShiftRecord.create() to create properly validated shift
     */
    function readFormValues() {
        const editing = getEditingShift?.();
        const workplaceMode = isWorkplaceMode?.();
        return window.ShiftRecord.create({
            id: state?.editingShiftId ?? createShiftId?.(),
            date: fields.date.value,
            mealPeriod: fields.mealPeriod.value,
            workedPeriods: getWorkedPeriodValues?.(),
            job: fields.job.value,
            clockIn: fields.clockIn.value,
            clockOut: fields.clockOut.value,
            breakStart: fields.breakStart.value,
            breakEnd: fields.breakEnd.value,
            notes: readNotes?.(),
            reports: readFlexibleReports?.(),
        }, {
            editing,
            workplaceMode,
            workplace: workplaceMode ? state?.workplaces?.workplaces?.find((entry) => entry.id === fields.workplace.value) : null,
            roleMatch: workplaceMode ? findRole?.(fields.role.value) : null,
            legacyRoleSelected: fields.role.value === LEGACY_ROLE,
            capabilities: selectedRoleCapabilities?.(),
        });
    }

    /**
     * Populate form with shift data
     * Sets all fields from a shift object
     */
    function populateForm(shift) {
        // Delegate to existing script.js function which has all the complex logic
        if (window.populateForm) {
            return window.populateForm(shift);
        }
    }

    /**
     * Clear all form fields
     */
    function clearForm() {
        // Delegate to existing script.js function
        if (window.resetForm) {
            window.resetForm();
        }
    }

    /**
     * Reset form to initial state
     */
    function resetForm(shouldClearStatus = true) {
        // Delegate to existing script.js function
        if (window.resetForm) {
            window.resetForm(shouldClearStatus);
        }
    }

    /**
     * Mark form as having unsaved changes
     */
    function markFormDirty() {
        // Delegate to existing script.js function
        if (window.markShiftFormDirty) {
            window.markShiftFormDirty();
        }
    }

    /**
     * Check if form has unsaved changes
     */
    function isFormDirty() {
        // Access global variable if available
        return typeof shiftFormDirty !== 'undefined' ? shiftFormDirty : false;
    }

    /**
     * Focus a specific form field
     */
    function focusField(fieldName) {
        const field = fields[fieldName];
        if (field) {
            field.focus();
        }
    }

    /**
     * Disable all form inputs
     */
    function disableForm() {
        form?.querySelectorAll("input, select, textarea, button").forEach((element) => {
            element.disabled = true;
        });
    }

    /**
     * Enable all form inputs
     */
    function enableForm() {
        form?.querySelectorAll("input, select, textarea, button").forEach((element) => {
            element.disabled = false;
        });
    }

    /**
     * Validate flexible reports
     */
    function validateFlexibleReports(reports) {
        // Delegate to existing script.js function
        if (window.validateFlexibleReports) {
            return window.validateFlexibleReports(reports);
        }
    }

    /**
     * Validate entire shift
     */
    function validateShift(shift, allowPartial = false) {
        // Delegate to existing script.js function
        if (window.validateShift) {
            return window.validateShift(shift, allowPartial);
        }
        return [];
    }

    /**
     * Get incomplete fields
     */
    function getIncompleteFields(shift) {
        // Delegate to existing script.js function
        if (window.getIncompleteFields) {
            return window.getIncompleteFields(shift);
        }
        return [];
    }

    /**
     * Get text representation of missing fields
     */
    function getMissingFieldsText(shift) {
        // Delegate to existing script.js function
        if (window.getMissingFieldsText) {
            return window.getMissingFieldsText(shift);
        }
        return "";
    }

    /**
     * Check if shift is incomplete
     */
    function isShiftIncomplete(shift) {
        // Delegate to existing script.js function
        if (window.isShiftIncomplete) {
            return window.isShiftIncomplete(shift);
        }
        return false;
    }

    /**
     * Show validation errors on form
     */
    function showValidationErrors(issues, shouldFocus = true) {
        // Delegate to existing script.js function
        if (window.showValidationErrors) {
            return window.showValidationErrors(issues, shouldFocus);
        }
    }

    /**
     * Clear all validation errors from form
     */
    function clearValidationErrors() {
        // Delegate to existing script.js function
        if (window.clearValidationErrors) {
            return window.clearValidationErrors();
        }
    }

    // Export to window
    window.FormController = {
        initFormController,
        getFormElement,
        getFormField,
        getFormFields,
        readFormValues,
        populateForm,
        clearForm,
        resetForm,
        markFormDirty,
        isFormDirty,
        focusField,
        disableForm,
        enableForm,
        validateFlexibleReports,
        validateShift,
        getIncompleteFields,
        getMissingFieldsText,
        isShiftIncomplete,
        showValidationErrors,
        clearValidationErrors,
    };
})();
