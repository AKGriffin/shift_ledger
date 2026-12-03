# Shift Ledger v1.0 - Handoff & Execution Protocol (PART 3)

## Part 6: Handoff & Execution Protocol for Implementation Agent

### Core Operating Principles

#### Principle 1: Audit Before Modify
Before any code change:
1. **Read existing code** thoroughly (don't assume you understand it)
2. **Run existing tests** (establish baseline)
3. **Identify what works** vs. what breaks
4. **Report findings** before proceeding

**Script**:
```
I will now audit [module]. I'll read the code, run existing tests, 
and report what works/breaks before making changes.
```

#### Principle 2: Tight Contracts, Loose Coupling
- **Define interfaces first**, then implement (contract-driven)
- **Never reach into another module's internals**
- **All module-to-module communication via published APIs**
- **Document contracts explicitly** in module comments

**Example**:
```javascript
// BAD: Reaching into internal state
const shift = state.shifts.find(...)  // Don't reach in
state.shifts.push(newShift)            // Don't mutate directly

// GOOD: Use published API
const shift = store.dispatch({ type: 'GET_SHIFT', id })
store.dispatch({ type: 'ADD_SHIFT', payload })
```

#### Principle 3: Test-Driven for Logic, Integration-Tested for Flows
- **Pure logic**: Write test first (Node), implement, test passes
- **UI flows**: Write integration test (browser), manually verify, test passes
- **Never skip tests** to "move faster"

#### Principle 4: Incremental Integration
- **Build one phase completely** before starting the next
- **Verify each phase** with its test gate
- **Don't break earlier phases** while building later ones
- **If you break something**, revert and diagnose before continuing

#### Principle 5: Report Ambiguities, Don't Invent APIs
If you encounter:
- Unclear requirements
- Conflicting specs
- Multiple valid implementations
- Missing details

**Don't guess.** Report and ask. Use this template:

```
AMBIGUITY REPORT:
Module: [name]
Issue: [description]
Options:
  A. [approach 1 with trade-offs]
  B. [approach 2 with trade-offs]
  C. [approach 3 with trade-offs]
Recommendation: [I think A is best because...]
Blocking: [Yes/No] - Can I proceed with assumption or should I wait?
```

#### Principle 6: Determinism & Reproducibility
- **Same input → same output, always**
- **No time-dependent behavior** (except when intentional)
- **No random data** in core logic (use seeded random for tests)
- **State mutations are atomic** (all or nothing)
- **If behavior is non-deterministic**, document why and isolate

---

### Phase-by-Phase Execution Checklist

#### Before Each Phase

```
[ ] Read the phase goal and boundary
[ ] Review all deliverables for this phase
[ ] Identify inputs/prerequisites
[ ] Read existing code for related modules
[ ] Run existing tests (what passes? what fails?)
[ ] Ask clarifying questions if ambiguous
[ ] Plan file structure (where will new code live?)
```

#### During Each Phase

```
For each module/file:
  [ ] Write tests first (define contract)
  [ ] Implement module
  [ ] Run tests (green)
  [ ] Verify no regression in other tests
  [ ] Document public API in comments
  
After phase:
  [ ] Run full test suite
  [ ] Check coverage (aim for >80%)
  [ ] Review code (clear? maintainable? well-tested?)
  [ ] Verify no side effects or hidden dependencies
```

#### After Each Phase (Verification Gate)

```
Run the phase-specific verification checklist:
[ ] All deliverables complete
[ ] All tests pass
[ ] No regressions in earlier phases
[ ] Edge cases handled
[ ] Code is documented and clear
[ ] Ready for next phase
```

If verification fails:
1. Diagnose the failure
2. Report what broke
3. Fix or escalate (don't continue to next phase)

---

### Integration Testing Strategy

#### Browser Test Harness (Existing)

The repo has `/tests/index.html` with a test runner. For v1.0:

1. **Migrate existing tests** to new structure (`tests/integration/`)
2. **Add new integration tests** for core workflows:
   ```javascript
   // tests/integration/shift-entry.test.js
   test('User can add shift in guided mode', async () => {
     // 1. Clear state
     // 2. Answer guided questions
     // 3. Verify shift in store
     // 4. Verify dashboard updated
     // 5. Verify persisted to localStorage
   })
   ```

3. **Run in browser** (must test with real DOM):
   ```
   npm run serve
   Open: http://localhost:8000/tests/
   ```

#### Unit Test Harness (New)

For pure logic testing (Node.js):

1. Create `tests/unit/` directory
2. Use simple `assert` module (no dependencies)
3. Run with `node tests/unit/*.test.js`

**Example**:
```javascript
// tests/unit/store.test.js
import { AppStore } from '../../assets/js/store.js'
import assert from 'assert'

const store = new AppStore()

test('store initializes with default state', () => {
  const state = store.getState()
  assert.deepEqual(state.shifts, [])
  assert.deepEqual(state.workplaces, [])
})
```

**Key**: Both test suites must pass before proceeding to next phase.

---

### Debugging & Diagnosis Protocol

#### If Tests Fail

```
1. Run the test in isolation:
   node tests/unit/module.test.js --filter "test name"

2. Add console.logs to see state/data:
   console.log('state:', JSON.stringify(state, null, 2))

3. Check invariants:
   - Is state mutated instead of replaced?
   - Are all required fields present?
   - Did dependencies change unexpectedly?

4. Isolate the failure:
   - Does it fail in this module only, or affect others?
   - Is it a contract violation or logic bug?

5. Report findings:
   "Module X fails because: [diagnosis]. 
    Likely cause: [hypothesis]. 
    Suggested fix: [approach]"
```

#### If Integration Test Fails

```
1. Open browser DevTools
2. Open test runner at /tests/
3. Find failing test
4. Add breakpoints or console.logs
5. Trace through:
   - User action (click, input)
   - Store dispatch
   - State update
   - View subscription
   - DOM update
6. Find where the chain breaks
7. Report with minimal reproduction
```

#### If Regression Occurs

```
"Phase X broke Phase Y because:
  - [What changed]
  - [Why it broke the other module]
  - [Suggested fix]"
```

---

### Code Quality Expectations

#### Naming Conventions

**Functions**:
- Pure functions: `camelCase` (e.g., `calculateTotalHours`)
- Class methods: `camelCase` (e.g., `store.getState()`)
- Private functions: `_camelCase` (e.g., `_validateShift`)
- Event handlers: `handle<Action>` (e.g., `handleSaveClick`)
- Calculators: `get<Noun>` or `calculate<Noun>` (e.g., `getTotalSales`)

**Variables**:
- Immutable data: `camelCase` (e.g., `const state`)
- Mutable data: `camelCase` with descriptive names (e.g., `let eventListeners = []`)
- Private: `_camelCase` (e.g., `_internalCache`)

**Classes**:
- `PascalCase` (e.g., `AppStore`, `StorageAdapter`)
- Interfaces: `PascalCase` with `Interface` suffix or use comments (e.g., `StorageAdapterInterface`)

#### Comments

**Use comments sparingly** (code should be self-documenting):

✅ **DO comment**:
```javascript
// Convert HH:MM to minutes, accounting for overnight shifts
// If endTime < startTime, it's the next day
const durationMinutes = calculateDuration(startTime, endTime, isOvernight)
```

❌ **DON'T comment**:
```javascript
// Initialize array
const shifts = []

// Add 1 to x
let x = y + 1
```

#### Module Structure Template

```javascript
/**
 * MODULE: shift.js
 * RESPONSIBILITY: Shift CRUD operations and validation
 * 
 * Public API:
 *   - addShift(shiftData) → { id, ...shift }
 *   - updateShift(id, changes) → updated shift
 *   - deleteShift(id) → void (soft delete)
 *   - getShift(id) → shift or null
 * 
 * Internal API (not for external use):
 *   - _validateShift(shift) → errors[] or []
 *   - _normalizeShift(data) → normalized data
 */

import { store } from './store.js'
import { validateDateTime, validateRequired } from '../validators/index.js'

// Public API
export function addShift(shiftData) {
  const errors = _validateShift(shiftData)
  if (errors.length) {
    throw new Error(`Shift validation failed: ${errors.join(', ')}`)
  }
  
  const shift = _normalizeShift(shiftData)
  return store.dispatch({ type: 'ADD_SHIFT', payload: shift })
}

// Private implementation
function _validateShift(data) {
  const errors = []
  if (!data.date) errors.push('date required')
  if (!validateDateTime(data.startTime)) errors.push('invalid start time')
  // ...
  return errors
}
```

---

### Version Control & Commits

#### Commit Message Format

```
[Phase X] Brief description of what changed

Detailed explanation if needed.

Files changed:
- assets/js/store.js (new)
- assets/js/actions.js (new)
- tests/unit/store.test.js (new)

Breaking changes: None
```

#### When to Commit

- After each **complete deliverable** (not every micro-change)
- After **all tests pass** for that deliverable
- With **clear, descriptive message**

#### Branching (Optional)

If using git:
- `main` = stable, production-ready
- `v1-core-architecture` = Phase 1-3 work
- `v1-features` = Phase 4-6 work

Merge to main only after verification gate passes.

---

### Handling Breaking Changes & Migrations

#### Current Data (v0.x) → v1.0 Schema

**Situation**: User has existing shifts in old format.

**Migration Strategy**:
1. Detect version mismatch (Phase 1 storage layer)
2. Run versioned migration (`v0_to_v1_migration`)
3. Convert old data:
   - `shift.sales` (single number) → `shift.reports[0].sales` (object with categories)
   - `shift.mealPeriod` (enum) → `shift.reports[0].label` (string)
   - Preserve all other fields
4. Verify: 100% data integrity, nothing lost
5. Keep old data in backup key (recovery if needed)

**Test**:
```javascript
test('v0 to v1 migration preserves data', () => {
  const v0Data = { shifts: [...], workplaces: [...] }
  const v1Data = migrate(v0Data)
  
  // Verify counts match
  assert.equal(v0Data.shifts.length, v1Data.shifts.length)
  
  // Spot-check a shift
  assert.equal(v0Data.shifts[0].sales, v1Data.shifts[0].reports[0].sales.food + ...)
})
```

**Agent Note**: If migration fails or is unclear, report immediately. Data loss is unacceptable.

---

### Coordination Points: When to Ask for Direction

You **must ask** (don't decide unilaterally) when:

1. **Design ambiguity**: "Should paystubs calculate taxes?"
2. **Scope creep**: "Should I add feature X while here?"
3. **Breaking changes**: "Should we keep backward compat or clean break?"
4. **Performance tradeoff**: "Cache everything or calculate on-the-fly?"
5. **Testing strategy**: "Should I test browser X or is Chrome sufficient?"
6. **Data model change**: "Should we add field Y to shift schema?"
7. **Error handling**: "Should failed export retry or just show error?"
8. **Accessibility**: "Is this component accessible enough or needs refactor?"

**Use the AMBIGUITY REPORT template** (above). Don't guess.

---

### Success Criteria Checklist

#### By End of Phase 1 (Store + Storage):
```
[ ] AppStore class works, fully tested
[ ] Actions dispatch correctly, state updates
[ ] Undo/redo works in tests
[ ] LocalStorage adapter reads/writes
[ ] v0 → v1 migration preserves data
[ ] Corruption recovery tested
[ ] All tests pass (>80% coverage)
[ ] No external code depends on this yet (safe to refactor)
```

#### By End of Phase 2 (Models + Calculators):
```
[ ] Shift, Report, Label models CRUD tested
[ ] All validations work
[ ] Dashboard calculator matches manual calculations
[ ] Paystub forecast calculation correct
[ ] Pay period grouping works for all frequencies
[ ] Edge cases handled (overnight, zero break, empty period)
[ ] All tests pass
```

#### By End of Phase 3 (UI Foundation):
```
[ ] Design system CSS complete (tokens, components)
[ ] Light + dark themes work
[ ] Responsive on all screen sizes
[ ] Keyboard navigation works
[ ] Screen reader announces all content
[ ] WCAG AA contrast verified
[ ] Focus states visible everywhere
```

#### By End of Phase 4 (Shift Entry):
```
[ ] Guided entry: 90 seconds to first shift
[ ] Can save and load shifts
[ ] Draft auto-saves and resumes
[ ] Undo/redo works in form
[ ] Validation messages clear
[ ] Multiple reports per shift supported
```

#### By End of Phase 5 (Core Views):
```
[ ] Dashboard calculates and displays correctly
[ ] History lists and filters shifts
[ ] Can edit and delete shifts
[ ] Settings persist
[ ] Store updates propagate to views
```

#### By End of Phase 6 (Paystubs):
```
[ ] Forecast calculated correctly
[ ] Can enter actual paystub
[ ] Comparison shows match/mismatch
[ ] Can save and retrieve paystub
```

#### By End of Phase 7 (Export/Import):
```
[ ] JSON export/import works
[ ] CSV export is correct format
[ ] Can import and merge data
[ ] PWA caches correctly
[ ] Works offline
```

#### By End of Phase 8 (QA):
```
[ ] All tests pass
[ ] >80% coverage
[ ] Manual checklist completed
[ ] Accessibility audit: AA compliant
[ ] No critical bugs
[ ] Error messages helpful
```

#### By End of Phase 9 (Design):
```
[ ] Visual design locked
[ ] Tokens applied consistently
[ ] Professional, polished appearance
[ ] No "AI slop" look
```

#### By End of Phase 10 (Deploy):
```
[ ] Version updated to 1.0.0
[ ] Deployed to live URL
[ ] README updated
[ ] CHANGELOG written
[ ] No regressions on live
[ ] Ready to share
```

---

## Final Notes for Implementation Agent

### You Are the Architect Now

This plan is **deterministic and complete**, but not rigid. If you discover:
- A better way to structure a module
- A missing edge case
- An unclear contract

**Report it**, propose a fix, and ask. This is healthy.

### Trust the Sequence

The phases are ordered for a reason:
1. Store first (everything depends on it)
2. Models second (store gives you the data)
3. UI third (models give you something to display)
4. Features fourth (now you have the foundation)
5. QA last (now you have something to test)

Don't skip phases or reorder. It will cause regressions.

### Move at a Sustainable Pace

This is a week or two of focused work. If you find:
- Tests taking too long to run
- Code getting hard to follow
- Bugs appearing in earlier phases

**Slow down and debug.** Fixing now saves 10x time later.

### Documentation is Code

Write it as you go:
- Module comments (public API)
- Test comments (what scenario is this?)
- Edge case comments (why is this check needed?)

Future you (or the next developer) will thank you.

---

## Appendix: Quick Reference

### Core Module APIs (Lock These)

#### AppStore
```javascript
store.getState() → frozen state object
store.dispatch(action) → updated state
store.subscribe(listener) → unsubscribe function
```

#### Actions
```javascript
{ type: 'ADD_SHIFT', payload: { ... } }
{ type: 'UPDATE_SHIFT', payload: { id, changes } }
{ type: 'DELETE_SHIFT', payload: { id } }
{ type: 'UNDO' }
{ type: 'REDO' }
```

#### StorageAdapter
```javascript
adapter.read(key) → Promise<value>
adapter.write(key, value) → Promise<void>
adapter.delete(key) → Promise<void>
adapter.sync() → Promise<void>
```

#### Shift Model
```javascript
addShift(data) → shift
updateShift(id, changes) → shift
deleteShift(id) → void
getShift(id) → shift | null
```

#### Calculators
```javascript
getTotalHours(shifts, start?, end?) → number
getTotalSales(shifts, start?, end?) → number
calculateForecast(shifts, payPeriod) → { hours, sales, tips }
```

---

**Status**: READY FOR IMPLEMENTATION

This plan is complete, locked, and ready for an autonomous agent or developer to execute phase-by-phase. 

**Start with Phase 0 (Audit)**. Everything flows from there.

Good luck! 🚀
