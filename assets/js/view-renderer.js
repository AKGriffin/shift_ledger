/**
 * View Renderer Module
 * Responsible for all DOM rendering and visual updates
 */

(function() {
    'use strict';

    function initViewRenderer() {
        // Any initialization logic for view rendering
    }

    function updateDashboard() {
        if (window.renderDashboard) {
            return window.renderDashboard();
        }
    }

    function updateHistoryView() {
        if (window.renderPreviousShifts) {
            return window.renderPreviousShifts();
        }
    }

    function showMessage(type, message, duration = 5000) {
        if (window.setStatus) {
            return window.setStatus(message, type === "error" || type === "warning");
        }
    }

    function showError(error) {
        const message = error?.message || String(error) || "An error occurred";
        showMessage("error", message, 7000);
    }

    function showSuccess(message) {
        showMessage("success", message, 5000);
    }

    function showInfo(message) {
        showMessage("info", message, 5000);
    }

    function showWarning(message) {
        showMessage("warning", message, 6000);
    }

    function setLoading(isLoading) {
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

    function updateFormVisuals() {
        if (window.updateShiftFormProgression) {
            window.updateShiftFormProgression();
        }
    }

    function populateFormFromShift(shift) {
        if (window.populateForm) {
            return window.populateForm(shift);
        }
    }

    function clearFormFields() {
        if (window.resetForm) {
            return window.resetForm();
        }
    }

    function showValidationErrors(issues) {
        if (window.showValidationErrors) {
            return window.showValidationErrors(issues);
        }
    }

    function clearValidationErrors() {
        if (window.clearValidationErrors) {
            return window.clearValidationErrors();
        }
    }

    function updateReportsList() {
        if (window.updateFlexibleReportSummary) {
            window.updateFlexibleReportSummary();
        }
    }

    function highlightReport(reportId) {
        const report = document.querySelector(`[data-report-id="${reportId}"]`);
        if (report) {
            document.querySelectorAll(".shift-report").forEach((r) => {
                r.classList.remove("highlighted");
            });
            report.classList.add("highlighted");
            report.scrollIntoView({ behavior: "smooth" });
        }
    }

    function updateFieldLabel(fieldName, label) {
        const labelEl = document.querySelector(`label[for="shift-${fieldName}"]`);
        if (labelEl) {
            labelEl.textContent = label;
        }
    }

    function updateGuidedStep(stepNumber, stepElement) {
        if (window.updateGuidedStepDisplay) {
            window.updateGuidedStepDisplay(stepNumber, stepElement);
        }
    }

    function scrollIntoView(element, smooth = true) {
        if (element) {
            element.scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
        }
    }

    function focusAndScroll(element) {
        if (element) {
            element.focus();
            scrollIntoView(element);
        }
    }

    // Export to window
    window.ViewRenderer = {
        initViewRenderer,
        updateDashboard,
        updateHistoryView,
        showMessage,
        showError,
        showSuccess,
        showInfo,
        showWarning,
        setLoading,
        updateFormVisuals,
        populateFormFromShift,
        clearFormFields,
        showValidationErrors,
        clearValidationErrors,
        updateReportsList,
        highlightReport,
        updateFieldLabel,
        updateGuidedStep,
        scrollIntoView,
        focusAndScroll,
    };
})();
