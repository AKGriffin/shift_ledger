/**
 * Form Controller Module
 * Responsible for handling all form-related operations:
 * - Form event handling (input, change, blur)
 * - Form data extraction and population
 * - Form validation
 * - Form state management
 */

import { state } from './app-data.js';

// Cache references to frequently accessed elements
let form, fields, flexibleReportList, notesList;

/**
 * Initialize form controller
 * Must be called after DOM is ready
 */
export function initFormController() {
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
export function getFormElement() {
    return form;
}

/**
 * Get a specific form field by name
 */
export function getFormField(fieldName) {
    return fields[fieldName];
}

/**
 * Get all form fields
 */
export function getFormFields() {
    return { ...fields };
}

/**
 * Read all form values and construct shift object
 * Uses window.ShiftRecord.create() to create properly validated shift
 */
export function readFormValues() {
    const editing = getEditingShift();
    const workplaceMode = isWorkplaceMode();
    return window.ShiftRecord.create({
        id: state.editingShiftId ?? createShiftId(),
        date: fields.date.value,
        mealPeriod: fields.mealPeriod.value,
        workedPeriods: getWorkedPeriodValues(),
        job: fields.job.value,
        clockIn: fields.clockIn.value,
        clockOut: fields.clockOut.value,
        breakStart: fields.breakStart.value,
        breakEnd: fields.breakEnd.value,
        notes: readNotes(),
        reports: readFlexibleReports(),
    }, {
        editing,
        workplaceMode,
        workplace: workplaceMode ? state.workplaces.workplaces.find((entry) => entry.id === fields.workplace.value) : null,
        roleMatch: workplaceMode ? findRole(fields.role.value) : null,
        legacyRoleSelected: fields.role.value === LEGACY_ROLE,
        capabilities: selectedRoleCapabilities(),
    });
}

/**
 * Populate form with shift data
 * Sets all fields from a shift object
 */
export function populateForm(shift) {
    shiftFormDirty = false;
    shiftDraftSaved = false;
    shiftReviewing = false;
    shiftFormProgress = { workplace: true, details: true };
    state.editingShiftId = shift.id;
    fields.date.value = shift.date || "";
    fields.mealPeriod.value = shift.mealPeriod || "";
    setWorkedPeriods(getWorkedPeriodLabels(shift));
    document.getElementById("shift-no-sales-report").checked = !hasSalesReport(shift);
    document.getElementById("shift-no-tips-report").checked = !hasTipReport(shift);
    updateMealPeriodFields();
    fields.workplace.value = "";
    fields.role.value = "";
    renderWorkplaceFields();
    document.getElementById("shift-role-hint").textContent = "";
    fields.job.value = shift.job || "";
    fields.job.dataset.previousValue = fields.job.value;
    fields.clockIn.value = shift.clockIn || "";
    fields.clockOut.value = shift.clockOut || "";
    fields.breakStart.value = shift.breakStart || "";
    fields.breakEnd.value = shift.breakEnd || "";
    const hadBreak = Boolean(shift.breakStart || shift.breakEnd);
    form.querySelector(`input[name="guided-had-break"][value="${hadBreak ? "yes" : "no"}"]`).checked = true;
    setNoteRows(getNotes(shift));
    if (Array.isArray(shift.reports)) {
        flexibleReportList.replaceChildren();
        shift.reports.forEach((report) => {
            const node = addFlexibleReport(report.id);
            node.querySelector('[data-report-field="label"]').value = report.label;
            node.querySelector('[data-report-field="coverage"]').value = report.coverage;
            node.querySelector('[data-report-field="strictWhole"]').checked = report.strictWhole === true;
            node.querySelector('[data-report-field="afterWhole"]').checked = report.afterWhole === true;
            node.querySelector('[data-report-field="noSales"]').checked = report.noSales === true;
            node.querySelector('[data-report-field="noTips"]').checked = report.noTips === true;
            reportAmountFields.forEach((field) => {
                node.querySelector(`[data-report-field="${field}"]`).value = formatInputAmount(report[field]);
            });
        });
        updateFlexibleReportSummary();
    } else {
        flexibleReportList.replaceChildren();
    }
    updateMealPeriodFields();
    syncAnswerRadios();
    resetFormHistory();
    updateShiftFormProgression();
}

/**
 * Clear all form fields
 */
export function clearForm() {
    shiftFormDirty = false;
    shiftDraftSaved = false;
    shiftReviewing = false;
    shiftFormProgress = { workplace: true, details: true };
    state.editingShiftId = null;
    Object.values(fields).forEach((field) => {
        if (field.type === "checkbox" || field.type === "radio") {
            field.checked = false;
        } else {
            field.value = "";
        }
        field.dataset.previousValue = field.value;
    });
    flexibleReportList.replaceChildren();
    notesList.replaceChildren();
    clearValidationErrors();
    updateShiftFormProgression();
}

/**
 * Reset form to initial state
 * Similar to clearForm but with optional status clearing
 */
export function resetForm(shouldClearStatus = true) {
    clearForm();
    if (shouldClearStatus) {
        document.getElementById("shift-status").textContent = "";
        document.getElementById("shift-status").className = "shift-status";
    }
}

/**
 * Mark form as having unsaved changes
 */
export function markFormDirty() {
    shiftFormDirty = true;
}

/**
 * Check if form has unsaved changes
 */
export function isFormDirty() {
    return shiftFormDirty;
}

/**
 * Focus a specific form field
 */
export function focusField(fieldName) {
    const field = fields[fieldName];
    if (field) {
        field.focus();
    }
}

/**
 * Disable all form inputs
 */
export function disableForm() {
    form.querySelectorAll("input, select, textarea, button").forEach((element) => {
        element.disabled = true;
    });
}

/**
 * Enable all form inputs
 */
export function enableForm() {
    form.querySelectorAll("input, select, textarea, button").forEach((element) => {
        element.disabled = false;
    });
}

/**
 * Validate flexible reports
 * Throws error if validation fails
 */
export function validateFlexibleReports(reports) {
    if (reports.filter((report) => report.coverage === "whole").length > 1) {
        throw new Error("Choose only one whole-shift report.");
    }
    const invalid = [...flexibleReportList.querySelectorAll('input[type="number"]')]
        .find((input) => input.willValidate && !input.validity.valid);
    if (invalid) {
        invalid.focus();
        throw new Error("Enter a valid nonnegative amount for each report field.");
    }
}

/**
 * Validate entire shift
 * Returns array of validation issues
 */
export function validateShift(shift, allowPartial = false) {
    const editing = getEditingShift();
    const workplace = state.workplaces.workplaces.find((entry) => entry.id === shift.workplaceId);
    const roleMatch = findRole(shift.roleId);
    const guided = entryMode === "guided";
    return window.ShiftValidation.validateShift(shift, {
        allowPartial,
        workplaceMode: isWorkplaceMode(),
        legacyEdit: Boolean(editing && !editing.workplaceId && !editing.roleId),
        workplace,
        hasActiveRoles: getActiveRoles(workplace).length > 0,
        roleWorkplaceId: roleMatch?.workplace.id,
        guided,
        requireSalesAnswer: guided && guidedStep.element?.id === "guided-sales-report-step",
        requireTipsAnswer: guided && guidedStep.element?.id === "guided-tips-report-step",
        breakAnswer: getGuidedBreakAnswer(),
        salesAnswer: getGuidedReportAnswer("sales"),
        tipsAnswer: getGuidedReportAnswer("tips"),
    });
}

/**
 * Get incomplete fields in current form
 */
export function getIncompleteFields(shift) {
    return window.ShiftValidation.getIncompleteFields(shift, isWorkplaceMode());
}

/**
 * Get text representation of missing fields
 */
export function getMissingFieldsText(shift) {
    const fields = getIncompleteFields(shift);
    if (fields.length === 0) return "";
    return "Missing: " + fields.join(", ");
}

/**
 * Check if shift is incomplete
 */
export function isShiftIncomplete(shift) {
    return getIncompleteFields(shift).length > 0;
}

/**
 * Show validation errors on form
 */
export function showValidationErrors(issues, shouldFocus = true) {
    clearValidationErrors();
    if (issues.length === 0) {
        return;
    }

    const summary = document.getElementById("form-errors");
    const list = summary.querySelector("ul");
    const firstField = fields[issues[0].field];

    issues.forEach(({ field, message }) => {
        const input = fields[field];
        const errorId = getValidationErrorId(field, input);
        const error = document.getElementById(errorId);
        input.setAttribute("aria-invalid", "true");
        error.textContent = message;
        error.hidden = false;

        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = `#${input.id}`;
        link.textContent = message;
        list.appendChild(item);
        item.appendChild(link);
    });

    summary.hidden = false;
    if (shouldFocus && firstField) {
        firstField.focus();
    }
}

/**
 * Clear all validation errors from form
 */
export function clearValidationErrors() {
    document.querySelectorAll(".shift-field-error").forEach((error) => {
        error.textContent = "";
        error.hidden = true;
    });
    document.querySelectorAll('[aria-invalid="true"]').forEach((input) => {
        input.setAttribute("aria-invalid", "false");
    });
    const summary = document.getElementById("form-errors");
    summary.querySelector("ul").replaceChildren();
    summary.hidden = true;
}

/**
 * Get validation error ID for a field
 */
export function getValidationErrorId(field, input) {
    return `${input.id}-error`;
}
