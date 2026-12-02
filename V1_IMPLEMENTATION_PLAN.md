# Shift Ledger: Product and Refactor Plan

**Status:** Active plan, reconciled 2026-12-02. Implementation is ongoing; no overall refactor or v1.0 completion is claimed.

This is the authoritative plan for the refactor and the related product work. [README](./README.md) describes the app as it exists; [ROADMAP](./ROADMAP.md) holds the broader product backlog. The [original architecture plans](./docs/refactor-history/README.md), [earlier implementation plan](./_archived/V1_IMPLEMENTATION_PLAN_2026-12-02.md), and dashboard proposals preserve ideas and history, not verified progress or automatic approval to implement their details.

## Vision

Make Shift Ledger a reliable, maintainable, polished product that is easy to start using and offers richer capabilities when people need them. Keep the existing depth: flexible reports, multiple workplaces and roles, incomplete shifts, worked-period labels, and existing appearance options. Improve the dashboard and the Work and Pay experiences so people can understand their work and earnings, including workplace-specific pay periods.

The original goal of a substantial architectural improvement remains: clear ownership, understandable flows, isolated business rules, safe persistence, and meaningful end-to-end verification. Extracting modules or generating documentation alone does not meet that goal.

## Evidence-based baseline

| Area | Present in the code | Still to do |
| --- | --- | --- |
| Persistence and state | Shift repository uses a shift-only store and synchronous persist-before-publish transactions; settings and workplaces have separate repositories; form state and form undo are separate. Storage adapters, recovery, migration and backup boundaries exist. | Map and verify the full ownership and failure paths. A single app-wide store and live async adapter have **not** been implemented. |
| Entry | Guided and edit flows, drafts, validation, preview and save exist in the app. The live app uses the production-tested entry coordinator for guided mode, position, navigation and progression; app-specific validation, preview, auto-advance and drafts remain in the app. | Continue clarifying ownership and examine how to simplify the entry experience; existing behavior is a safety baseline, not a mandated future design. |
| Dashboard | Summary helpers and the dashboard coordinator are used by the live app; it displays totals, week/month summaries and recent shifts. | Verify integration against real workflows; workplace-aware pay periods, richer customization and the redesign are proposals, not delivered features. |
| Work and Pay | Workplaces, roles, wages and pay-period settings exist; the Paystubs tab is a placeholder. | Design and implement the requested Work and Pay experiences and reconciliation. |
| Verification | Node and browser test suites have fresh baselines; an application confirmation race affecting rapid restore retry was reproduced and fixed. | Continue verifying workflows, offline updates and failure paths across supported environments. |

The prior plans reused phase numbers for different work. Do not equate historical “Phase 1–5 complete” with the original v1.0 deliverables. The [status page](./docs/refactor-phases/PHASE-STATUS.md) summarizes current evidence.

## Non-negotiable safeguards

- Preserve existing shifts, drafts, settings, workplaces, roles, visual styles, incomplete shifts, worked periods and flexible reports unless the user explicitly approves a change. Simple defaults must not remove advanced capabilities.
- Preserve missing versus zero, report coverage and reference-only reports, historical role names and hidden values, unknown fields, legacy Double and draft/backup compatibility.
- Keep saved bytes safe: persist before publishing state, preserve migration/recovery copies and backup rollback, surface failures, and retain unsaved work for retry. Do not silently overwrite unreadable data.
- Keep direct-file startup and the build-free classic-script PWA working; verify service-worker caching and offline reload for runtime changes.
- Keep form undo separate from saved-shift undo unless a deliberately designed replacement preserves both semantics. Do not swap the live synchronous persistence path for an async adapter without a reviewed migration and failure model.
- Prefer cohesive boundaries and clear contracts over line-count targets, speculative cloud infrastructure, a mandatory global store, or a full rewrite. A larger change is appropriate when it demonstrably improves ownership and can be verified safely.

## Workstreams and dependencies

These are named workstreams, not a renumbering of historical phases. Status below is planning status, not a claim that work has begun. Several can be researched in parallel; implementation dependencies are explicit.

### A. Baseline, verification and data safety — first

**Goal:** Know what works and have a trustworthy way to detect regressions.

- [ ] Record the worktree and exact commands, environments and results for the existing Node suites and browser workflow suite. Distinguish Node's `node --test` from Vitest and the browser runner; make sure coordinator tests actually exercise production code.
- [x] Investigate the previously reported intermittent backup-restore browser failure. A delayed dialog close could cancel the next confirmation; fixed in the app and covered by deterministic browser tests.
- [ ] Verify save, failed save and retry, edit, incomplete shifts, drafts, backup/restore and rollback, migration/recovery, direct-file startup and offline reload. Note any unavailable checks and track concrete defects.
- [ ] Document actual storage keys, ownership, write order, recovery, and supported legacy formats against the code.

**Gate:** Reproducible baseline and known gaps recorded; no unverified “zero regressions” claims. Blocking data-safety defects are resolved before changing affected persistence.

### B. Entry and architecture — depends on A's relevant baseline

**Goal:** Make the most coupled workflow understandable and safely changeable, not just smaller.

- [ ] Trace new entry, guided progression, form values, report dialog, drafts, undo/redo, validation, preview, edit, save and retry; describe who owns each state and transition.
- [ ] Compare the unused entry coordinator with those live behaviors and test the actual module. Decide whether to integrate it, adapt it, or remove it; avoid introducing a second source of truth.
- [ ] Extract cohesive entry responsibilities in reversible slices; keep DOM focus and rendering with their proper owner. Cover back navigation, role changes, draft restoration, incomplete records, flexible reports and failure paths in real browser workflows.
- [ ] Review state/store and storage boundaries against actual coupling. Propose a more centralized design only where it improves the app and preserves data/failure semantics; document explicit interfaces, ownership and migration before changing the live write path. Retain the useful existing shift store and repositories.
- [ ] Assess history, settings and workplace UI boundaries after mapping them; extract where doing so improves comprehension and testing.
- [ ] Review the guided entry experience for unnecessary friction before committing to further structural changes. Propose improvements and agree on material behavior changes with the user rather than preserving clunky interactions as an end goal.

**Gate:** Documented, coherent entry ownership; production code tested directly; users can enter, resume, edit, preview and save without regressions. Architecture changes must have explicit data and rollback contracts.

### C. Product design: dashboard, Work and Pay — can start alongside A/B

**Goal:** Turn the original vision and the user's request into a consistent, implementable experience.

- [ ] Map current navigation, workplace setup, shift history and Pay placeholder. Define what belongs on Dashboard, Work and Pay and how users move among them.
- [ ] Design a useful simple default and progressively available power-user controls: workplace context, current pay periods, time ranges, relevant earnings and customizable cards. Preserve access to existing dashboard information and preferences unless an approved migration replaces them.
- [ ] Reconcile the [original dashboard proposal](./DASHBOARD_REDESIGN_PROPOSAL.md), [refined proposal](./DASHBOARD_REDESIGN_REFINED.md), and [later adjustments](./PHASE_5A_FINAL_ADJUSTMENTS.md): their card defaults and recent-shift recommendations differ. Treat them as options, not decisions.
- [ ] Specify empty states, no workplace or pay-period configuration, multiple and archived workplaces, incomplete shifts, unknown wages, missing versus zero reports, mobile and keyboard/screen-reader flows.
- [ ] Decide with the user on material UX or scope changes: navigation and workplace management placement, default/optional cards, onboarding/default workplace behavior, customization depth, and any appearance changes. Do not remove existing themes or workflows by assumption.

**Gate:** Reviewed flows, data definitions and acceptance examples; user approval for consequential behavior and navigation decisions before implementation.

### D. Shared pay-period and earnings foundation — depends on A and approved C semantics

**Goal:** One tested source of truth for dashboard and Pay calculations.

- [ ] Reuse existing workplace `payPeriod` configuration rather than inventing a parallel schema. Define bounds for weekly, biweekly using its anchor date, semimonthly and monthly; resolve semimonthly boundaries explicitly before implementation.
- [ ] Specify local-date behavior, inclusive boundaries, leap years, daylight-saving changes, overnight shifts and grouping by shift start date; test boundaries and multiple workplaces.
- [ ] Specify gross estimated wages, tips and other amounts separately, including missing hours/reports, incomplete records, unpaid breaks, absent wages, historical wage changes, and potential double counting. Do not present an estimate as actual take-home pay or manufacture missing values.
- [ ] Define how changing pay-period settings affects historical periods and how unconfigured workplaces and manually entered periods behave. Any new persisted data requires a compatible backup, migration, recovery and failed-write design.

**Gate:** Shared calculations have explicit examples and focused tests, including no-config, historical and boundary cases; financial limitations are visible to users.

### E. Dashboard and Work experience — depends on C and relevant D calculations

**Goal:** Deliver the substantial, customizable dashboard and Work improvements.

- [ ] Implement the agreed default dashboard, workplace/pay-period summaries, appropriate empty states and clear navigation.
- [ ] Add agreed power-user customization and useful comparisons in small slices; define preference migration and safe behavior for saved settings.
- [ ] Implement the agreed Work navigation and workplace/role/history experience without losing existing edit, filtering and management capabilities.
- [ ] Test real data and accessibility across narrow and wide layouts, multiple workplaces, incomplete shifts, legacy data, customization persistence and failed writes.

**Gate:** End-to-end dashboard and Work workflows match approved designs and preserve existing capabilities and data.

### F. Pay and paystubs — depends on C and D; coordinate navigation with E

**Goal:** Enable people to compare work-derived estimates with actual paystub information.

- [ ] Design pay periods and paystub entry, editing, deletion and review, including workplace association, pay dates, gross/net amounts, deductions and notes where agreed.
- [ ] Define forecast versus actual comparisons and their limitations; distinguish gross from net, recorded from estimated, and unavailable from zero. Do not claim to compute taxes or payroll accurately without a designed model.
- [ ] Include unconfigured workplaces/manual periods and rules for later configuration changes. Specify persistence, validation, backup/restore, migration and recovery before implementation.
- [ ] Test multiple workplaces, period boundaries, partial data, corrections, backup round trips and storage failure/retry.

**Gate:** Usable, understandable reconciliation and safe persistence, not just a placeholder or mockup.

### G. Product polish and release readiness — ongoing, final gate after B/E/F

- [ ] Improve guided onboarding and entry speed without removing advanced workflows. The original 90-second target is an aspiration: define a representative scenario and measure it with real users before claiming it.
- [ ] Review design consistency, mobile responsiveness, light/dark modes and existing styles; obtain approval before removing or replacing user options.
- [ ] Run keyboard, focus, contrast, zoom/reflow and screen-reader checks against WCAG 2.1 AA; record actual results rather than asserting compliance.
- [ ] Verify current browsers/devices as available, offline install/update, direct-file startup, export/import, corruption and quota handling, data preservation, and performance with representative larger datasets.
- [ ] Update user/developer documentation to match shipped behavior; record known issues, deployment and rollback steps. Confirm launch scope with the user before claiming release readiness.

**Gate:** Agreed launch workflows and acceptance criteria pass with evidence; unresolved issues and untested environments are explicit.

## Next concrete slice

Continue workstream B by evaluating guided-entry friction and ownership together. Report evidence and agree on material design choices before changing user-facing behavior. Do not declare a workstream complete based on a test count, a new module, a diagram, or a document.

## Verification and documentation rules

For each implementation slice, run the smallest relevant existing tests, add focused regression tests for changed behavior, and run browser workflows for UI integration. At integration checkpoints run the full applicable Node and browser suites; report exact commands, results and limitations. Use an isolated localhost origin for browser tests, never run two test pages on it concurrently, and stop temporary servers. For script changes check script load order, service-worker precache/version, direct-file startup and offline reload. Exercise persistence failure and retry when affected.

Update this plan and [status page](./docs/refactor-phases/PHASE-STATUS.md) only when supported by code and verification evidence. Update [README](./README.md) for shipped behavior and [ROADMAP](./ROADMAP.md) for product priorities. Historical reports are snapshots, not current requirements. The [documentation guide](./DOCUMENTATION_MAINTENANCE.md) explains the maintenance policy.
