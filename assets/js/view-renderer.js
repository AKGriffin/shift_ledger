/**
 * View Renderer Module
 * Responsible for all DOM rendering and visual updates:
 * - Form rendering
 * - Dashboard updates
 * - History display
 * - Report interaction
 * - User feedback messages
 */

import { state } from './app-data.js';

/**
 * Initialize view renderer
 * Must be called after DOM is ready
 */
export function initViewRenderer() {
    // Any initialization logic for view rendering
}

/**
 * Populate form with shift data
 * This delegates to form-controller which handles the actual form population
 */
export function populateFormFromShift(shift) {
    if (typeof window.FormController?.populateForm === 'function') {
        return window.FormController.populateForm(shift);
    }
    // Fallback to existing script.js function
    if (typeof window.populateForm === 'function') {
        return window.populateForm(shift);
    }
}

/**
 * Clear form fields
 */
export function clearFormFields() {
    if (typeof window.FormController?.clearForm === 'function') {
        return window.FormController.clearForm();
    }
    if (typeof window.resetForm === 'function') {
        return window.resetForm();
    }
}

/**
 * Update form visual state (progress, indicators, etc.)
 */
export function updateFormVisuals() {
    // Delegate to existing script.js functions
    if (typeof window.updateShiftFormProgression === 'function') {
        window.updateShiftFormProgression();
    }
}

/**
 * Update entire dashboard view
 * Re-renders dashboard with current state
 */
export function updateDashboard() {
    if (typeof window.renderDashboard === 'function') {
        window.renderDashboard();
    }
}

/**
 * Update today's summary (totals, etc.)
 */
export function updateTodaysSummary() {
    if (typeof window.renderTodaySummary === 'function') {
        window.renderTodaySummary();
    }
    // Fallback to dashboard update
    updateDashboard();
}

/**
 * Update workplace filter dropdown
 */
export function updateWorkplaceFilter() {
    if (typeof window.renderWorkplaceFilter === 'function') {
        window.renderWorkplaceFilter();
    }
}

/**
 * Update history view with filtered/sorted results
 */
export function updateHistoryView() {
    if (typeof window.renderPreviousShifts === 'function') {
        window.renderPreviousShifts();
    }
}

/**
 * Render a single shift row in history
 */
export function renderShiftRow(shift) {
    if (typeof window.renderShiftRow === 'function') {
        return window.renderShiftRow(shift);
    }
    // Return null if function not available
    return null;
}

/**
 * Update reports list display
 */
export function updateReportsList() {
    if (typeof window.updateFlexibleReportSummary === 'function') {
        window.updateFlexibleReportSummary();
    }
}

/**
 * Highlight/select a report in the UI
 */
export function highlightReport(reportId) {
    const report = document.querySelector(`[data-report-id="${reportId}"]`);
    if (report) {
        document.querySelectorAll(".shift-report").forEach((r) => {
            r.classList.remove("highlighted");
        });
        report.classList.add("highlighted");
        report.scrollIntoView({ behavior: "smooth" });
    }
}

/**
 * Show user message/feedback
 * @param {string} type - Message type: "info", "success", "warning", "error"
 * @param {string} message - Message text
 * @param {number} duration - Duration in ms (0 = permanent)
 */
export function showMessage(type, message, duration = 5000) {
    const statusEl = document.getElementById("shift-status");
    if (!statusEl) return;
    
    // Clear existing timeout if any
    if (statusEl.dataset.timeout) {
        clearTimeout(parseInt(statusEl.dataset.timeout));
    }
    
    statusEl.textContent = message;
    statusEl.className = `shift-status shift-status-${type}`;
    
    if (duration > 0) {
        const timeout = setTimeout(() => {
            statusEl.textContent = "";
            statusEl.className = "shift-status";
            statusEl.dataset.timeout = "";
        }, duration);
        statusEl.dataset.timeout = String(timeout);
    }
}

/**
 * Show error message
 */
export function showError(error) {
    const message = error?.message || String(error) || "An error occurred";
    showMessage("error", message, 7000);
}

/**
 * Show success message
 */
export function showSuccess(message) {
    showMessage("success", message, 5000);
}

/**
 * Show info message
 */
export function showInfo(message) {
    showMessage("info", message, 5000);
}

/**
 * Show warning message
 */
export function showWarning(message) {
    showMessage("warning", message, 6000);
}

/**
 * Set loading state on UI
 */
export function setLoading(isLoading) {
    const form = document.getElementById("shift-form");
    if (!form) return;
    
    if (isLoading) {
        form.classList.add("loading");
        document.querySelectorAll("button").forEach((btn) => {
            btn.disabled = true;
        });
    } else {
        form.classList.remove("loading");
        document.querySelectorAll("button").forEach((btn) => {
            btn.disabled = false;
        });
    }
}

/**
 * Update field label (e.g., after workplace selection)
 */
export function updateFieldLabel(fieldName, label) {
    const labelEl = document.querySelector(`label[for="shift-${fieldName}"]`);
    if (labelEl) {
        labelEl.textContent = label;
    }
}

/**
 * Show validation errors on form
 * This delegates to form-controller which handles error display
 */
export function showValidationErrors(issues) {
    if (typeof window.FormController?.showValidationErrors === 'function') {
        return window.FormController.showValidationErrors(issues);
    }
    if (typeof window.showValidationErrors === 'function') {
        return window.showValidationErrors(issues);
    }
}

/**
 * Clear validation errors from form
 */
export function clearValidationErrors() {
    if (typeof window.FormController?.clearValidationErrors === 'function') {
        return window.FormController.clearValidationErrors();
    }
    if (typeof window.clearValidationErrors === 'function') {
        return window.clearValidationErrors();
    }
}

/**
 * Update guided step display
 */
export function updateGuidedStep(stepNumber, stepElement) {
    if (typeof window.updateGuidedStepDisplay === 'function') {
        window.updateGuidedStepDisplay(stepNumber, stepElement);
    }
}

/**
 * Scroll element into view
 */
export function scrollIntoView(element, smooth = true) {
    if (element) {
        element.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
    }
}

/**
 * Focus element and scroll into view
 */
export function focusAndScroll(element) {
    if (element) {
        element.focus();
        scrollIntoView(element);
    }
}
