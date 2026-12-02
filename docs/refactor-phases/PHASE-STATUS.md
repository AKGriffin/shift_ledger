# Refactor and product work: current status

**Reconciled:** 2026-12-02. The [implementation plan](../../V1_IMPLEMENTATION_PLAN.md) is authoritative. Historical phase numbers described different efforts and are not comparable.

## Workstream A: Baseline, Verification and Data Safety — in progress

### Evidence-Based Baseline (2026-12-02)

| Area | Evidence-based status |
| --- | --- |
| **Node Test Baseline** | ✓ **250 tests passing** (latest full run, 0 failures). Full suite recorded in [BASELINE-RESULTS-2026-12-02.md](./BASELINE-RESULTS-2026-12-02.md). |
| **Browser Tests** | ✓ Custom HTML runner: **287/287 passing** in a real browser. Vitest migration is incomplete: `npm test` registers no tests because browser files use the custom test API. |
| **Backup-Restore** | The Node backup tests pass. A delayed confirmation close could cancel a later restore prompt; this application race is fixed and covered by deterministic dialog and restore-retry browser tests. |
| **Data Safety** | ✓ Persist-before-publish verified in 10+ tests. Recovery boundaries and corrupt-data handling tested and documented in [STORAGE-ARCHITECTURE.md](./STORAGE-ARCHITECTURE.md). |
| **Storage Architecture** | ✓ Documented: 6 primary storage keys, write order, recovery model, atomicity guarantees. Full specification in [STORAGE-ARCHITECTURE.md](./STORAGE-ARCHITECTURE.md). |

### Verified Workflows ✓

- Persistence & state management (10+ tests)
- Backup serialization & restoration (9 tests)
- Shift entry & forms (50+ tests covering guided, manual, validation, drafts)
- Shift persistence (20+ tests covering load, save, undo/redo, recovery)
- Financial calculations (29 tests covering reports, tips, duration, inference)
- Dashboard (25+ tests covering summaries, totals, periods)
- Workplaces & roles (16+ tests covering management, linking, pay periods)
- Store & state management (17+ tests covering snapshots, dispatch, transactions)
- Draft handling (10+ tests covering creation, restoration, conversion)

### Gate Status: Partially verified

- Reproducible baseline with exact commands and results recorded
- Known gaps documented (Vitest migration and remaining app-owned guided-entry behavior)
- No unverified "zero regressions" claims
- Relevant entry baseline supports continuing Workstream B. The reproduced confirmation race is fixed; untested environments and broader failure paths remain subject to verification.

---

## Remaining Workstreams (Planned)

| Area | Evidence-based status |
| --- | --- |
| **B. Entry and architecture** | Coordinator now handles live guided mode, step position/navigation, and progression. Validation, preview/review, auto-advance, and drafts remain app-owned; assess entry friction and plan UX improvements rather than preserve clunky behavior as an end goal. |
| **C. Product design: dashboard, Work and Pay** | Mapping current navigation, reconciling proposals, defining UX flows. Requires user input before implementation. |
| **D. Shared pay-period foundation** | Reusing existing payPeriod config, defining bounds and calculations. Depends on A and C. |
| **E. Dashboard and Work experience** | Implementing agreed defaults and customization. Depends on C/D. |
| **F. Pay and paystubs** | Designing paystub entry and reconciliation. Depends on C/D. |
| **G. Product polish and release readiness** | Onboarding, accessibility, offline behavior, documentation. Final gate. |

Historical reports, such as the [incomplete-shifts checklist](./VERIFICATION_CHECKLIST.md), may contain stale line numbers, claims and checkboxes. They are not a current full-project verification record. Current status is in this file and linked detailed reports.
