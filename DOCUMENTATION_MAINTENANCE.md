# Documentation Maintenance Guide

**Version**: 1.0  
**Last Updated**: 2026-12-02  
**Scope**: Shift Ledger v1.0 Development

---

## Purpose

This guide ensures documentation stays **accurate, complete, and useful** as we implement v1.0. Good documentation is infrastructure—it saves time, prevents bugs, and helps future contributors. Poor documentation creates confusion and waste.

**Principle**: *Documentation is part of the work, not something to do after.*

---

## Core Documentation Files

### 1. README.md (Entry Point)
**Purpose**: First thing users/contributors see  
**Update Frequency**: After each major phase  
**Maintainer**: Lead developer

**What it contains**:
- Brief description of the app
- How to run locally
- Feature list
- **Current status and links to detailed docs**
- Testing instructions
- Architecture overview

**When to update**:
- Major features completed
- Testing commands change
- Architecture documentation location changes
- New dependencies or requirements added

**Example entry for v1.0**:
```markdown
## Project direction & current work

**Current Status**: v1.0 Redesign in Progress  
See [V1_LAUNCH_SUMMARY.md](./V1_LAUNCH_SUMMARY.md) and [V1_IMPLEMENTATION_PLAN.md](./V1_IMPLEMENTATION_PLAN.md).

**v1.0 Focus**: Professional, maintainable product with centralized state, 90-second entry, modern design.
```

---

### 2. V1_LAUNCH_SUMMARY.md (Executive Overview)
**Purpose**: One-page vision and success criteria  
**Update Frequency**: Once per phase (or as scope changes)  
**Maintainer**: Project lead

**What it contains**:
- What we're building (key changes)
- Design direction
- Scope (in/out)
- Success criteria
- Timeline and phases
- Next steps

**When to update**:
- Phase completes (update "Next Phase")
- Scope changes (add to In/Out sections)
- Design decisions finalized
- Success criteria achieved

**Template section for each phase**:
```markdown
### Phase N: [Name] (Status)
- Deliverables: [list of files/features]
- Tests: [test count]
- Timeline: [estimate]
- Completed: [date]
```

---

### 3. V1_IMPLEMENTATION_PLAN.md (Detailed Roadmap)
**Purpose**: Phase-by-phase breakdown with specific files and deliverables  
**Update Frequency**: After each phase completes  
**Maintainer**: Technical lead

**What it contains**:
- Phase breakdown table
- Phase objectives and deliverables
- Testing strategy per phase
- Verification checklists
- Key principles

**When to update**:
- Phase starts: Mark as "⏳ In Progress"
- Phase completes: Mark as "✅ Complete", update status
- Tests pass: Document test count
- Issues found: Add to "Verification Checklist"
- Scope changes: Update affected phase

**Update pattern**:
```markdown
| **1** | Centralized state store + storage layer | 2-3 days | ✅ **COMPLETE** |
```

---

### 4. ROADMAP.md (Product Direction)
**Purpose**: Product roadmap separate from refactor work  
**Update Frequency**: As product priorities shift  
**Maintainer**: Product lead

**What it contains**:
- In Progress (what's being built now)
- Ready (designed enough to start)
- Backlog (wanted, needs design)
- Ideas (long-term, uncertain)
- Done (shipped features)

**When to update**:
- v1.0 work starts (move "v1.0 Redesign" to "In Progress")
- Features are designed (move to "Ready")
- Features are built (move to "Done")
- Priorities change (re-prioritize backlog)

**Keep it concise**: Link to detailed plans, don't duplicate them.

---

### 5. Architecture & Technical Docs
**Location**: `docs/` folder  
**Update Frequency**: After major architectural decisions  
**Maintainer**: Tech lead

**What to document**:
- Module responsibilities and contracts
- Data flow diagrams
- Storage layer design
- State management patterns
- Error handling and recovery
- Migration and upgrade paths

**When to create/update**:
- After phase 1 (State Store)
- After phase 2 (Data Models)
- After phase 3 (Design System)
- Quarterly architecture review

**Files to maintain**:
- `docs/ARCHITECTURE.md` - System overview
- `docs/STATE_MANAGEMENT.md` - Redux store design
- `docs/STORAGE_LAYER.md` - Persistence contracts
- `docs/DATA_MODELS.md` - Shift, Report, Workplace schemas
- `docs/ERROR_HANDLING.md` - Failure scenarios and recovery

---

## Documentation Workflow

### For Each Phase (Completed)

**Step 1: Verify Phase Completion (1 hour)**
- [ ] All deliverables implemented
- [ ] All tests passing (new + existing)
- [ ] No regressions
- [ ] Code reviewed
- [ ] Functionality verified

**Step 2: Update Documentation (30 minutes)**
- [ ] V1_IMPLEMENTATION_PLAN.md - Mark phase "✅ Complete"
- [ ] V1_LAUNCH_SUMMARY.md - Update "Next Phase" section
- [ ] README.md - Update status/links if needed
- [ ] ROADMAP.md - Reflect any scope changes
- [ ] Add phase-specific docs to `docs/` if needed

**Step 3: Create Session Summary (15 minutes)**
```markdown
# Phase [N] Session Summary - [Date]

## Completed
- [Deliverable 1] ✅
- [Deliverable 2] ✅
- [Test coverage] ✅

## Tests
- [New tests added]: [count]
- [Total tests]: [count]
- [Regressions]: 0 ✅

## Changes
- Modified: [files]
- Created: [files]
- Testing: [commands to verify]

## Next Phase
[What comes next]

## Documentation Updated
- V1_IMPLEMENTATION_PLAN.md
- V1_LAUNCH_SUMMARY.md
- README.md
```

**Step 4: Commit Documentation (5 minutes)**
```bash
git add README.md ROADMAP.md V1_LAUNCH_SUMMARY.md V1_IMPLEMENTATION_PLAN.md docs/*
git commit -m "Phase N complete: [Name]

- [Key achievement 1]
- [Key achievement 2]
- [Test count]: [count]
- Updated documentation

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

---

## Documentation Standards

### Writing Style
- **Clear**: Use simple, direct language
- **Accurate**: Keep docs in sync with code
- **Actionable**: Link to what to do next
- **Concise**: One page > ten pages
- **Structured**: Use headings, tables, lists

### Formatting
- Markdown for all docs
- Relative links: `[Link](./FILE.md)` not full URLs
- Code blocks with language tags: ` ```javascript `
- Tables for structured data
- Diagrams for complex flows (use ASCII art or Mermaid)

### Linking
- README links to V1_LAUNCH_SUMMARY
- V1_LAUNCH_SUMMARY links to V1_IMPLEMENTATION_PLAN
- V1_IMPLEMENTATION_PLAN links to phase-specific docs
- Each doc stands alone but links to context

**Navigation Path**:
```
README.md
  ↓ (see v1.0 status and links)
V1_LAUNCH_SUMMARY.md
  ↓ (high-level vision)
V1_IMPLEMENTATION_PLAN.md
  ↓ (phase breakdown)
docs/[Phase-Specific].md
  ↓ (detailed deep-dives)
Code + Tests
```

---

## Documentation Checklist

### Before Starting a Phase
- [ ] Phase objectives clear
- [ ] Deliverables defined
- [ ] Testing strategy documented
- [ ] V1_IMPLEMENTATION_PLAN.md reflects current phase
- [ ] Any prerequisites documented

### During Phase Development
- [ ] Code comments for complex logic
- [ ] Test file comments for edge cases
- [ ] TODO/FIXME comments for future work
- [ ] Error messages are clear and helpful
- [ ] Type hints/JSDoc for public APIs (optional but recommended)

### After Phase Completion
- [ ] V1_IMPLEMENTATION_PLAN.md updated (phase marked complete)
- [ ] V1_LAUNCH_SUMMARY.md updated ("Next Phase" section)
- [ ] README.md status current
- [ ] ROADMAP.md reflects any scope changes
- [ ] Session summary written and committed
- [ ] All 246+ tests passing
- [ ] Zero regressions
- [ ] Code review complete
- [ ] Commit message descriptive and links docs

### Quarterly Review
- [ ] Architecture docs still accurate
- [ ] No orphaned/obsolete docs
- [ ] Broken links fixed
- [ ] Design decisions documented
- [ ] Future maintainers can understand it

---

## Common Documentation Patterns

### Phase Completion Pattern
```markdown
# Phase N: [Name] - Completion Report

**Date**: [YYYY-MM-DD]  
**Status**: ✅ COMPLETE  
**Tests**: 246 → 250 (+4 new tests)  

## Completed Deliverables
- [File 1] ✅
- [File 2] ✅
- Tests ✅

## Key Changes
- [What changed from previous phase]

## Testing Results
- All 250 tests passing ✅
- Regressions: 0 ✅

## Updated Documentation
- V1_IMPLEMENTATION_PLAN.md
- V1_LAUNCH_SUMMARY.md

## Next: Phase N+1
[Brief description]
```

### File Documentation Pattern (Header)
```javascript
/**
 * [Filename]: [Brief description]
 * 
 * Purpose: [What problem does this solve?]
 * 
 * Public API:
 *   - create(options): Create new instance
 *   - process(data): Process data
 *   - destroy(): Cleanup
 * 
 * Example:
 *   const store = AppStore.create({...})
 *   store.dispatch({ type: 'SHIFT_ADD', payload: {...} })
 * 
 * Notes:
 *   - Thread-safe? No
 *   - Async? No
 *   - Side effects? Calls subscribers
 * 
 * See: [Link to architecture doc if relevant]
 */
```

### Module Responsibility Pattern
```markdown
### assets/js/store/app-store.js

**Responsibility**: Centralized application state management

**Public API**:
- `create(initialState)` - Create store instance
- `subscribe(fn)` - Listen to changes
- `dispatch(action)` - Dispatch action
- `getState()` - Get current state
- `undo()` - Undo last action
- `redo()` - Redo last action

**Owns**:
- Application state object
- Action history
- Subscriber management

**Does NOT own**:
- Rendering/DOM (UI owns that)
- Storage/persistence (StorageAdapter owns that)
- Validation (each module owns its own validation)

**Contracts**:
- Initial state must be valid per schema
- Actions must have `type` field
- Reducer must return new state or throw
- Subscribers cannot dispatch recursively
```

---

## Tools & Commands

### View Documentation
```bash
# See main docs
cat README.md
cat V1_LAUNCH_SUMMARY.md
cat V1_IMPLEMENTATION_PLAN.md

# Find docs about a topic
grep -r "state store" docs/
grep -r "migration" docs/

# List all doc files
find . -name "*.md" -type f | grep -v node_modules
```

### Update Documentation Locally
```bash
# Edit a file
# Then verify: open in editor, check links, check formatting

# Check for broken links (manual review)
# Check for outdated version numbers
# Check for obsolete file references
```

### Commit Documentation
```bash
# Stage docs-only changes
git add *.md docs/*.md

# Commit with meaningful message
git commit -m "Docs: Update Phase 2 completion

- Phase 2 complete with 15 new tests
- Updated V1_IMPLEMENTATION_PLAN.md
- Updated V1_LAUNCH_SUMMARY.md
- Next: Phase 3 (Design System)"

# Or include with code changes
git add .
git commit -m "Phase 2: Data models + calculators

[Code changes...]

Documentation:
- V1_IMPLEMENTATION_PLAN.md updated
- V1_LAUNCH_SUMMARY.md updated"
```

---

## Who Updates What?

| Document | Who | When | Notes |
|----------|-----|------|-------|
| README.md | Dev Lead | Per phase | Status, testing commands, links |
| V1_LAUNCH_SUMMARY.md | Project Lead | Per phase | Vision, scope, success criteria |
| V1_IMPLEMENTATION_PLAN.md | Tech Lead | Per phase | Mark complete, update next phase |
| ROADMAP.md | Product Lead | As priorities shift | Link to v1.0 docs |
| docs/ | Tech Lead | Per major decision | Architecture, state, storage, models |
| Code Comments | Each Dev | During development | Explain complex logic |
| Commit Messages | Each Dev | Each commit | Descriptive, link docs where relevant |
| Test Comments | Each Dev | With tests | Document edge cases, assumptions |

---

## Documentation Maintenance Checklist

### Daily (While Coding)
- [ ] Comment complex logic
- [ ] Keep JSDoc/TypeScript types current
- [ ] TODO comments for future work
- [ ] Error messages are clear

### End of Phase
- [ ] Update V1_IMPLEMENTATION_PLAN.md (phase status)
- [ ] Update V1_LAUNCH_SUMMARY.md (next phase section)
- [ ] Check README.md for stale info
- [ ] Check ROADMAP.md reflects changes
- [ ] Review commit messages for quality
- [ ] All links work

### Weekly
- [ ] Check for obsolete docs
- [ ] Check for conflicting information
- [ ] Verify test commands still work
- [ ] Check for broken internal links

### Monthly
- [ ] Full documentation audit
- [ ] Architecture review
- [ ] Remove obsolete/redundant docs
- [ ] Update version numbers if needed
- [ ] Check that documentation matches code

---

## Anti-Patterns (Don't Do This)

❌ **Don't**: Write docs after code (you'll forget details)  
✅ **Do**: Write docs while coding (keep them in sync)

❌ **Don't**: Create docs but never update them (rot is worse than none)  
✅ **Do**: Update docs every phase (small frequent updates)

❌ **Don't**: Duplicate information (harder to maintain, gets out of sync)  
✅ **Do**: Link to source of truth (one place, everyone references it)

❌ **Don't**: Write vague documentation ("handles things")  
✅ **Do**: Write specific documentation ("validates shifts against schema X")

❌ **Don't**: Documentation buried in code or scattered  
✅ **Do**: Clear navigation path (README → Summary → Plan → Details)

❌ **Don't**: Obsolete docs mixed with current docs  
✅ **Do**: Archive old docs (/_archived/) when no longer current

❌ **Don't**: Huge single documentation file  
✅ **Do**: Organized docs by topic/phase with cross-references

---

## Quick Reference: Documentation Files

| File | Purpose | Update Frequency |
|------|---------|------------------|
| **README.md** | First thing users see | Per phase |
| **V1_LAUNCH_SUMMARY.md** | Executive overview | Per phase |
| **V1_IMPLEMENTATION_PLAN.md** | Phase breakdown + deliverables | Per phase |
| **ROADMAP.md** | Product direction | As priorities shift |
| **docs/ARCHITECTURE.md** | System overview | Per major change |
| **docs/STATE_MANAGEMENT.md** | Store design | Per phase 1+ |
| **docs/STORAGE_LAYER.md** | Persistence design | Per phase 1+ |
| **docs/DATA_MODELS.md** | Schema documentation | Per phase 2+ |
| **_archived/** | Old/historical docs | Reference only |

---

## Success Criteria for Documentation

✅ **New contributor can**:
- Read README, understand what this project is
- Read V1_LAUNCH_SUMMARY, understand what we're building
- Read V1_IMPLEMENTATION_PLAN, see what phase we're in
- Read phase docs, understand what was built and why
- Look at code, find clear comments and structure
- Run tests, verify everything works
- Make a change, understand impact

✅ **Code reviewers can**:
- See what changed in this PR
- Understand why (reference design docs)
- Verify tests cover it
- Check it matches roadmap
- Approve confidently

✅ **Future maintainers can**:
- Find architecture decisions documented
- Understand state management patterns
- Know how storage layer works
- Understand data schemas
- Change code without breaking things

---

## Questions?

If documentation is unclear or missing, that's a bug. Create an issue or improve it.

Good documentation is a sign of good code.

---

**Version History**:
- 2026-12-02: v1.0 Created for v1.0 development

**Next Review**: 2026-12-30 (after Phase 2-3 completion)
