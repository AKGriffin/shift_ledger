# Developer Quick Reference

1. Read [README](./README.md) for the current app, setup and test instructions.
2. Read the [active plan](./V1_IMPLEMENTATION_PLAN.md) and [current status](./docs/refactor-phases/PHASE-STATUS.md) before choosing work. Historical phase numbers are not a reliable status indicator.
3. Before editing, trace the live code and relevant failure paths. Preserve existing data, drafts, features, direct-file startup and offline use.
4. Implement a small, coherent slice. Test production code and the affected browser workflow, including persistence failure and retry when relevant.
5. Record exact verification results and limitations. Update the active plan/status only when the evidence supports it; update the README for shipped behavior.

The [documentation maintenance guide](./DOCUMENTATION_MAINTENANCE.md) explains which documents to update. [Historical plans](./docs/refactor-history/README.md) and proposals are context, not instructions to replace existing behavior.
