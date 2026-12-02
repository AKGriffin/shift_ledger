/**
 * Event Registry Module
 * Centralized registration of all event listeners
 * Makes it easy to find, add, and modify event handlers
 */

/**
 * Register all event listeners
 * This should be called during app initialization
 */
export function registerAllEventHandlers() {
    registerFormEventHandlers();
    registerEntryEventHandlers();
    registerNavigationEventHandlers();
    registerReportEventHandlers();
    registerSettingsEventHandlers();
    registerBackupEventHandlers();
    registerHistoryFilterEventHandlers();
    registerDOMEventHandlers();
}

/**
 * Register form-related event handlers
 */
function registerFormEventHandlers() {
    const form = document.getElementById("shift-form");
    if (!form) return;
    
    // Form submission
    form.addEventListener("submit", (event) => {
        if (typeof window.handleFormSubmit === 'function') {
            window.handleFormSubmit(event);
        }
    });
    
    // Form input (auto-save draft, mark dirty, etc.)
    form.addEventListener("input", (event) => {
        if (typeof window.handleFormInput === 'function') {
            window.handleFormInput(event);
        }
    });
    
    // Form change (validation, field updates)
    form.addEventListener("change", (event) => {
        if (typeof window.handleFormChange === 'function') {
            window.handleFormChange(event);
        }
    });
    
    // Form blur (field validation, cleanup)
    form.addEventListener("blur", (event) => {
        if (typeof window.handleFieldBlur === 'function') {
            window.handleFieldBlur(event);
        }
    }, true); // Use capture phase for blur
    
    // Meal period changes
    const mealPeriodSelect = document.getElementById("shift-meal-period");
    mealPeriodSelect?.addEventListener("change", () => {
        if (typeof window.updateMealPeriodFields === 'function') {
            window.updateMealPeriodFields();
        }
    });
    
    // Report checkbox changes
    document.getElementById("shift-no-sales-report")?.addEventListener("change", () => {
        if (typeof window.updateMealPeriodFields === 'function') {
            window.updateMealPeriodFields();
        }
    });
    
    document.getElementById("shift-no-tips-report")?.addEventListener("change", () => {
        if (typeof window.updateMealPeriodFields === 'function') {
            window.updateMealPeriodFields();
        }
    });
}

/**
 * Register entry-related event handlers
 */
function registerEntryEventHandlers() {
    document.getElementById("start-entry-btn")?.addEventListener("click", () => {
        if (typeof window.startShiftEntry === 'function') {
            window.startShiftEntry();
        }
    });
    
    document.getElementById("save-shift")?.addEventListener("click", (event) => {
        event.preventDefault();
        const form = document.getElementById("shift-form");
        form?.dispatchEvent(new Event("submit", { bubbles: true }));
    });
    
    document.getElementById("delete-shift")?.addEventListener("click", () => {
        if (typeof window.showDeleteConfirmation === 'function') {
            window.showDeleteConfirmation();
        }
    });
    
    document.getElementById("cancel-entry")?.addEventListener("click", () => {
        if (typeof window.cancelCurrentEntry === 'function') {
            window.cancelCurrentEntry();
        }
    });
}

/**
 * Register navigation event handlers
 */
function registerNavigationEventHandlers() {
    document.getElementById("view-dashboard")?.addEventListener("click", () => {
        if (typeof window.appNavigation?.showView === 'function') {
            window.appNavigation.showView("dashboard");
        }
    });
    
    document.getElementById("view-history")?.addEventListener("click", () => {
        if (typeof window.appNavigation?.showView === 'function') {
            window.appNavigation.showView("history");
        }
    });
    
    document.getElementById("view-entry")?.addEventListener("click", () => {
        if (typeof window.appNavigation?.showView === 'function') {
            window.appNavigation.showView("entry");
        }
    });
    
    document.getElementById("view-settings")?.addEventListener("click", () => {
        if (typeof window.appNavigation?.showView === 'function') {
            window.appNavigation.showView("settings");
        }
    });
}

/**
 * Register report-related event handlers
 */
function registerReportEventHandlers() {
    const flexibleReportList = document.getElementById("shift-flexible-reports");
    if (!flexibleReportList) return;
    
    // Report list changes
    flexibleReportList.addEventListener("input", () => {
        if (typeof window.updateFlexibleReportSummary === 'function') {
            window.updateFlexibleReportSummary();
        }
    });
    
    flexibleReportList.addEventListener("change", (event) => {
        if (typeof window.handleReportEditorChange === 'function') {
            window.handleReportEditorChange(event);
        }
    });
    
    // Add report button
    document.getElementById("add-report-btn")?.addEventListener("click", () => {
        if (typeof window.addFlexibleReport === 'function') {
            window.addFlexibleReport();
        }
    });
}

/**
 * Register settings-related event handlers
 */
function registerSettingsEventHandlers() {
    const visualStyleSelect = document.getElementById("visual-style-setting");
    visualStyleSelect?.addEventListener("change", () => {
        if (typeof window.updateSetting === 'function') {
            window.updateSetting("visualStyle", visualStyleSelect.value);
        }
    });
    
    const colorModeSelect = document.getElementById("color-mode-setting");
    colorModeSelect?.addEventListener("change", () => {
        if (typeof window.updateSetting === 'function') {
            window.updateSetting("colorMode", colorModeSelect.value);
        }
    });
}

/**
 * Register backup/restore event handlers
 */
function registerBackupEventHandlers() {
    document.getElementById("export-backup")?.addEventListener("click", () => {
        if (typeof window.exportBackup === 'function') {
            window.exportBackup();
        }
    });
    
    document.getElementById("import-backup")?.addEventListener("click", () => {
        if (typeof window.handleImportBackup === 'function') {
            window.handleImportBackup();
        }
    });
}

/**
 * Register history filter event handlers
 */
function registerHistoryFilterEventHandlers() {
    const historySection = document.getElementById("history-section");
    if (!historySection) return;
    
    // Sort/filter changes trigger re-render
    historySection.addEventListener("change", () => {
        if (typeof window.renderPreviousShifts === 'function') {
            window.renderPreviousShifts();
        }
    });
}

/**
 * Register global DOM event handlers
 */
function registerDOMEventHandlers() {
    // Document-wide keypress handling
    document.addEventListener("keydown", (event) => {
        // Escape key cancels entry
        if (event.key === "Escape") {
            if (typeof window.getEditingShift === 'function' && window.getEditingShift()) {
                if (typeof window.cancelCurrentEntry === 'function') {
                    window.cancelCurrentEntry();
                }
            }
        }
    });
    
    // Page visibility (auto-hide draft when page hidden, etc.)
    document.addEventListener("visibilitychange", () => {
        if (typeof window.handleVisibilityChange === 'function') {
            window.handleVisibilityChange();
        }
    });
}
