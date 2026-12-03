# Vitest Migration: Before/After Examples

This document shows how to convert each type of test from the old harness to Vitest.

## Table of Contents
1. [Basic Structure](#basic-structure)
2. [DOM Queries](#dom-queries)
3. [Events & Interactions](#events--interactions)
4. [Form Filling](#form-filling)
5. [Navigation](#navigation)
6. [Async Operations](#async-operations)
7. [State Verification](#state-verification)

---

## Basic Structure

### BEFORE (Old Harness)
```javascript
import { describe, test, expect } from "./assert.js";
import { withApp, makeShift } from "./app-harness.js";

describe("Feature Group", () => {
    test("does something", () => withApp({
        shifts: [makeShift()],
    }, async (harness) => {
        // Test code here
        expect(something).toBe(true);
    }));
});
```

### AFTER (Vitest)
```javascript
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { createTestApp, createShift } from './vitest-test-utils.js';

describe('Feature Group', () => {
    let app;

    beforeEach(async () => {
        app = await createTestApp({
            shifts: [createShift()],
        });
    });

    afterEach(() => {
        app.cleanup();
    });

    test('does something', async () => {
        // Test code here
        expect(something).toBe(true);
    });
});
```

**Key Changes:**
- Replace custom imports with 'vitest'
- Use beforeEach/afterEach instead of withApp callback
- Call createTestApp() with options
- Call app.cleanup() in afterEach
- Tests are now naturally async

---

## DOM Queries

### BEFORE (Old Harness)
```javascript
test("queries elements", () => withApp({}, ({ element, elements }) => {
    const header = element("#header");
    const buttons = elements("button");
    
    expect(header.textContent).toContain("Title");
    expect(buttons).toHaveLength(5);
}));
```

### AFTER (Vitest)
```javascript
test('queries elements', async () => {
    const header = app.querySelector("#header");
    const buttons = app.querySelectorAll("button");
    
    expect(header.textContent).toContain("Title");
    expect(buttons).toHaveLength(5);
});
```

**Key Changes:**
- `element()` → `app.querySelector()` (throws if not found)
- `elements()` → `app.querySelectorAll()` (returns array)

---

## Events & Interactions

### BEFORE (Old Harness)
```javascript
test("clicks and fires events", () => withApp({}, ({ element, fire }) => {
    const button = element("#my-button");
    button.click();
    
    const input = element("#my-input");
    input.value = "new value";
    fire(input, "change");
    
    expect(something).toBe(true);
}));
```

### AFTER (Vitest)
```javascript
test('clicks and fires events', async () => {
    // Click
    app.click("#my-button");
    
    // Set value and fire events
    app.setValue("#my-input", "new value");
    
    expect(something).toBe(true);
});
```

**Key Changes:**
- `element().click()` → `app.click(selector)`
- `fire(element, 'change')` → `app.setValue(selector, value)` (auto-fires)
- setValue() fires both 'change' and 'input' events

**Manual Event Dispatch (if needed):**
```javascript
const input = app.querySelector("#input");
input.value = "value";
input.dispatchEvent(new Event('custom', { bubbles: true }));
```

---

## Form Filling

### BEFORE (Old Harness)
```javascript
test("fills a form", () => withApp({}, ({ openView, element, fire }) => {
    openView("new-shift");
    
    const dateInput = element("#shift-date");
    dateInput.value = "2026-10-20";
    fire(dateInput, "input");
    
    const timeInput = element("#shift-time");
    timeInput.value = "09:00";
    fire(timeInput, "input");
    
    expect(dateInput.value).toBe("2026-10-20");
}));
```

### AFTER (Vitest)
```javascript
test('fills a form', async () => {
    app.openView("new-shift");
    
    // Set individual values
    app.setValue("#shift-date", "2026-10-20");
    app.setValue("#shift-time", "09:00");
    
    // Or use fillForm helper for multiple at once
    app.fillForm({
        date: "2026-10-20",
        time: "09:00",
    });
    
    expect(app.querySelector("#shift-date").value).toBe("2026-10-20");
});
```

**Key Changes:**
- `setValue(selector, value)` - fires events automatically
- `fillForm(object)` - fills multiple fields at once
- Much cleaner and less boilerplate

---

## Navigation

### BEFORE (Old Harness)
```javascript
test("navigates to views", () => withApp({}, ({ openView, element, doc }) => {
    expect(doc.title).toBe("Dashboard · Shift Ledger");
    
    openView("settings");
    
    expect(doc.title).toBe("Settings · Shift Ledger");
    expect(element("#settings").classList.contains("is-visible")).toBe(true);
}));
```

### AFTER (Vitest)
```javascript
test('navigates to views', async () => {
    expect(app.document.title).toContain("Dashboard");
    
    app.openView("settings");
    
    expect(app.document.title).toContain("Settings");
    expect(app.hasClass("#settings", "is-visible")).toBe(true);
});
```

**Key Changes:**
- `doc` → `app.document`
- `element()` → `app.querySelector()` or helpers
- `hasClass()` helper available for class checks

---

## Async Operations

### BEFORE (Old Harness)
```javascript
test("waits for async operations", () => withApp({}, async (harness) => {
    harness.click("#save-button");
    
    // Manual polling (bad)
    await new Promise(r => setTimeout(r, 1000));
    
    expect(harness.element("#message").textContent).toContain("Saved");
}));
```

### AFTER (Vitest)
```javascript
test('waits for async operations', async () => {
    app.click("#save-button");
    
    // Wait for specific element
    await app.waitForElement("#message");
    
    // Or wait for specific text
    await app.waitForText("#message", "Saved");
    
    // Or generic settlement (if needed)
    await app.waitForSettlement(500);
    
    expect(app.getText("#message")).toContain("Saved");
});
```

**Key Changes:**
- `waitForElement(selector)` - waits for element to appear
- `waitForText(selector, text)` - waits for text to appear
- `waitForSettlement(ms)` - generic wait
- Much more reliable than manual setTimeout

---

## State Verification

### BEFORE (Old Harness)
```javascript
test("verifies saved state", () => withApp({
    shifts: [makeShift({ date: "2026-10-20" })],
}, ({ getState, getStore }) => {
    const shifts = getState().shifts;
    
    expect(shifts).toHaveLength(1);
    expect(shifts[0].date).toBe("2026-10-20");
    
    // Check localStorage
    const saved = JSON.parse(localStorage.getItem("shift-ledger-shifts-v1"));
    expect(saved).toHaveLength(1);
}));
```

### AFTER (Vitest)
```javascript
test('verifies saved state', async () => {
    const app = await createTestApp({
        shifts: [createShift({ date: "2026-10-20" })],
    });
    
    const shifts = app.getState().shifts;
    
    expect(shifts).toHaveLength(1);
    expect(shifts[0].date).toBe("2026-10-20");
    
    // Check storage with helper
    const saved = app.getSavedShifts();
    expect(saved).toHaveLength(1);
});
```

**Key Changes:**
- `makeShift()` → `createShift()` (same logic)
- `getState()` → `app.getState()` (same)
- `getSavedShifts()` - helper to access storage

---

## Common Migration Patterns

### Pattern: Setup with Data
```javascript
beforeEach(async () => {
    app = await createTestApp({
        shifts: [createShift(), createShift()],
        settings: { currency: 'USD' },
        workplaces: [createWorkplace()],
    });
});
```

### Pattern: Wait and Assert
```javascript
app.click("#submit");
await app.waitForText(".message", "Success");
expect(app.getSavedShifts()).toHaveLength(1);
```

### Pattern: Fill and Submit
```javascript
app.openView("new-shift");
app.fillForm({
    date: "2026-10-20",
    startTime: "09:00",
});
app.click("#submit");
await app.waitForSettlement();
expect(app.getSavedShifts()).toHaveLength(1);
```

### Pattern: Verify Element Text
```javascript
expect(app.getText("#header")).toContain("Dashboard");
expect(app.getAttribute("#link", "href")).toBe("/settings");
```

---

## Troubleshooting

### "Element not found" Error
```javascript
// Will throw if element doesn't exist
const el = app.querySelector(".missing");

// Use optional chaining if element might not exist
const el = app.document.querySelector(".maybe-missing");
if (el) {
    // ...
}
```

### Element exists but test fails to find it
Add a wait:
```javascript
// Try this
await app.waitForElement(".element");
```

### Form value doesn't update in test
Make sure to use setValue:
```javascript
// Good
app.setValue("#input", "value");

// Bad (doesn't fire events)
app.querySelector("#input").value = "value";
```

### Test needs to wait for animation
```javascript
await app.waitForSettlement(300); // 300ms animation
```

---

## Checklist for Converting a Test File

- [ ] Replace imports: remove assert.js, add 'vitest'
- [ ] Add beforeEach/afterEach for app lifecycle
- [ ] Remove withApp callbacks, flatten test code
- [ ] Replace harness methods:
  - [ ] `element()` → `querySelector()`
  - [ ] `elements()` → `querySelectorAll()`
  - [ ] `fire()` → `setValue()` or manual dispatch
  - [ ] `makeShift()` → `createShift()`
  - [ ] `openView()` → `app.openView()`
- [ ] Add `app.cleanup()` in afterEach
- [ ] Update async/await as needed
- [ ] Run test: `npm test -- <filename>`
- [ ] Verify all tests pass ✅

---

## Example: Complete Migration

### Original (layout.test.js snippet)
```javascript
import { describe, test, expect } from "./assert.js";
import { withApp } from "./app-harness.js";

describe("Branding", () => {
    test("uses the app icon in the sidebar", () => withApp({}, ({ doc }) => {
        expect(doc.querySelector(".brand img").getAttribute("src"))
            .toBe("assets/icons/icon.svg");
    }));

    test("adds a skip link to the main content", () => withApp({}, ({ element }) => {
        const link = element(".skip-link");
        expect(link.getAttribute("href")).toBe("#main-content");
    }));
});
```

### Migrated (Vitest style)
```javascript
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { createTestApp } from './vitest-test-utils.js';

describe('Branding', () => {
    let app;

    beforeEach(async () => {
        app = await createTestApp();
    });

    afterEach(() => {
        app.cleanup();
    });

    test('uses the app icon in the sidebar', () => {
        const src = app.getAttribute('.brand img', 'src');
        expect(src).toBe('assets/icons/icon.svg');
    });

    test('adds a skip link to the main content', () => {
        expect(app.getAttribute('.skip-link', 'href')).toBe('#main-content');
    });
});
```

---

That's it! These patterns cover 95% of the test conversions needed. When in doubt, refer back to these examples.

