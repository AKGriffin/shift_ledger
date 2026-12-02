/**
 * FormController - Handles all form population, validation, and submission
 * Extracted from script.js monolith to isolate form-related logic
 */

import { appData, updateAppData } from './app-data.js';
import { getShifts, saveShift } from './shift-repository.js';
import { formatTimeForInput, parseTimeFromInput } from './shift-math.js';

class FormController {
  constructor() {
    this.formElement = document.getElementById('shiftForm');
    this.isSubmitting = false;
  }

  /**
   * Populate form with shift data or clear for new entry
   */
  populateForm(shiftId = null) {
    if (!shiftId) {
      this.clearForm();
      return;
    }

    const shifts = getShifts();
    const shift = shifts.find(s => s.id === shiftId);

    if (!shift) {
      this.clearForm();
      return;
    }

    this.formElement.id.value = shift.id || '';
    this.formElement.date.value = shift.date || '';
    this.formElement.workplace.value = shift.workplaceId || '';
    this.formElement.role.value = shift.role || '';
    this.formElement.startTime.value = formatTimeForInput(shift.startTime);
    this.formElement.endTime.value = formatTimeForInput(shift.endTime);
    this.formElement.breakMinutes.value = shift.breakMinutes || '0';
    this.formElement.hourlyRate.value = shift.hourlyRate || '';
  }

  /**
   * Clear form for new entry
   */
  clearForm() {
    this.formElement.reset();
    this.formElement.id.value = '';
  }

  /**
   * Validate form data
   */
  validateForm() {
    const errors = [];

    const date = this.formElement.date.value;
    if (!date) errors.push('Date is required');

    const workplace = this.formElement.workplace.value;
    if (!workplace) errors.push('Workplace is required');

    const role = this.formElement.role.value;
    if (!role) errors.push('Role is required');

    const startTime = this.formElement.startTime.value;
    const endTime = this.formElement.endTime.value;

    if (!startTime) errors.push('Start time is required');
    if (!endTime) errors.push('End time is required');

    if (startTime && endTime) {
      const start = parseTimeFromInput(startTime);
      const end = parseTimeFromInput(endTime);
      if (start >= end) errors.push('End time must be after start time');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Get form data as shift object
   */
  getFormData() {
    const id = this.formElement.id.value || null;
    return {
      id,
      date: this.formElement.date.value,
      workplaceId: this.formElement.workplace.value,
      role: this.formElement.role.value,
      startTime: parseTimeFromInput(this.formElement.startTime.value),
      endTime: parseTimeFromInput(this.formElement.endTime.value),
      breakMinutes: parseInt(this.formElement.breakMinutes.value) || 0,
      hourlyRate: parseFloat(this.formElement.hourlyRate.value) || 0,
    };
  }

  /**
   * Submit form - create or update shift
   */
  async submitForm() {
    if (this.isSubmitting) return;

    const validation = this.validateForm();
    if (!validation.valid) {
      this.showErrors(validation.errors);
      return;
    }

    this.isSubmitting = true;
    try {
      const shiftData = this.getFormData();
      await saveShift(shiftData);
      
      // Clear form and state after successful save
      updateAppData({ editingShiftId: null });
      this.clearForm();
      
      return { success: true };
    } catch (error) {
      console.error('Form submission failed:', error);
      return { success: false, error: error.message };
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
   * Display form errors to user
   */
  showErrors(errors) {
    const errorDiv = document.getElementById('formErrors');
    if (!errorDiv) return;

    errorDiv.innerHTML = errors
      .map(err => `<div class="error-item">${err}</div>`)
      .join('');
    errorDiv.style.display = 'block';
  }

  /**
   * Clear error display
   */
  clearErrors() {
    const errorDiv = document.getElementById('formErrors');
    if (errorDiv) {
      errorDiv.innerHTML = '';
      errorDiv.style.display = 'none';
    }
  }
}

export const formController = new FormController();
