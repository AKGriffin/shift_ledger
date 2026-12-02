# Shift Ledger: Product Vision

**Status:** Work in progress; the refactor and v1.0 product work are not complete. See the [active implementation plan](./V1_IMPLEMENTATION_PLAN.md) and [evidence-based status](./docs/refactor-phases/PHASE-STATUS.md).

Shift Ledger should become a polished, reliable, maintainable product: straightforward for a new user, with deeper reporting and customization available when needed.

The intended direction includes:

- Clear architecture and safe, understandable ownership of data and workflows.
- A streamlined entry experience that retains flexible reports, drafts and advanced options.
- A useful, customizable dashboard with workplace and pay-period context.
- Improved Work and Pay experiences, including paystub entry and comparison of actual pay with clearly labeled estimates.
- Accessible, responsive design, offline use, backups and robust handling of existing data.

Some foundations already exist, including repositories, a shift store and extracted helpers. They do not constitute a complete app-wide store, completed entry integration, a dashboard redesign or a paystub feature.

Existing data, workflows and appearance options remain in scope. Material changes to navigation, onboarding, dashboard defaults and visual styles require review rather than being treated as already approved. A 90-second entry flow and WCAG 2.1 AA are goals to measure and verify, not current claims. Cloud synchronization is a possible future product decision, not a prerequisite or a promised implementation.

The [original vision](./docs/refactor-history/v1-architecture-EXECUTIVE-SUMMARY.md) and [dashboard proposals](./DASHBOARD_REDESIGN_PROPOSAL.md) remain available for context. Where they conflict with one another, the active plan identifies the decision to resolve.
