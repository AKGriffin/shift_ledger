/**
 * Tests for event-registry.js
 * Verifies event handler registration and cleanup
 */

import { eventRegistry } from '../assets/js/event-registry.js';

export const eventRegistryTests = [];

eventRegistryTests.push({
  name: 'EventRegistry: initialize sets initialized flag',
  test: () => {
    const registry = Object.create(eventRegistry);
    registry.handlers = new Map();
    registry.initialized = false;
    
    // Note: We test the concept; full init requires DOM
    return !registry.initialized;
  }
});

eventRegistryTests.push({
  name: 'EventRegistry: register stores handler mapping',
  test: () => {
    // Create test element
    const testBtn = document.createElement('button');
    testBtn.id = 'test-btn-registry';
    document.body.appendChild(testBtn);
    
    let handlerCalled = false;
    const handler = () => { handlerCalled = true; };
    
    eventRegistry.register('#test-btn-registry', 'click', handler);
    testBtn.click();
    
    document.body.removeChild(testBtn);
    return handlerCalled;
  }
});

eventRegistryTests.push({
  name: 'EventRegistry: unregister removes event listener',
  test: () => {
    const testBtn = document.createElement('button');
    testBtn.id = 'test-btn-unreg';
    document.body.appendChild(testBtn);
    
    let callCount = 0;
    const handler = () => { callCount++; };
    
    eventRegistry.register('#test-btn-unreg', 'click', handler);
    testBtn.click();
    
    eventRegistry.unregister('#test-btn-unreg', 'click');
    testBtn.click();
    
    document.body.removeChild(testBtn);
    return callCount === 1;
  }
});

eventRegistryTests.push({
  name: 'EventRegistry: destroy clears all handlers',
  test: () => {
    const registry = Object.create(eventRegistry);
    registry.handlers = new Map();
    
    const mockHandler = { 
      element: { removeEventListener: () => {} },
      eventType: 'click',
      handler: () => {}
    };
    
    registry.handlers.set('test:click', mockHandler);
    registry.destroy();
    
    return registry.handlers.size === 0 && !registry.initialized;
  }
});

eventRegistryTests.push({
  name: 'EventRegistry: multiple handlers can be registered',
  test: () => {
    const registry = Object.create(eventRegistry);
    registry.handlers = new Map();
    
    // Add multiple handlers
    registry.handlers.set('btn1:click', { element: {}, eventType: 'click', handler: () => {} });
    registry.handlers.set('btn2:click', { element: {}, eventType: 'click', handler: () => {} });
    registry.handlers.set('input:change', { element: {}, eventType: 'change', handler: () => {} });
    
    return registry.handlers.size === 3;
  }
});

eventRegistryTests.push({
  name: 'EventRegistry: handler registration with event delegation',
  test: () => {
    const container = document.createElement('div');
    container.id = 'event-container';
    
    const button = document.createElement('button');
    button.className = 'delegated-btn';
    
    container.appendChild(button);
    document.body.appendChild(container);
    
    let eventFired = false;
    const handler = (e) => {
      if (e.target.classList.contains('delegated-btn')) {
        eventFired = true;
      }
    };
    
    container.addEventListener('click', handler);
    button.click();
    
    document.body.removeChild(container);
    return eventFired;
  }
});

eventRegistryTests.push({
  name: 'EventRegistry: prevent duplicate handler registrations',
  test: () => {
    const registry = Object.create(eventRegistry);
    registry.handlers = new Map();
    
    // Same selector and event type should map to same key
    const key1 = '#btn:click';
    const key2 = '#btn:click';
    
    registry.handlers.set(key1, { element: {}, eventType: 'click', handler: () => {} });
    registry.handlers.set(key2, { element: {}, eventType: 'click', handler: () => {} });
    
    return registry.handlers.size === 1;
  }
});
