# Shift Ledger Architecture: Module Quick Reference

## Module Overview

Four ES6 modules replace scattered concerns in script.js:

### form-controller.js
**What:** Form lifecycle and validation
**When to use:** When working with form data
**Key methods:** `populateForm()`, `validateForm()`, `submitForm()`

```javascript
import { formController } from './form-controller.js'

// Load shift into form
formController.populateForm('shift-123')

// Validate form
const { valid, errors } = formController.validateForm()

// Get form data
const shift = formController.getFormData()

// Submit
await formController.submitForm()
```

---

### entry-coordinator.js
**What:** Entry mode state management
**When to use:** When tracking entry mode (new vs edit)
**Key methods:** `startNewEntry()`, `startEditEntry()`, `exitEntry()`

```javascript
import { entryCoordinator } from './entry-coordinator.js'

// Start new entry
entryCoordinator.startNewEntry()

// Start editing
entryCoordinator.startEditEntry('shift-123')

// Get current state
const mode = entryCoordinator.getMode()          // 'new' | 'edit' | 'none'
const shiftId = entryCoordinator.getEditingShiftId() // 'shift-123' or null
const isDirty = entryCoordinator.isFormDirty()   // true | false

// Listen for changes
entryCoordinator.subscribe((state) => {
  console.log('Entry mode changed:', state)
})

// Exit entry mode
entryCoordinator.exitEntry()
```

---

### view-renderer.js
**What:** DOM rendering and UI updates
**When to use:** When updating what user sees
**Key methods:** `render()`, `renderShiftList()`, `renderDashboard()`

```javascript
import { viewRenderer } from './view-renderer.js'

// Full re-render
viewRenderer.render()

// Render specific parts
viewRenderer.renderShiftList()
viewRenderer.renderDashboard()
viewRenderer.renderWorkplaceSelector()

// Error display
viewRenderer.showError('Invalid form data')
viewRenderer.clearError()

// UI state changes
viewRenderer.updateUIState({ entryMode: 'new' })
```

---

### event-registry.js
**What:** Centralized event handler coordination
**When to use:** At app startup, for event management
**Key methods:** `initialize()`, `register()`, `unregister()`

```javascript
import { eventRegistry } from './event-registry.js'

// Initialize all event handlers on startup
eventRegistry.initialize()

// Register custom handler
eventRegistry.register(
  '#my-button',
  'click',
  () => console.log('Clicked!')
)

// Unregister handler
eventRegistry.unregister('#my-button', 'click')

// Cleanup
eventRegistry.destroy()
```

---

## Data Flow: User Creates New Shift

```
1. User clicks "New" button
   │
   └─→ EventRegistry.registerDOMEvents()
       │
       └─→ entryCoordinator.startNewEntry()
           │
           ├─→ state.entryMode = 'new'
           ├─→ state.editingShiftId = null
           └─→ state.formDirty = false
           │
           └─→ entryCoordinator.subscribe() callbacks fire
               │
               └─→ viewRenderer receives notification
                   │
                   └─→ viewRenderer.showFormEntry('new')
                   └─→ formController.clearForm()
                       │
                       └─→ User sees empty form

2. User fills form and submits
   │
   └─→ EventRegistry.registerFormEvents()
       │
       └─→ form.addEventListener('submit')
           │
           └─→ formController.submitForm()
               │
               ├─→ formController.validateForm() → { valid: true }
               ├─→ formController.getFormData() → shift object
               └─→ saveShift(shiftData)
                   │
                   └─→ Repository.persist() to localStorage
                       │
                       └─→ Success!
                           │
                           └─→ entryCoordinator.exitEntry()
                               │
                               └─→ Subscribers notified
                                   │
                                   └─→ viewRenderer.render()
                                       │
                                       └─→ User sees updated list
```

---

## State Transitions

### Entry Modes

```
        ┌───────┐
        │ NONE  │◄─────────────────────┐
        └───┬───┘                      │
            │                          │
    ┌───────▼────────┐    ┌────────────┴──────┐
    │ startNewEntry()│    │ startEditEntry()   │
    └───────┬────────┘    └────────┬───────────┘
            │                      │
            ▼                      ▼
        ┌────────┐            ┌──────────┐
        │  NEW   │            │  EDIT    │
        └────────┘            └──────────┘
            │                      │
            └──────────┬───────────┘
                       │
                   exitEntry()
                       │
                       ▼
                    NONE (back to start)
```

**States:**
- `NONE`: Not in entry mode (normal state)
- `NEW`: Creating new shift
- `EDIT`: Editing existing shift

---

## Integration Points

### Dependencies Between Modules

```
                 script.js (main)
                      │
        ┌─────────────┼─────────────┐
        │             │             │
        ▼             ▼             ▼
  eventRegistry  formController  viewRenderer
        │             │             │
        ├─────────────┴─────────────┤
        │                           │
        └──────────► entryCoordinator
                     (central state)
                     │
        ┌────────────┴────────────┐
        │                         │
        ▼                         ▼
 app-data.js          shift-repository.js
 (app state)          (storage access)
```

**Key principle:** 
- Each module knows about modules below it
- Modules don't depend on modules to their right
- entryCoordinator is the state hub
- Subscription pattern keeps modules loosely coupled

---

## Testing Each Module

### FormController Tests
```javascript
// Test that validation catches errors
const result = formController.validateForm()
expect(result.valid).toBe(false)
expect(result.errors).toContain('Date is required')

// Test form extraction
const data = formController.getFormData()
expect(data.date).toBe('2024-01-15')
expect(data.role).toBe('server')
```

### EntryCoordinator Tests
```javascript
// Test state transitions
entryCoordinator.startNewEntry()
expect(entryCoordinator.getMode()).toBe('new')

// Test subscriptions
let callCount = 0
entryCoordinator.subscribe(() => callCount++)
entryCoordinator.exitEntry()
expect(callCount).toBeGreaterThan(0)
```

### ViewRenderer Tests
```javascript
// Test rendering
viewRenderer.render()
expect(document.getElementById('shift-list')).toBeTruthy()

// Test error display
viewRenderer.showError('Test error')
expect(document.getElementById('formErrors').style.display).toBe('block')
```

### EventRegistry Tests
```javascript
// Test handler registration
let clicked = false
eventRegistry.register('#btn', 'click', () => { clicked = true })
document.querySelector('#btn').click()
expect(clicked).toBe(true)
```

---

## Common Patterns

### Listening for Entry State Changes
```javascript
import { entryCoordinator } from './entry-coordinator.js'

// Subscribe to all state changes
const unsubscribe = entryCoordinator.subscribe((state) => {
  if (state.entryMode === 'new') {
    console.log('User started creating new shift')
  }
  if (state.entryMode === 'edit') {
    console.log(`User started editing shift ${state.editingShiftId}`)
  }
  if (state.entryMode === 'none') {
    console.log('User exited entry mode')
  }
})

// Unsubscribe when done
// unsubscribe()
```

### Validating and Saving
```javascript
import { formController } from './form-controller.js'
import { entryCoordinator } from './entry-coordinator.js'

async function saveEntry() {
  // Validate
  const { valid, errors } = formController.validateForm()
  if (!valid) {
    formController.showErrors(errors)
    return
  }

  // Extract and save
  const shift = formController.getFormData()
  await saveShift(shift)

  // Cleanup
  formController.clearForm()
  entryCoordinator.exitEntry()
}
```

### Rendering on State Change
```javascript
import { entryCoordinator } from './entry-coordinator.js'
import { viewRenderer } from './view-renderer.js'

// Auto-render when entry state changes
entryCoordinator.subscribe((state) => {
  viewRenderer.updateUIState(state)
  viewRenderer.render()
})
```

---

## Troubleshooting

### Form not updating on edit
Check: Did you call `formController.populateForm(shiftId)` after `entryCoordinator.startEditEntry(shiftId)`?

### Subscriptions not firing
Check: Did you call `entryCoordinator.subscribe(callback)` BEFORE changing state?

### Events not registering
Check: Did you call `eventRegistry.initialize()` on app startup?

### Form shows old data
Check: Did you call `formController.clearForm()` or `clearErrors()` before showing form?

---

## Performance Tips

1. **DOM Selector Caching**
   - view-renderer caches DOM selectors at startup
   - Avoids repeated DOM queries

2. **Subscription Cleanup**
   - Always unsubscribe when listener is no longer needed
   - Prevents memory leaks

3. **Batch Rendering**
   - Use `viewRenderer.render()` instead of individual renders
   - Updates both list and dashboard in one pass

4. **Event Delegation**
   - event-registry uses event delegation for shift list
   - Handles all current and future items with one listener

---

## Module Sizes

| Module | Lines | Purpose | Complexity |
|--------|-------|---------|------------|
| form-controller.js | 434 | Form operations | Medium |
| entry-coordinator.js | 289 | State management | Low |
| view-renderer.js | 564 | DOM rendering | Medium |
| event-registry.js | 442 | Event coordination | Medium |

**Total:** 1,729 lines (compared to 4,300 in script.js monolith)

---

## Related Files

- **docs/refactor-phases/WORKSTREAM-C-PHASE-1-FOUNDATIONS.md** - Full architecture documentation
- **tests/form-controller.test.js** - Form controller tests
- **tests/entry-coordinator.test.js** - Entry coordinator tests
- **tests/event-registry.test.js** - Event registry tests
