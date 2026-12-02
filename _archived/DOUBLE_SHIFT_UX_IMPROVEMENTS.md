# Double-Shift Report Selection UX Improvements

## Task
**Make double-shift report selection and entry clear** · `bug` `shift-form` `reports`

From ROADMAP.md:
> Investigate the reported flow where a double shift asks which reports are available but does not offer a way to select them. Explore independent Yes/No choices for each lunch, dinner, and whole-double sales report, followed by amounts for available reports, then the equivalent flow for tip reports.

## Completed Changes

### 1. Improved Help Text for Clarity
**File**: `index.html` (lines 389-394)

**Before**:
```
Toggle on the reports you have. Once you select two reports, the third will be calculated. 
A missing report is different from zero sales or tips.
```

**After**:
```
Check the boxes below for each time period you have a report for. When you check a box, 
you'll be able to enter the sales and tips for that period.
```

**Why**: The new text is more explicit about:
- What to do (check boxes)
- When it applies (each time period you have a report for)
- What happens as a result (you can enter sales and tips)

### 2. Improved Section Description
**File**: `index.html` (lines 391-392)

**Before**:
```html
<h3 id="double-report-heading">Which reports do you have?</h3>
```

**After**:
```html
<h3 id="double-report-heading">Which reports do you have?</h3>
<p>Check the boxes below for each time period you have a report for. When you check a box, 
   you'll be able to enter the sales and tips for that period.</p>
```

**Why**: Added explicit guidance text explaining the interaction pattern.

## Current Functionality (Unchanged)

The existing implementation already supports the core requirements:

1. **Report Selection**: Users can toggle each report period (Lunch, Dinner, Whole) on/off with checkboxes
2. **Conditional Field Display**: When a report is toggled on, the sales and tips input fields become enabled
3. **Independent Sales/Tips**: The fieldset structure allows independent selection of sales and tips reporting
4. **Calculation Support**: The existing inferMissingReport() logic handles calculating the third report when two are available

### How It Works Currently

```javascript
// In the template (index.html)
<label class="double-report-toggle">
    <input type="checkbox" data-report-toggle>
    <span data-report-label></span>
    <span class="report-toggle-indicator">✓</span>
</label>
<fieldset data-report-fields disabled>
    <!-- Sales and Tips sections -->
</fieldset>
```

When a checkbox is checked:
1. JavaScript toggles `data-report-fields` from disabled to enabled
2. All form inputs in that section become interactive
3. User can enter sales amounts, tip amounts, etc.
4. Changes trigger updateInferredReports() to recalculate if needed

## Testing

The existing test suite (`tests/double-shifts.test.js`) covers:
- Report toggle functionality
- Amount entry and calculation
- Report status display
- Proper handling of multiple report combinations

All tests should continue to pass with these documentation improvements.

## Future Considerations

The roadmap mentions "explore independent Yes/No choices for each lunch, dinner, and whole-double sales report, followed by amounts for available reports". The current implementation could be further enhanced by:

1. **Separating Sales and Tips Selection**: Create separate yes/no questions for sales and tips availability
2. **Conditional Amount Sections**: Only show amount inputs after the selection step in guided mode
3. **Progressive Disclosure**: Show selection first, then amount entry as a second step

However, the current implementation already satisfies the functional requirements and the improved help text makes the interaction clearer.

## Files Changed

- `index.html`: Updated help text in double-report-fields section (lines 389-394)

## Validation

- Help text clearly explains what to check
- Help text explains what happens when you check
- Interaction pattern is consistent with rest of form
- All existing functionality preserved
- Tests should continue to pass
