/**
 * ViewRenderer - Handles all DOM updates and UI state rendering
 * Extracted from script.js to separate rendering concerns
 */

import { appData } from './app-data.js';
import { getShifts, getWorkplaces } from './shift-repository.js';

class ViewRenderer {
  constructor() {
    this.cacheSelectors();
  }

  /**
   * Cache DOM selectors for performance
   */
  cacheSelectors() {
    this.elements = {
      shiftList: document.getElementById('shiftList'),
      dashboard: document.getElementById('dashboard'),
      shiftForm: document.getElementById('shiftForm'),
      entryContainer: document.getElementById('entryContainer'),
      formErrors: document.getElementById('formErrors'),
      workplaceSelect: document.getElementById('shiftForm')?.workplace,
      workplaceHeader: document.getElementById('workplaceHeader'),
      statsContainer: document.getElementById('stats'),
    };
  }

  /**
   * Render the complete view based on current app state
   */
  render() {
    this.renderShiftList();
    this.renderDashboard();
    this.renderWorkplaceSelector();
  }

  /**
   * Render list of all shifts
   */
  renderShiftList() {
    if (!this.elements.shiftList) return;

    const shifts = getShifts();
    if (shifts.length === 0) {
      this.elements.shiftList.innerHTML = '<div class="empty-state">No shifts recorded yet</div>';
      return;
    }

    const html = shifts
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .map(shift => this.renderShiftListItem(shift))
      .join('');

    this.elements.shiftList.innerHTML = html;
  }

  /**
   * Render single shift list item
   */
  renderShiftListItem(shift) {
    const earnings = (shift.hours || 0) * (shift.hourlyRate || 0);
    const isEditing = appData.editingShiftId === shift.id;

    return `
      <div class="shift-item ${isEditing ? 'editing' : ''}">
        <div class="shift-date">${shift.date}</div>
        <div class="shift-details">
          <div class="shift-workplace">${shift.workplaceId}</div>
          <div class="shift-time">${shift.startTime} - ${shift.endTime}</div>
          <div class="shift-role">${shift.role}</div>
        </div>
        <div class="shift-earnings">$${earnings.toFixed(2)}</div>
        <div class="shift-actions">
          <button class="edit-btn" data-shift-id="${shift.id}">Edit</button>
          <button class="delete-btn" data-shift-id="${shift.id}">Delete</button>
        </div>
      </div>
    `;
  }

  /**
   * Render dashboard/summary stats
   */
  renderDashboard() {
    if (!this.elements.dashboard) return;

    const shifts = getShifts();
    const stats = this.calculateStats(shifts);

    const html = `
      <div class="stats">
        <div class="stat-card">
          <div class="stat-label">Total Shifts</div>
          <div class="stat-value">${stats.shiftCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Hours</div>
          <div class="stat-value">${stats.totalHours.toFixed(1)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Earnings</div>
          <div class="stat-value">$${stats.totalEarnings.toFixed(2)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Average Hourly Rate</div>
          <div class="stat-value">$${stats.avgRate.toFixed(2)}</div>
        </div>
      </div>
    `;

    this.elements.dashboard.innerHTML = html;
  }

  /**
   * Calculate dashboard statistics
   */
  calculateStats(shifts) {
    const shiftCount = shifts.length;
    const totalHours = shifts.reduce((sum, s) => sum + (s.hours || 0), 0);
    const totalEarnings = shifts.reduce((sum, s) => sum + ((s.hours || 0) * (s.hourlyRate || 0)), 0);
    const avgRate = shiftCount > 0 ? totalEarnings / totalHours : 0;

    return { shiftCount, totalHours, totalEarnings, avgRate };
  }

  /**
   * Render workplace selector options
   */
  renderWorkplaceSelector() {
    if (!this.elements.workplaceSelect) return;

    const workplaces = getWorkplaces();
    const currentValue = this.elements.workplaceSelect.value;

    const html = workplaces
      .map(wp => `<option value="${wp.id}">${wp.name}</option>`)
      .join('');

    this.elements.workplaceSelect.innerHTML = html;
    this.elements.workplaceSelect.value = currentValue;
  }

  /**
   * Show error message
   */
  showError(message) {
    if (!this.elements.formErrors) return;
    this.elements.formErrors.innerHTML = `<div class="error">${message}</div>`;
    this.elements.formErrors.style.display = 'block';
  }

  /**
   * Clear error display
   */
  clearError() {
    if (!this.elements.formErrors) return;
    this.elements.formErrors.innerHTML = '';
    this.elements.formErrors.style.display = 'none';
  }

  /**
   * Update DOM element visibility/state
   */
  updateUIState(state) {
    if (state.entryMode === 'none') {
      this.hideFormEntry();
    } else {
      this.showFormEntry(state.entryMode);
    }
  }

  /**
   * Show form entry panel
   */
  showFormEntry(mode) {
    if (!this.elements.entryContainer) return;
    this.elements.entryContainer.style.display = 'block';
    this.elements.entryContainer.setAttribute('data-mode', mode);
  }

  /**
   * Hide form entry panel
   */
  hideFormEntry() {
    if (!this.elements.entryContainer) return;
    this.elements.entryContainer.style.display = 'none';
  }
}

export const viewRenderer = new ViewRenderer();
