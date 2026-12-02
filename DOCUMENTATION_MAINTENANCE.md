# Documentation Maintenance

Documentation must distinguish shipped behavior, verified results, active plans and historical proposals.

## Sources of truth

- [README](./README.md): current user-facing behavior, setup, test commands and actual architecture.
- [V1_IMPLEMENTATION_PLAN](./V1_IMPLEMENTATION_PLAN.md): active product/refactor goals, dependencies, open decisions and acceptance gates.
- [Current status](./docs/refactor-phases/PHASE-STATUS.md): concise evidence-based progress and immediate next work.
- [ROADMAP](./ROADMAP.md): broader product priorities and backlog; link to the plan rather than duplicating phase status.
- [Documentation index](./docs/INDEX.md): navigation and identification of historical documents.

Code and observed tests are evidence of implementation. Plans, diagrams, generated summaries, test counts and phase labels are not evidence that a feature is integrated or correct.

## When work changes

1. Update the relevant plan checklist and status only after inspecting the live integration and completing its acceptance checks. Record partial work as partial.
2. Record the exact test commands, date, results and unrun or failed checks in the change report or appropriate current status. Never equate a unit-test pass with end-to-end verification or claim zero regressions without evidence.
3. Update README behavior, persistence contracts, setup or test instructions when they actually change. Update the roadmap when priorities or feature status change.
4. Keep material UX decisions marked as open until the user approves them. Record data migration, backup compatibility and rollback decisions with the affected feature.
5. Maintain working relative links. Label old proposals and session reports as historical instead of presenting their old “ready” or “complete” claims as current.

Prefer concise updates to existing documents over new phase reports or duplicated summaries. Do not invent dates, deadlines, test counts, compliance, approval or completion. When uncertain, describe what is known and what still needs verification.
