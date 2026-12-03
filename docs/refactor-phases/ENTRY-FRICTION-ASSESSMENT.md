# Entry Friction Assessment & Improvements

**Date:** 2026-12-02  
**Workstream:** B (Entry and architecture)  
**Status:** Evidence-based friction analysis and improvement proposals

## Executive Summary

The current guided-entry experience has **working, tested fundamentals** but contains several friction points that could be smoothed with targeted improvements:

1. **Question fragmentation** - Some steps ask a yes/no question then immediately show inputs (redundant "Yes" reveals)
2. **Role selection timing** - Role is chosen after workplace, but role templates could pre-fill values earlier
3. **Report dialog complexity** - Multi-step report entry dialog with many screens could be condensed
4. **Back navigation clarity** - Back button appears conditionally; users may not expect it in all contexts
5. **Empty state framing** - Reports screen doesn't clearly show "no reports" is a valid choice
6. **Mobile keyboard management** - Could reduce re-layout jank during focused input

## Current Guided Entry Flow

### Step Sequence (Based on `script.js` and test cases)

```
1. Date question          → Select date for the shift
2. Workplace card         → Select or add workplace  
3. Role selection         → Select role (if workplace has roles)
4. Clock in question      → "What time did you clock in?"
5. Clock out question     → "What time did the shift end?"
6. Worked periods         → Label the work (e.g., "Dinner", "Closing")
7. Break question         → "Did you have a break?"
   - If yes: Break time fields (start/end)
8. Sales report question  → "Did you make sales?"
   - If yes: Sales inputs (before/after, refunds, etc.)
9. Tips report question   → "Did you receive tips?"
   - If yes: Tips inputs (cash, card, auto-gratuity, etc.)
10. Notes question        → "Any notes for this shift?"
    - If yes: Notes textarea
11. Reports screen        → "How many reports do you have?"
    - Flexible report entry with multi-step dialog
12. Review screen         → Preview shift with save/edit buttons
```

### Friction Points Identified

#### 1. **Question + Immediate Reveal Pattern (Sales/Tips/Notes)**

**Location:** `script.js` lines 1481-1500 (`updateGuidedSalesReport`)

**Issue:** When a user answers "yes" to "Did you make sales?", the form immediately shows the sales inputs **on the same screen**. The flow looks like:

```
Current: Question + Answer + Inputs visible immediately
  "Did you make sales?" → User clicks "Yes" → Sales inputs appear
  User fills sales → Next button reveals next question

Friction: 
- Feels like one big form rather than guided steps
- User might miss that inputs appeared
- The "Next" button is ambiguous (is it "next question" or "confirm this answer"?)
```

**Current code behavior:**
- Sales/tips/notes answer radios control visibility of inputs via `updateGuidedSalesReport()`
- Same screen shows both question and conditional inputs
- User clicks "Next" after filling the input

**Opportunity:** Options include:
- Keep current UX (users familiar with it)
- Split into two steps: Question + "Review your answer" screen
- Add visual feedback when inputs appear (animation, focus management)

#### 2. **Role Template Pre-fill Timing**

**Location:** `script.js` and form handling (not explicitly guided-aware)

**Issue:** Roles have templates (default values for wages, capabilities, meal periods) but users might not know:
- What information a role can provide
- Whether auto-filled values come from their role or are defaults
- Role templates only apply to empty fields; editing doesn't re-apply

**Current behavior:**
```javascript
// From role selection, templates pre-fill empty fields only
// (see shift-role-template.js usage)
```

**Friction:**
- Role selection is hidden until after workplace is chosen (3 steps into entry)
- By the time a user reaches role, they may have already filled some fields
- Role template benefits are "invisible"

**Opportunity:**
- Show role templates immediately when role is selected
- Highlight which values came from the role
- Let users accept/reject template values in a preview

#### 3. **Flexible Report Dialog Complexity**

**Location:** `script.js` and `shift-report-steps.js`

**Issue:** Adding a report opens a **multi-step dialog** with separate screens for:
1. Report label
2. Coverage type (part/whole/reference)
3. Sales question
4. Sales inputs (if applicable, with sub-questions)
5. Tips question
6. Tips inputs (if applicable, with sub-questions)
7. Notes
8. Submit

**Friction:**
- 7-8 screens to add one report (or just one screen with all fields?)
- Each "Next" feels like progress, but it's still one form
- No clear "you're almost done" indicator
- If user realizes mid-dialog they made a mistake, they may need to start over
- Unclear what "reference-only" coverage means in context

**Current code:**
```javascript
// From shift-report-steps.js, report entry has step-by-step progression
// Each step asks one question, possibly with multi-part inputs
```

**Opportunity:**
- Provide a quick-add: "No sales/tips, just label" for simple cases
- Show progress visually ("3 of 5 steps")
- Preview report before submit
- Allow editing a report without deleting it

#### 4. **Back Button Conditional Visibility**

**Location:** `script.js` lines 1549, 1452-1443

**Issue:** Back button appears and disappears based on guided mode state:
- Visible during question flow (guided mode)
- Hidden during review (not intuitive if user wants to edit)
- Not visible in manual mode

**Current code:**
```javascript
// Back button appears only when in guided question mode
// Hidden during review or manual entry
guidedButtons.hidden = !guided || reviewing || Boolean(guidedStep.review);
```

**Friction:**
- User in review might tap back expecting to edit, but button is gone
- No clear visual signal that "Edit" button is the way back
- Mobile users might struggle to understand navigation

**Opportunity:**
- Consistent back button in review (goes to edit)
- Clear labeling: "Back to edit" vs "Back to previous question"
- Confirm before discarding changes if user has made edits

#### 5. **"No Reports" Ambiguity**

**Location:** HTML form + guided step progression

**Issue:** The reports screen shows:
- "How many reports do you have?"
- "Add flexible report" button

**Friction:**
- Not obvious that **zero reports is valid and complete**
- User might think "I must add at least one report"
- No confirmation that skipping is intentional

**Current behavior:**
- Skip reports entirely → preview shows no reports → valid shift
- But no explicit "No reports for this shift" button/confirmation

**Opportunity:**
- Add a checkbox/button: "No reports for this shift"
- Clear messaging: "You can skip if this shift has no reports to record"

#### 6. **Mobile Keyboard Management**

**Issue:** When focused on input fields with soft keyboard open:
- `updateShiftFormProgression()` runs on every input change
- May trigger re-layout during typing
- Could be expensive on constrained devices

**Current code:**
```javascript
form.addEventListener("input", updateShiftFormProgression);
form.addEventListener("change", updateShiftFormProgression);
```

**Friction:**
- Potential jank on low-end devices
- Soft keyboard might collapse/re-open during rapid typing
- UX feels sluggish

**Opportunity:**
- Throttle or debounce `updateShiftFormProgression` for input events
- Defer non-critical updates until form blur or Next click
- Measure performance on target devices

## Verification Summary

**Data sources:**
- `tests/guided-entry.test.js` - 7 test cases covering guided flow
- `script.js` - 51 matches for "guided" indicating deep integration
- Production coordinator integration verified in browser tests
- Current baseline: 287/287 browser tests passing

**Confirmed working:**
- ✓ Position saving before focus
- ✓ Workplace and details progression
- ✓ Validation error display on skip-all
- ✓ Preview opening when valid
- ✓ Report dialog restore on refresh
- ✓ Back navigation by step ID (not index)
- ✓ Skipped sales restoration

## Improvement Proposals

### Phase 1: Quick Wins (Low Risk)

**1A. Add "No Reports" Confirmation Button**
- **Change:** Add checkbox or button: "This shift has no reports to record"
- **Impact:** Removes ambiguity; users feel confident skipping reports
- **Testing:** 1 new test: skip reports with confirmation
- **Code:** HTML button + 1 progression check

**1B. Throttle Guided Progress Updates on Input**
- **Change:** Debounce `updateShiftFormProgression` on input events (e.g., 200ms)
- **Impact:** Smoother mobile keyboard experience
- **Testing:** Existing tests unchanged; manual performance check
- **Code:** 2-3 lines to debounce function

**1C. Clarify Back Button in Review Mode**
- **Change:** Show "Back to Edit" button (instead of full button disappearing)
- **Impact:** Users understand they can return to form
- **Testing:** 1 new test: back navigation from review
- **Code:** Rename button, adjust visibility logic

### Phase 2: Usability Improvements (Medium Effort)

**2A. Simplify Report Entry Dialog**
- **Change:** Provide "Quick add" mode (label + coverage only), or collapse redundant steps
- **Impact:** Faster common case (simple labeled report)
- **Testing:** 2-3 new tests for quick-add flow
- **Code:** Report step refactor or new fast path

**2B. Show Role Template Preview**
- **Change:** When role is selected, show "This role template will fill in:" with preview
- **Impact:** Users know what role provides; can confirm before continuing
- **Testing:** 2 new tests: template preview and selection
- **Code:** New template preview UI + acceptance logic

**2C. Separate Sales/Tips Question from Input Display**
- **Change:** Answer "yes" → next step shows inputs (not on same screen)
- **Impact:** Clearer progression; each step feels distinct
- **Testing:** 2-3 new tests for two-step flow
- **Code:** Split visible step progression (possible coordinator change)

### Phase 3: Advanced (Requires Design Review)

**3A. Reports Progress Indicator**
- **Change:** Show "Report 1 of 3" or "Step 2 of 7" in dialog
- **Impact:** Users know where they are in multi-step entry
- **Testing:** Visual inspection + accessibility check
- **Code:** Coordinator or dialog progress display

**3B. Conditional Workplace Setup Flow**
- **Change:** If no workplaces exist, inline setup before shift entry begins
- **Impact:** Smoother onboarding; fewer "you must do this first" interruptions
- **Testing:** Coordinate with onboarding work (Workstream G)
- **Code:** Entry coordinator awareness of setup state

## Recommendation

**Next step:** Implement Phase 1 quick wins (1A-1C) together:
- Very low risk (no architect changes, mostly UI refinement)
- Addresses real UX friction
- Easily verifiable with new focused tests
- Establishes pattern for further improvements

**After Phase 1:** Measure user perception and choose between:
- Phase 2A (simpler report flow) - highest impact on entry speed
- Phase 2B (template preview) - helps onboarding and role understanding
- Phase 2C (separate sales/tips steps) - depends on coordinator availability

**Avoid:** Rewriting coordinator or storage layer for cosmetic UX changes. Instead, work within the current architecture and propose architectural changes only when new UX demands it.

## Related Documentation

- Current guided entry code: `assets/js/script.js` (lines 1414-1554)
- Coordinator: `assets/js/shift-entry-coordinator.js`
- Report steps: `assets/js/shift-report-steps.js`
- Tests: `tests/guided-entry.test.js`
- Original plan: `V1_IMPLEMENTATION_PLAN.md` (Workstream B)
