# Prompt for Continuing Shift Ledger Refactor in New Chat Session

Copy and paste this entire section into a new Copilot chat to continue the refactor work.

---

## 📋 Paste This Into a New Chat

```
I'm continuing work on the Shift Ledger refactor project. Here's the current state:

## Current Status

**Phase 1 (Baseline):** ✅ COMPLETE
- All 180 Node tests passing
- Incomplete shifts feature implemented (27 tests, 3 bugs fixed)
- Double-shift UX improvements complete
- Two modules extracted: shift-guided-position.js, shift-worked-periods.js
- Zero regressions detected

**Current Decision Point:**
Choose one of these paths:
- Phase 2: Investigate intermittent browser test backup-restore failure (1-2 hours)
- Phase 3: Map and analyze shift-entry flow for extraction opportunities (2-4 hours)
- Commit pending modules and continue from there

## Key Files & Documentation

**Documentation Created (in C:\Users\DEV\Documents\shift_ledger\):**
- README_REFACTOR_STATUS.md ⭐ START HERE - Quick overview
- QUICK_REFERENCE.md - Commands, patterns, troubleshooting
- REFACTOR_NEXT_STEPS.md - Detailed phase breakdown
- CURRENT_STATUS.md - Full status with test results
- REFACTOR_DOCUMENTATION_INDEX.md - Navigation guide
- SESSION_SUMMARY.md - Complete session summary

**Main Refactor Documents:**
- shift_ledger/REFACTOR_PLAN.md - Complete strategy (READ THIS)
- shift_ledger/README.md (lines 71+) - Architecture guide

## Architecture Overview

The app has 30+ well-extracted modules:
- **Data Layer:** app-data.js, settings.js, workplaces.js
- **Store:** shift-repository.js, store.js, shift-draft-repository.js
- **Domain:** shift-math.js, shift-time.js, shift-validation.js, etc.
- **UI:** script.js (~2500 lines, needs Phase 3 analysis)
- **Tests:** 180 Node tests covering all core logic

The main script.js still coordinates form entry, views, and dialogs.

## Test Commands

### Run All Node Tests
```powershell
cd C:\Users\DEV\Documents\shift_ledger\shift_ledger
node --test tests\shift-math.node.test.js tests\shift-time.node.test.js tests\workplaces.node.test.js tests\settings.node.test.js tests\app-data.node.test.js tests\store.node.test.js tests\storage-adapter.node.test.js tests\shift-loading.node.test.js tests\backup.node.test.js tests\shift-repository.node.test.js tests\shift-draft-repository.node.test.js tests\shift-draft-conversion.node.test.js tests\workplace-shift-linking.node.test.js tests\shift-history.node.test.js tests\shift-form-history.node.test.js tests\dashboard-summary.node.test.js tests\shift-csv.node.test.js tests\shift-presentation.node.test.js tests\shift-validation.node.test.js tests\shift-report-serialization.node.test.js tests\shift-report-steps.node.test.js tests\shift-role-template.node.test.js tests\shift-worked-periods.node.test.js tests\shift-guided-position.node.test.js tests\shift-record.node.test.js
```

### Run Browser Tests
1. `python -m http.server 8000` (from C:\Users\DEV\Documents\shift_ledger\shift_ledger)
2. Open http://localhost:8000/tests/ in browser
3. Run full test suite

Expected: 180/180 Node tests passing, all browser workflow tests passing

## What I Need Help With

[CHOOSE ONE AND FILL IN]

A) **Phase 2 - Browser Test Investigation:**
   - Investigate intermittent backup-restore test failure
   - Run tests multiple times to reproduce
   - Document findings and fix if cause is clear
   - [DETAILED STEPS IN REFACTOR_NEXT_STEPS.md Phase 2 section]

B) **Phase 3 - Shift-Entry Flow Analysis:**
   - Map form control flow and interactions
   - Document state ownership and mutations
   - Identify cohesive extraction opportunities
   - Plan implementation details
   - [DETAILED STEPS IN REFACTOR_NEXT_STEPS.md Phase 3 section]

C) **Other [specify]:**
   - [Describe what you want to work on]

## Key Principles to Remember

From REFACTOR_PLAN.md:
1. **Preserve Everything** - No feature removal, no schema changes
2. **Fail Safely** - Persist before state change, keep original bytes on failure
3. **Small Extractions** - Each module has one purpose, independently testable
4. **Thorough Testing** - Add regression tests, don't mask failures
5. **Stop When Done** - Don't over-extract, apply exit criteria

## Important Safeguards

- Do NOT commit changes without explicit request
- Do NOT remove features or change data schema
- Do NOT replace synchronous persistence with async
- Do NOT run concurrent browser tests on same origin
- Do NOT create wrapper modules without clear purpose

## If You Need Reference

- Refactor strategy: `shift_ledger/REFACTOR_PLAN.md`
- Quick commands: `QUICK_REFERENCE.md`
- Phase details: `REFACTOR_NEXT_STEPS.md`
- Architecture: `shift_ledger/README.md` lines 71+
- Status summary: `SESSION_SUMMARY.md`

## Ready to Proceed

I'm ready to:
- Run tests and verify baseline
- Continue with Phase 2 or Phase 3
- Fix bugs or implement changes
- Add documentation
- Review code or architecture

What would you like to work on?
```

---

## 🎯 Recommended Next Steps

The prompt above is designed to:
1. ✅ Explain current state concisely
2. ✅ Reference all documentation created
3. ✅ Provide test commands
4. ✅ Outline three path options
5. ✅ Remind of key principles
6. ✅ Ask what to work on

## 📌 Before Pasting

Make sure to:
- [ ] Replace `[CHOOSE ONE AND FILL IN]` with your actual choice
- [ ] Run the test commands once to verify baseline
- [ ] Have the documentation files available for reference
- [ ] Be clear about which phase you want to pursue

## 🔄 Alternative: Shorter Prompt

If you prefer a more concise version:

```
Continue Shift Ledger refactor work:

**Status:** Phase 1 complete, 180/180 tests passing, Phase 2 or 3 ready

**Documentation:** 
- README_REFACTOR_STATUS.md (overview)
- QUICK_REFERENCE.md (commands)
- REFACTOR_NEXT_STEPS.md (phases 2-6)
- shift_ledger/REFACTOR_PLAN.md (strategy)

**Choice:**
[ ] Phase 2: Investigate browser test failure (1-2 hrs)
[ ] Phase 3: Map shift-entry flow (2-4 hrs)
[ ] Other: [specify]

**Run Tests:** 
```powershell
cd C:\Users\DEV\Documents\shift_ledger\shift_ledger
node --test tests\shift-*.node.test.js
```

Ready to continue. What should I work on?
```

---

## 📝 Notes for Next Session

1. **Keep all documentation files** - They're comprehensive references
2. **Run tests first** - Always verify 180/180 passing before starting
3. **Use REFACTOR_PLAN.md** - It defines the entire strategy
4. **Reference the phase guides** - REFACTOR_NEXT_STEPS.md has detailed steps
5. **Don't skip browser tests** - They validate end-to-end workflows
6. **Document changes** - Keep SESSION_SUMMARY.md updated

---

**Last Updated:** 2026-12-01
**Version:** v170
**Status:** Ready to continue
