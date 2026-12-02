/**
 * EventRegistry - Centralized event handler registration
 * Extracted from script.js to provide single point of control for all event handlers
 */

import { entryCoordinator } from './entry-coordinator.js';
import { formController } from './form-controller.js';
import { viewRenderer } from './view-renderer.js';
import { getShifts, deleteShift } from './shift-repository.js';

class EventRegistry {
  constructor() {
    this.handlers = new Map();
    this.initialized = false;
  }

  /**
   * Initialize all event handlers
   */
  initialize() {
    if (this.initialized) return;

    this.registerFormEvents();
    this.registerListEvents();
    this.registerEntryEvents();
    this.registerDOMEvents();

    this.initialized = true;
  }

  /**
   * Register all form-related events
   */
  registerFormEvents() {
    const form = document.getElementById('shiftForm');
    if (!form) return;

    // Form input change - mark as dirty
    form.addEventListener('change', () => {
      entryCoordinator.markFormDirty();
    });

    form.addEventListener('input', () => {
      entryCoordinator.markFormDirty();
    });

    // Form submission
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const result = await formController.submitForm();
      if (result.success) {
        viewRenderer.render();
        entryCoordinator.exitEntry();
      } else {
        formController.showErrors([result.error]);
      }
    });
  }

  /**
   * Register events for shift list (edit/delete buttons)
   */
  registerListEvents() {
    const shiftList = document.getElementById('shiftList');
    if (!shiftList) return;

    // Event delegation for edit buttons
    shiftList.addEventListener('click', (e) => {
      if (e.target.classList.contains('edit-btn')) {
        const shiftId = e.target.dataset.shiftId;
        entryCoordinator.startEditEntry(shiftId);
      }

      if (e.target.classList.contains('delete-btn')) {
        const shiftId = e.target.dataset.shiftId;
        this.handleDeleteShift(shiftId);
      }
    });
  }

  /**
   * Register entry coordinator state change listeners
   */
  registerEntryEvents() {
    entryCoordinator.subscribe((state) => {
      viewRenderer.updateUIState(state);
      viewRenderer.render();
    });
  }

  /**
   * Register other DOM events
   */
  registerDOMEvents() {
    // New entry button
    const newBtn = document.getElementById('newShiftBtn');
    if (newBtn) {
      newBtn.addEventListener('click', () => {
        entryCoordinator.startNewEntry();
      });
    }

    // Cancel entry button
    const cancelBtn = document.getElementById('cancelEntryBtn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        if (entryCoordinator.isFormDirty()) {
          if (!confirm('Discard unsaved changes?')) {
            return;
          }
        }
        entryCoordinator.exitEntry();
      });
    }
  }

  /**
   * Handle shift deletion
   */
  async handleDeleteShift(shiftId) {
    if (!confirm('Delete this shift? This cannot be undone.')) {
      return;
    }

    try {
      await deleteShift(shiftId);
      viewRenderer.render();
      entryCoordinator.exitEntry();
    } catch (error) {
      viewRenderer.showError(`Failed to delete shift: ${error.message}`);
    }
  }

  /**
   * Register a custom event handler
   */
  register(selector, eventType, handler) {
    const key = `${selector}:${eventType}`;
    const element = document.querySelector(selector);
    if (!element) return;

    element.addEventListener(eventType, handler);
    this.handlers.set(key, { element, eventType, handler });
  }

  /**
   * Unregister event handler
   */
  unregister(selector, eventType) {
    const key = `${selector}:${eventType}`;
    const handler = this.handlers.get(key);
    if (!handler) return;

    handler.element.removeEventListener(handler.eventType, handler.handler);
    this.handlers.delete(key);
  }

  /**
   * Clear all registered handlers
   */
  destroy() {
    this.handlers.forEach(({ element, eventType, handler }) => {
      element.removeEventListener(eventType, handler);
    });
    this.handlers.clear();
    this.initialized = false;
  }
}

export const eventRegistry = new EventRegistry();
