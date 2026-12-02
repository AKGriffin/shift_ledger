/**
 * Shift Ledger - Main Application Entry Point
 * 
 * This ES6 module serves as the application bootstrap.
 * It imports all required modules and initializes the app.
 * 
 * With Vite, this becomes the single entry point for the entire application.
 * All dependencies are properly tracked and bundled.
 */

// ============================================================================
// CORE DOMAIN LOGIC (Business rules, data structures, validation)
// ============================================================================
import('./shift-math.js');
import('./shift-validation.js');
import('./dashboard-summary.js');
import('./shift-history.js');
import('./shift-form-history.js');
import('./shift-normalization.js');
import('./shift-record.js');
import('./shift-report-serialization.js');
import('./shift-report-steps.js');
import('./shift-role-template.js');
import('./shift-worked-periods.js');
import('./shift-guided-position.js');
import('./shift-entry-coordinator.js');
import('./dashboard-coordinator.js');
import('./shift-draft-conversion.js');
import('./shift-presentation.js');
import('./shift-csv.js');

// ============================================================================
// DATA & STATE MANAGEMENT
// ============================================================================
import('./workplaces.js');
import('./backup.js');
import('./settings.js');
import('./app-data.js');
import('./shift-domain.js');

// ============================================================================
// STORAGE & PERSISTENCE
// ============================================================================
import('./shift-loading.js');
import('./shift-draft-repository.js');
import('./json-data-core.js');
import('./storage/local-storage-core.js');
import('./store-core.js');
import('./shift-repository.js');
import('./workplace-shift-linking.js');

// ============================================================================
// APPLICATION FRAMEWORK
// ============================================================================
import('./app-version.js');
import('./app-updates.js');
import('./app-navigation.js');

// ============================================================================
// NEW MODULAR COMPONENTS (Workstream C)
// ============================================================================
import { FormController } from './form-controller.js';
import { EntryCoordinator } from './entry-coordinator.js';
import { ViewRenderer } from './view-renderer.js';
import { EventRegistry } from './event-registry.js';

// ============================================================================
// MAIN APPLICATION LOGIC
// ============================================================================
import('./script.js');

/**
 * Initialize the application
 * Called when DOM is ready
 */
export function initApp() {
  console.log('🚀 Shift Ledger v1.0 initializing...');
  
  // Modules are already imported and initialized above
  // script.js runs and starts the app
}

// ============================================================================
// EXPORT NEW MODULAR COMPONENTS (for use throughout app)
// ============================================================================
export { FormController, EntryCoordinator, ViewRenderer, EventRegistry };

// ============================================================================
// MAKE COMPONENTS AVAILABLE GLOBALLY (for backward compatibility during transition)
// ============================================================================
if (window) {
  window.FormController = FormController;
  window.EntryCoordinator = EntryCoordinator;
  window.ViewRenderer = ViewRenderer;
  window.EventRegistry = EventRegistry;
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
