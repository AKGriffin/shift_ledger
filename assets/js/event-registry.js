/**
 * Event Registry Module
 * Centralized registration of all event listeners
 */

(function() {
    'use strict';

    function registerAllEventHandlers() {
        registerFormEventHandlers();
        registerEntryEventHandlers();
        registerNavigationEventHandlers();
        registerReportEventHandlers();
        registerSettingsEventHandlers();
    }

    function registerFormEventHandlers() {
        const form = document.getElementById("shift-form");
        if (!form) return;
        
        form.addEventListener("submit", (event) => {
            if (window.handleFormSubmit) {
                window.handleFormSubmit(event);
            }
        });
        
        form.addEventListener("input", (event) => {
            if (window.handleFormInput) {
                window.handleFormInput(event);
            }
        });
        
        form.addEventListener("change", (event) => {
            if (window.handleFormChange) {
                window.handleFormChange(event);
            }
        });
    }

    function registerEntryEventHandlers() {
        document.getElementById("start-entry-btn")?.addEventListener("click", () => {
            if (window.startShiftEntry) {
                window.startShiftEntry();
            }
        });
        
        document.getElementById("save-shift")?.addEventListener("click", (event) => {
            event.preventDefault();
            const form = document.getElementById("shift-form");
            form?.dispatchEvent(new Event("submit", { bubbles: true }));
        });
        
        document.getElementById("delete-shift")?.addEventListener("click", () => {
            if (window.showDeleteConfirmation) {
                window.showDeleteConfirmation();
            }
        });
        
        document.getElementById("cancel-entry")?.addEventListener("click", () => {
            if (window.cancelCurrentEntry) {
                window.cancelCurrentEntry();
            }
        });
    }

    function registerNavigationEventHandlers() {
        document.getElementById("view-dashboard")?.addEventListener("click", () => {
            if (window.appNavigation?.showView) {
                window.appNavigation.showView("dashboard");
            }
        });
        
        document.getElementById("view-history")?.addEventListener("click", () => {
            if (window.appNavigation?.showView) {
                window.appNavigation.showView("history");
            }
        });
        
        document.getElementById("view-entry")?.addEventListener("click", () => {
            if (window.appNavigation?.showView) {
                window.appNavigation.showView("entry");
            }
        });
        
        document.getElementById("view-settings")?.addEventListener("click", () => {
            if (window.appNavigation?.showView) {
                window.appNavigation.showView("settings");
            }
        });
    }

    function registerReportEventHandlers() {
        const flexibleReportList = document.getElementById("shift-flexible-reports");
        if (!flexibleReportList) return;
        
        flexibleReportList.addEventListener("input", () => {
            if (window.updateFlexibleReportSummary) {
                window.updateFlexibleReportSummary();
            }
        });
        
        flexibleReportList.addEventListener("change", (event) => {
            if (window.handleReportEditorChange) {
                window.handleReportEditorChange(event);
            }
        });
        
        document.getElementById("add-report-btn")?.addEventListener("click", () => {
            if (window.addFlexibleReport) {
                window.addFlexibleReport();
            }
        });
    }

    function registerSettingsEventHandlers() {
        const visualStyleSelect = document.getElementById("visual-style-setting");
        visualStyleSelect?.addEventListener("change", () => {
            if (window.updateSetting) {
                window.updateSetting("visualStyle", visualStyleSelect.value);
            }
        });
        
        const colorModeSelect = document.getElementById("color-mode-setting");
        colorModeSelect?.addEventListener("change", () => {
            if (window.updateSetting) {
                window.updateSetting("colorMode", colorModeSelect.value);
            }
        });
    }

    // Export to window
    window.EventRegistry = {
        registerAllEventHandlers,
    };
})();
