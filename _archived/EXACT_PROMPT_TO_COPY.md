# EXACT PROMPT TO COPY & PASTE INTO NEW CHAT

## Instructions

1. **Copy everything below** from "START COPYING HERE" to "STOP COPYING HERE"
2. **Open a NEW Copilot chat** (do not continue this session)
3. **Paste the entire text** into the new chat
4. **Wait for response** - it will have full context
5. **Specify your phase** - A (browsers), B (entry), or C (other)
6. **Continue working** - context is fully preserved!

---

## ⬇️ START COPYING HERE ⬇️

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
- HOW_TO_CONTINUE.md - Next steps guide

**Test Command (to verify baseline):**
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

## ⬆️ STOP COPYING HERE ⬆️

---

## What This Prompt Does

✅ Provides full context about current state
✅ References all documentation
✅ Explains three path options
✅ Includes test command
✅ Reminds of key principles
✅ Asks what to work on

The new session will immediately understand:
- What has been done (Phase 1 complete)
- Current test status (180/180 passing)
- What's next (Phase 2 or 3)
- How to verify (test command)
- What documentation exists
- What principles to follow

---

## Expected Response

The new session should respond with something like:

"I understand. The Shift Ledger refactor is in Phase 1 completion with:
- ✅ 180 Node tests passing
- ✅ Incomplete shifts feature working
- ✅ Two modules extracted
- 🔄 Ready for Phase 2 or 3

I see three options:
- Phase A: Investigate browser tests (1-2 hours)
- Phase B: Analyze entry flow (2-4 hours)  
- Phase C: Other work

Which would you like to pursue?"

Then you specify your choice and work continues with full context!

---

## Why This Works

1. **Self-contained**: New session doesn't need to read all docs
2. **Action-oriented**: Clear options and next steps
3. **Context-rich**: References all important files
4. **Principle-aware**: Reminds of safety guardrails
5. **Test-verified**: Includes baseline verification command

---

## Tips for New Session

After pasting the prompt, you can follow up with:

**If choosing Phase 2:**
- "Let's start by running the browser tests"
- "Here's what I expect to test: backup-restore flow"
- "Let me know if you see any failures"

**If choosing Phase 3:**
- "Let's map the form entry flow first"
- "These files are involved: script.js, shift-draft-repository.js, etc."
- "I want to understand state ownership"

**For other work:**
- "Actually, I want to commit the pending modules first"
- "Can you help me document the architecture?"
- "I want to focus on [specific area]"

---

## Success Indicators

After pasting, the new session should:
- ✅ Acknowledge the current status
- ✅ Understand Phase 1 is complete
- ✅ Know all tests are passing
- ✅ Ask which phase to work on
- ✅ Be ready to proceed immediately

If this happens, you're ready to continue!

---

**Last Updated:** 2026-12-01
**Version:** v170 (Shift Ledger version)
**Status:** ✅ Ready to paste
**Next Step:** Copy, start new chat, paste!
