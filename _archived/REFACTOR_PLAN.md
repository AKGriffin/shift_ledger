# Shift Ledger refactor plan

## Purpose and status

This is the working plan for making the existing app easier to maintain without
changing its behavior or losing user data. It replaces the implementation
direction in the [historical plans](./docs/refactor-history/); those documents
are preserved as records, not current requirements. The [product roadmap](./ROADMAP.md)
remains separate from this refactor.

The app remains a build-free, classic-script PWA that can also start by opening
`index.html` directly. It is restaurant-focused today; future industry presets or
other product changes need their own design, not speculative refactoring now.
Support multiple workplaces in one app. Do not introduce separate apps or
automatic cloud sync as part of this plan.

### Progress

- The live shift repository and store, settings and workplace repositories,
  backup/restore, migration and recovery boundaries are in use.
- Calculations, validation, shift assembly, CSV, presentation, filtering,
  navigation, updates, draft conversion, form history and report helpers have
  been separated from the main UI script.
- The main script still coordinates form controls, guided entry, draft
  restoration, review and saving, and view rendering. State is deliberately
  split: shifts use the store; settings, workplaces and form state do not.
- The worked-period and guided-position extractions are verified in the
  worktree but were not committed when this plan was written. Preserve them.
- Most recent full verification: 180 Node tests and 282 browser tests passed;
  direct-file startup and offline reload passed. One backup-restore browser test
  failed once and passed in two subsequent full runs. Investigate it rather
  than assuming a clean run proves it cannot recur.

## Principles and safeguards

- Preserve existing shifts, incomplete shifts, workplaces, roles, themes,
  reports, drafts, guided entry, editing and preview. No feature removal,
  schema rewrite or workflow redesign is authorized by this refactor.
- Preserve flexible-report coverage, missing versus zero amounts, historical
  role names, hidden historical values, unknown fields, legacy Double and
  worked-period compatibility, and legacy draft and backup recovery.
- Persist before publishing state. On failure, keep existing saved bytes and
  retain user-entered work; preserve migration backups, recovery copies and
  restore rollback behavior. Never silently replace unreadable data.
- Keep form undo/redo separate from saved-shift state. Do not replace the live
  synchronous persistence path with an async adapter without a separate
  design and explicit verification of failure and migration behavior.
- Keep current guided-entry and Edit/preview behavior. A dialogue-tree
  redesign, role presets, label-driven workflows, paystubs and cloud sync are
  product ideas, not refactor requirements.
- Extract only cohesive responsibilities that reduce coupling or make risky
  behavior meaningfully testable. Avoid line-count targets, needless wrappers,
  a forced single global store, or a new module for every small function.
- Keep code changes small and reversible; integrate existing uncommitted work,
  do not overwrite unrelated changes, and do not push without a request.

## Remaining work, in order

1. **Secure the baseline.** Preserve and, when permitted, commit the two
   verified pending slices. Confirm the worktree and current test results before
   starting the next slice. The previously denied commit must not be bypassed.
2. **Make browser verification reliable.** Investigate the intermittent
   backup-restore test failure, including whether the test harness or the app
   causes it. Capture the actual error, reproduce on isolated origins, and fix
   only a demonstrated cause. Preserve storage restoration and the requirement
   that tests never run concurrently on the same origin. Do not mask failures
   with retries or loosen assertions merely to pass.
3. **Map and reduce the shift-entry boundary.** Trace how form controls,
   guided progression, draft save/restore, form history, validation, preview
   and persistence interact. Document their ownership and invariants, then
   choose the smallest cohesive extraction that reduces shared state or
   duplicate orchestration. Keep DOM rendering and focus handling where they
   belong; preserve drafts, back navigation, errors and retry behavior. Avoid a
   wholesale form rewrite or creating a second source of truth.
4. **Review remaining UI boundaries.** Only after shift entry is understood,
   assess whether dashboard/history rendering and workplace/settings dialogs
   have cohesive pieces worth isolating. Extract them only when the change
   improves comprehension or testing without obscuring control flow.
5. **Harden and document the resulting architecture.** Document actual data
   ownership, storage keys, recovery and migration paths, report semantics,
   module loading and testing. Check unresolved data-safety and integration
   risks; address demonstrated issues within scope and record others for
   separate product or reliability work.
6. **Stop and reassess.** Use the exit criteria below. Return to the product
   roadmap instead of continuing extraction solely to shrink `script.js`.

## Verification for each slice

- Run the smallest relevant Node tests and browser workflows, adding focused
  regression cases for changed behavior and important compatibility edges.
  At integration checkpoints run the full Node and browser suites using the
  commands in the [README](./README.md).
- Browser tests change origin-scoped storage. Use a fresh isolated localhost
  origin, never run two test pages on that origin at once, wait for the full
  result, and stop temporary servers afterward.
- For runtime script changes, verify classic-script load order, update the app
  version and service-worker precache when needed, and confirm direct-file
  startup and offline reload on a fresh origin. Include precache assertions for
  newly loaded modules.
- Exercise affected failure paths, including persistence failure, unchanged
  saved bytes, draft recovery and safe retry, where applicable. Verify behavior
  rather than relying on line counts or coverage percentages.
- Check the diff and document changes. Commit verified slices locally when
  permitted; never push automatically. Report any blocked or flaky checks
  honestly.

## Refactor exit criteria

- Data write, migration, recovery and backup ownership is understandable and
  guarded by focused failure-path tests.
- Shift entry has a documented flow and coherent ownership; a future change
  can be made without tracing unrelated screens or duplicating state.
- Core entry, edit, preview, save, history, dashboard, backup and offline
  workflows pass on the current code, including legacy-data and failure cases.
- Direct-file and offline support still work, and the known intermittent
  browser failure is either resolved or documented with evidence and a
  separately tracked follow-up.
- The remaining main script is understandable enough to change safely, even
  if it is still large. No arbitrary module count or line limit is required.

## Future decisions, outside this refactor

Restaurant role presets could eventually offer editable starting capabilities
and defaults alongside custom roles. They must not overwrite historical shifts.
Consider broader industry support within one app when real requirements are
known, including people with workplaces in different industries. Separately
decide how incomplete shifts contribute to summaries and whether labels should
affect entry. Consult the product roadmap and confirm user-facing changes
before implementing any of these ideas.
