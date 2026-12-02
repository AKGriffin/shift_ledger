# Quick Copy-Paste Prompt for New Session

Use this exact text to start a new chat session and continue the refactor work:

---

## ⬇️ COPY EVERYTHING BELOW THIS LINE ⬇️

I'm continuing work on the Shift Ledger refactor project.

**Current Status:**
- Phase 1 (Baseline): ✅ COMPLETE
- Node Tests: ✅ 180/180 passing
- Production Ready: ✅ YES
- Documentation: ✅ COMPREHENSIVE

**Key Context:**
The app is a build-free, classic-script PWA for tracking shifts with hours, sales, and tips. Recent work fixed critical dashboard bugs, added an incomplete-shifts feature with 27 tests, and extracted two utility modules (shift-guided-position, shift-worked-periods).

**Next Phase Options:**

**Option A - Phase 2 (Recommended, 1-2 hours):**
Investigate intermittent browser test backup-restore failure:
1. Run browser tests at shift_ledger/tests/index.html multiple times
2. Document any failures
3. If failure reproduces: Debug and fix root cause
4. If no failure: Document success
5. All within shift_ledger/REFACTOR_NEXT_STEPS.md Phase 2 section

**Option B - Phase 3 (Larger scope, 2-4 hours):**
Map and analyze shift-entry boundary:
1. Document form control flow
2. Trace state mutations
3. Identify extraction opportunities
4. Plan implementation
5. All within shift_ledger/REFACTOR_NEXT_STEPS.md Phase 3 section

**Option C - Other:**
Commit pending modules or other work (specify)

**What I Need:**
1. Which option (A, B, or C)?
2. Any specific focus areas?

**Reference Files:**
- shift_ledger/REFACTOR_PLAN.md - Full strategy (read this first)
- README_REFACTOR_STATUS.md - Quick overview
- QUICK_REFERENCE.md - Commands and patterns
- REFACTOR_NEXT_STEPS.md - Detailed phase breakdown
- CURRENT_STATUS.md - Full status report

**Test Command:**
```powershell
cd C:\Users\DEV\Documents\shift_ledger\shift_ledger
node --test tests\shift-math.node.test.js tests\shift-time.node.test.js tests\workplaces.node.test.js tests\settings.node.test.js tests\app-data.node.test.js tests\store.node.test.js tests\storage-adapter.node.test.js tests\shift-loading.node.test.js tests\backup.node.test.js tests\shift-repository.node.test.js tests\shift-draft-repository.node.test.js tests\shift-draft-conversion.node.test.js tests\workplace-shift-linking.node.test.js tests\shift-history.node.test.js tests\shift-form-history.node.test.js tests\dashboard-summary.node.test.js tests\shift-csv.node.test.js tests\shift-presentation.node.test.js tests\shift-validation.node.test.js tests\shift-report-serialization.node.test.js tests\shift-report-steps.node.test.js tests\shift-role-template.node.test.js tests\shift-worked-periods.node.test.js tests\shift-guided-position.node.test.js tests\shift-record.node.test.js
```

**Key Principles:**
- Preserve all existing functionality
- Fail safely (persist before state changes)
- Small, focused extractions
- Thorough testing (add regression tests)
- Don't commit without explicit request

Ready to proceed. Which path should I take?

## ⬆️ COPY EVERYTHING ABOVE THIS LINE ⬆️

---

## 📌 Usage Instructions

1. **Open a new Copilot chat session**
2. **Paste the prompt above** (the section between the arrows)
3. **Wait for response**
4. **Specify which phase** (A, B, or C)
5. **Continue from there**

The new session will have full context and can continue seamlessly!

---

## 🎯 Pro Tips for New Session

After pasting, you can follow up with:

**If choosing Phase 2:**
- "Let's start with running the browser tests multiple times"
- "Here's what the backup-restore test does: [describe]"
- "I see this error in the test: [paste error]"

**If choosing Phase 3:**
- "Let's map the form entry flow"
- "Here are the files involved: [list files]"
- "This is the current form orchestration: [describe]"

**For other work:**
- "I want to commit these modules now"
- "I want to document the architecture first"
- "I want to focus on [specific area]"

---

**Last Updated:** 2026-12-01
**Recommended:** Use this prompt to start next session
