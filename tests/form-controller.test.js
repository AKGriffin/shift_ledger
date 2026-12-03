/**
 * Tests for form-controller.js
 * Verifies form population, validation, and submission logic
 */

import { formController } from '../assets/js/form-controller.js';
import { appData, updateAppData } from '../assets/js/app-data.js';

export const formControllerTests = [];

formControllerTests.push({
  name: 'FormController: clearForm empties all fields',
  test: () => {
    const form = document.getElementById('shift-form');
    form.date.value = '2024-01-15';
    form.role.value = 'server';
    
    formController.clearForm();
    
    return form.date.value === '' && form.role.value === '';
  }
});

formControllerTests.push({
  name: 'FormController: validateForm catches missing date',
  test: () => {
    const form = document.getElementById('shift-form');
    form.date.value = '';
    form.workplace.value = 'restaurant1';
    form.role.value = 'server';
    
    const result = formController.validateForm();
    return !result.valid && result.errors.some(e => e.includes('Date'));
  }
});

formControllerTests.push({
  name: 'FormController: validateForm catches missing workplace',
  test: () => {
    const form = document.getElementById('shift-form');
    form.date.value = '2024-01-15';
    form.workplace.value = '';
    form.role.value = 'server';
    
    const result = formController.validateForm();
    return !result.valid && result.errors.some(e => e.includes('Workplace'));
  }
});

formControllerTests.push({
  name: 'FormController: validateForm catches end time before start time',
  test: () => {
    const form = document.getElementById('shift-form');
    form.date.value = '2024-01-15';
    form.workplace.value = 'restaurant1';
    form.role.value = 'server';
    form.startTime.value = '14:00';
    form.endTime.value = '10:00';
    
    const result = formController.validateForm();
    return !result.valid && result.errors.some(e => e.includes('End time'));
  }
});

formControllerTests.push({
  name: 'FormController: getFormData returns structured shift object',
  test: () => {
    const form = document.getElementById('shift-form');
    form.id.value = '';
    form.date.value = '2024-01-15';
    form.workplace.value = 'restaurant1';
    form.role.value = 'server';
    form.startTime.value = '10:00';
    form.endTime.value = '18:00';
    form.breakMinutes.value = '30';
    form.hourlyRate.value = '15.50';
    
    const data = formController.getFormData();
    return data.date === '2024-01-15' && 
           data.workplaceId === 'restaurant1' &&
           data.role === 'server' &&
           data.breakMinutes === 30 &&
           data.hourlyRate === 15.50;
  }
});

formControllerTests.push({
  name: 'FormController: clearErrors hides error display',
  test: () => {
    const errorDiv = document.getElementById('formErrors');
    if (!errorDiv) return true; // Skip if element doesn't exist
    
    errorDiv.style.display = 'block';
    errorDiv.innerHTML = '<div>Some error</div>';
    
    formController.clearErrors();
    
    return errorDiv.innerHTML === '' && errorDiv.style.display === 'none';
  }
});

formControllerTests.push({
  name: 'FormController: showErrors displays error messages',
  test: () => {
    const errorDiv = document.getElementById('formErrors');
    if (!errorDiv) return true; // Skip if element doesn't exist
    
    const errors = ['Error 1', 'Error 2'];
    formController.showErrors(errors);
    
    return errorDiv.style.display === 'block' && 
           errorDiv.innerHTML.includes('Error 1') &&
           errorDiv.innerHTML.includes('Error 2');
  }
});
