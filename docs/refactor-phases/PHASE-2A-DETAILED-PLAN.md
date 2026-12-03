# Phase 2A: Simplify Report Entry Dialog

**Goal:** Reduce friction for common case (simple labeled report) while keeping advanced features available

**Status:** Planning & Analysis  
**Complexity:** Medium  
**Impact:** High (most users enter simple reports)

---

## Current State Analysis

### Current Flow
```
Step 1: Label + Coverage
  → Input: label (optional), 4 quick-preset buttons, coverage dropdown
  
Step 2: Sales Availability (if sales capable)
  → Checkbox: "No sales report"
  
Step 3: Sales Amounts (if sales enabled)
  → 5 input fields: BAW, Food, Liquor, NA, Additional
  
Step 4: Tips Availability (if tips capable)
  → Checkbox: "No tips report"
  
Step 5: Tips Amounts (if tips enabled)
  → Up to 5 input fields: CC, Cash, Auto-gratuity, Paid Out, Tip Out Received
```

**Result:** 3-7 screens for a simple report (most users want: label + no sales/tips)

---

## Common Use Cases

### Case 1: Simple Labeled Report (Most Common)
**User wants:** "Add a report labeled 'Lunch' with no sales or tips"
**Current steps:** 4+ (label → no-sales → no-tips → submit)
**Desired steps:** 1-2 (label + coverage, done)

### Case 2: Whole Shift Summary
**User wants:** "Total for whole shift: $500 sales, $80 tips"
**Current steps:** 5+ (label → no-sales → sales data → no-tips → tips data → submit)
**Desired:** Condensed with preview

### Case 3: Reference Only
**User wants:** "Keep old total for comparison (not counted)"
**Current:** works fine (coverage: reference)
**Desired:** Still supported

---

## Improvement Proposal: Conditional Complexity

### Smart Question Pattern

Instead of always asking "Do you have sales?", ask conditionally based on role capabilities and fast-path availability:

#### Option A: Condensed Two-Step (Recommended)

```
STEP 1: Quick Add (Primary path)
  Label:        [text input]
  Coverage:     [whole shift | part | reference]
  Sales:        [checkbox] "No sales" or [number] Quick amount
  Tips:         [checkbox] "No tips" or [number] Quick amount
  
  → If user clicks "Full Details" button: → goes to Step 2
  → If user clicks "Add": saves with Quick values

STEP 2: Detailed Entry (Optional)
  Sales fields:    [All 5 breakdown fields if applicable]
  Tips fields:     [All configured tip fields]
  Notes:           [optional notes field]
  
  → "Save" button submits
```

**Benefit:**
- Simple case: 1-2 inputs + save (90% of users)
- Full details: Still available via "Full Details" toggle
- Clear progression (see what's coming)

#### Option B: Inline Progressive Disclosure

```
Single page with expandable sections:

[✓] Label: [________]
[✓] Coverage: [whole shift ▼]

[  ] Sales Report
     ├─ No sales [checkbox]
     ├─ Quick amount: [____________]
     └─ Full breakdown: [toggle to expand]
     
[  ] Tips Report
     ├─ No tips [checkbox]
     ├─ Quick amount: [____________]
     └─ Full breakdown: [toggle to expand]

[Add Report]
```

**Benefit:**
- Everything visible on one page
- Minimal clicking for simple case
- Full details one click away
- Better for mobile (no dialog steps)

#### Option C: Wizard with Smart Skipping

Keep current 2-step wizard but skip redundant questions:

```
Step 1: Basic (always shown)
  - Label
  - Coverage
  
Step 2: Sales Report (if applicable)
  - "No sales?" [checkbox - quick yes/no]
  - If NO: show 5 breakdown fields
  - If YES: skip to next step immediately
  
Step 3: Tips Report (if applicable)
  - Same pattern as sales
  
Step 4: Review & Save
  - Show what's being saved
  - Edit button to go back
```

**Benefit:**
- Familiar step-by-step flow
- Skips redundant questions
- Clear progress indicator ("2 of 4")
- One final review before save

---

## Recommended Approach: Option C (Smart Skipping)

**Why:**
1. Preserves familiar flow (users know step-by-step)
2. Minimal changes to coordinator/validation
3. Progress indicator helps ("Step 2 of 4")
4. Easy to test incrementally
5. Can be implemented without UI overhaul

**Implementation Plan:**

### Phase 2A.1: Add Progress Indicator
```html
<p id="add-report-progress" role="status" aria-live="polite">
  Step 1 of 4
</p>
```
- Update on each step transition
- Help users know where they are
- Reduces "Am I done yet?" uncertainty

### Phase 2A.2: Smart Question Skipping
```javascript
// If user selects "No sales", skip sales input step
// If user selects "No tips", skip tips input step
// Show dynamic step count based on what's needed

function getReportSteps(capabilities, reportData) {
  let steps = [
    { id: 'label', label: 'Label & coverage', required: true }
  ];
  if (capabilities.tracksSales) {
    steps.push({ id: 'sales-choice', label: 'Sales report?', required: false });
    if (reportData.hasSalesAmounts) {
      steps.push({ id: 'sales-amounts', label: 'Sales amounts', required: false });
    }
  }
  // Similar for tips...
  return steps;
}
```

### Phase 2A.3: Quick Answer Buttons
```html
<!-- Make yes/no answers button-based, not checkbox-based -->
<div class="quick-answer" role="radiogroup">
  <button type="button" class="quick-no">No sales</button>
  <button type="button" class="quick-yes">Yes, enter sales</button>
</div>
```
- Clearer intent than checkbox
- Automatic progression on answer
- Better for mobile (larger tap targets)

---

## Detailed Changes Required

### HTML Changes
1. Add progress indicator `#add-report-progress`
2. Convert "No sales" checkbox to radio-button-style quick answers
3. Convert "No tips" checkbox to radio-button-style quick answers
4. Add "Full Details" toggle or similar for future option B migration

### JavaScript Changes (shift-report-steps.js)
1. Add `getStepCount()` function (dynamic step count)
2. Add `shouldShowStep()` function (smart skipping)
3. Update step progression to auto-advance on quick answers
4. Update progress indicator on each step change

### CSS Changes
1. Style quick-answer buttons (make them obvious)
2. Style progress indicator
3. Mobile optimization (full-width buttons)

---

## Testing Strategy

### Unit Tests
- `shift-report-steps.node.test.js` - step count logic
- Quick answer transitions
- Progress indicator updates

### Browser Tests
- Add to `guided-entry.test.js` - report progression with quick answers
- New test: `report-dialog-simplified.test.js`
  - 1. Quick add with no sales/tips (1 screen)
  - 2. Progress through each step
  - 3. Skip steps based on choices
  - 4. Full details fallback

### Manual Testing
- **Simple case:** Add "Lunch" report with no sales/tips (time it)
- **Complex case:** Full report with breakdowns
- **Mobile:** Buttons are tappable, no keyboard issues

---

## Verification Checklist

- [ ] Progress indicator displays correctly on each step
- [ ] Quick answer buttons auto-advance to next step
- [ ] Step count updates based on capabilities and answers
- [ ] All existing functionality preserved (no regression)
- [ ] Existing tests still pass (287/287 browser)
- [ ] New tests added for simplified flow
- [ ] Mobile layout tested (buttons responsive)
- [ ] Keyboard navigation works (Tab between steps)
- [ ] Screen reader announces progress and step count

---

## Measurement Criteria

**Before:**
- Simple "Lunch" report with no sales/tips: ~5 seconds (4+ steps)

**After (Goal):**
- Same report: ~2 seconds (1-2 steps)
- 60% reduction in steps for common case

**Success Metric:**
- Guided entry completion time reduced by 30%+
- No regression in complex report creation

---

## Risk Assessment

| Risk | Mitigation |
|------|-----------|
| Breaking existing workflow | Keep all features, just organize better |
| Screen reader confusion | Add progress indicator with aria-live |
| Mobile touchpoint size | Make buttons larger, with clear labels |
| Test regression | Comprehensive test suite before merge |
| Coordinator dependency | No changes needed to coordinator |

**Risk Level:** LOW (UI-only changes, no logic changes)

---

## Rollback Plan

If issues discovered:
1. Remove progress indicator (optional visual only)
2. Revert quick-answer button behavior to checkboxes
3. Keep existing step progression
4. All changes are purely additive (no data format changes)

**Rollback effort:** <30 minutes

---

## Next Steps

1. **Confirm approach:** Option C (smart skipping) recommended
2. **Implement Phase 2A.1:** Progress indicator (10 min)
3. **Implement Phase 2A.2:** Smart skipping logic (30 min)
4. **Implement Phase 2A.3:** Quick answer buttons (20 min)
5. **Write tests:** 5-10 new test cases (20 min)
6. **Verify:** All existing tests still pass, measure speed improvement

**Total implementation time:** ~90 minutes

---

## Alternative Consideration: 2B First

If you prefer to do **2B (Role Template Preview)** first instead:
- Easier implementation (mostly UI display)
- Helps with onboarding friction
- Could be done in parallel
- Less risky (no dialog reorganization)

Let me know which you'd prefer!
