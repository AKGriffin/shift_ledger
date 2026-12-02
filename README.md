# Shift Ledger

A lightweight, browser-based shift tracker for recording work hours, sales, tips, and notes. The app is built with plain HTML, CSS, and JavaScript and does not require a build step or external dependencies.

## Run locally

Open `index.html` in a modern browser, or serve the project directory with any static web server. Browser storage is scoped to the origin, so use the same browser and URL to see the same saved data.

## Install and offline use

The app is installable and can load its app shell offline after its first successful visit. To use PWA features, serve it from `localhost` during development or deploy it over HTTPS; opening the HTML file directly does not enable service workers. Use your browser's Install app / Add to Home Screen command when available.

The service worker caches the app shell and static assets, including the standalone refactor modules and their dependencies. When deploying an update, increment `SHIFT_LEDGER_VERSION` in `assets/js/app-version.js` so installed copies replace their old cached assets. The app checks for updates when it returns online or to the foreground and offers a manual reload when one is ready. Unsaved shift-form changes trigger a confirmation before reloading or leaving the page.

## Features

- Record, edit, and delete shifts
- Add one or more worked-period labels independently from reports. Suggestions come from workplace settings, but labels are always free text; a legacy Double designation is retained without inventing periods.
- Track clock-in/out times, breaks, sales, tips, and multiple shift notes
- Record auto-gratuity separately from other tips; it is included in net tip totals and preserved in backups and CSV exports.
- For any shift, add labeled or unlabeled reports with optional label presets. When adding another report, choose whether it represents a later period to add or a combined whole-shift total that replaces earlier amounts. Reports added after a whole-shift total are added to it; earlier reports remain available for reference and calculations. A replaced whole-shift report is retained as reference-only. Sales and tips availability are independent, and a whole report can be set not to fall back to separate reports when a category is missing. Leaving the report list empty means no report; a zero-valued report is a distinct, present report. The shift preview shows the resulting card and a report-by-report calculation before saving.
- Legacy single-shift amounts and older double reports are converted to flexible reports. Legacy singles receive a strict whole-shift report, while old double details retain their part, whole, or reference coverage. Amounts, explicit zeroes, missing fields, report-availability flags, and role capability history are retained. Before converting saved shifts, the original data is copied to browser storage under `shift-ledger-shifts-v1-pre-flexible-reports` (or a numbered suffix if needed); saving is disabled if conversion cannot safely be persisted. Older JSON backups can still be imported, and unfinished legacy drafts remain resumable.
- Log overnight shifts by recording the date the shift starts; an earlier clock-out (or break end) is treated as the next day. The full shift is grouped under its start date in summaries and history filters.
- Review all-time, current-week, and current-month totals
- Use consistent headings and responsive spacing across the dashboard, shift entry, history, and settings views
- Switch between the main views with a thumb-friendly bottom navigation on mobile
- Filter shift history by date range and job; sort by date, sales, or tips
- Keep sorting in reach and manage date/job filters in an accessible dialog; active filters appear as removable chips under the controls
- Navigate with the keyboard and screen readers: a skip link, focus moves to the page heading and the tab title updates when you switch pages, and animations are reduced when your system asks for it
- Export all saved shifts as a CSV file
- Choose among seven visual styles—Minimalist, Material, Neo-brutalist, Cyberpunk/Synthwave, Glassmorphism, Modern Skeuomorphism, and High-Contrast—independently from system, light, or dark mode; set the week start day, currency, and whether zero-value shift details are shown
- Review appearance, format, dashboard, and data preferences in focused settings cards with short hints for each option
- Set up workplaces and the roles you work at each one. The first launch offers a skippable setup dialog, and Settings uses the same form to add workplaces and roles. Choose a pay-period frequency and start weekday during creation (every-two-weeks periods also keep a reference date to align the cycle), and optionally record workplace start and end dates. Dates are descriptive only and don't restrict shifts or filter history. These details can be changed later in Settings. First-run setup links existing shifts to roles by job name and keeps a copy of your original shifts. In Settings you can rename, archive, and unarchive workplaces and roles, manage each workplace's worked-period suggestions, set meal-period defaults, turn default clock-in/out times and breaks on or off, add optional hourly wages, and set independent capabilities for sales reports, tips received, tips paid out, and tip-outs received. Delete roles and workplaces no shift uses. Archived items disappear from future choices, but past shifts keep their job name
- The Shifts page lists saved shifts (filter by workplace and job; cards show the role and workplace; the CSV export has a Workplace column) and has a New shift button. Entering a shift opens a full-page form without the app navigation, and a Paystubs tab is a placeholder for a future feature.
- New shifts open directly into guided entry. You can skip questions with Next; after the last question, a valid shift opens the preview, while missing or invalid information opens the full Edit form with errors. Preview also offers Edit before saving. The Reports question lets you add reports through a step-by-step flow or continue with none; each report's coverage determines how it is counted. Worked-period labels are independent of reports. Guided progress and an unfinished report are saved locally as a draft. Back on the first question leaves entry, and Cancel confirms before discarding the draft. Saved shifts open directly in Edit. The role selector appears after choosing a workplace with active roles; the last-used workplace and a single active role can be preselected. Choosing a role can prefill empty fields from its template without overwriting entered values. Role capabilities hide unused sales and tip inputs; new hidden fields save empty, while editing preserves historical amounts and report flags.
- Add a workplace or role directly from the shift form; creation returns to the unfinished shift with the new item selected and preserves the values you've already entered
- Import or download a JSON data backup, including your workplaces, roles, and optional hourly wages when readable (older backups still restore and leave your workplaces alone)

## Project direction & current work

**Current status:** The refactor and product work are ongoing, not complete. Repositories, a shift-only store and several helpers are in use; the entry coordinator is not wired into the live entry flow. The proposed workplace-aware dashboard and Pay experience remain to be designed and built.

The [implementation plan](./V1_IMPLEMENTATION_PLAN.md) is the authoritative roadmap for the refactor and product work; the [status page](./docs/refactor-phases/PHASE-STATUS.md) distinguishes existing foundations from outstanding work. See the [product vision](./V1_LAUNCH_SUMMARY.md), [broader roadmap](./ROADMAP.md), and [documentation index](./docs/INDEX.md). Use GitHub Issues to track detailed bugs and implementation work.

**Documentation**: See [DOCUMENTATION_MAINTENANCE.md](./DOCUMENTATION_MAINTENANCE.md) for guidelines on keeping documentation updated during development.

## Tests

Serve the project directory with a static web server, then open `/tests/` in the browser. Use a separate browser profile or a different localhost port from your normal app: workflow tests temporarily replace local storage and an interrupted run may not restore it. Do not run two browser test pages on the same origin at once. The browser test page runs focused app workflows for validation, saving, editing, doubles reporting, filtering, settings, deleting shifts, and offline behavior. It reports the pass/fail summary on the page and in the console. App workflow tests use a hidden iframe and restore the browser's existing shift data and settings afterward when the run finishes normally.

Headless calculation and foundation tests use Node's built-in test runner (Node 22.7 or newer), without third-party packages:

```powershell
node --test tests\shift-math.node.test.js tests\shift-time.node.test.js tests\workplaces.node.test.js tests\settings.node.test.js tests\app-data.node.test.js tests\store.node.test.js tests\storage-adapter.node.test.js tests\shift-loading.node.test.js tests\backup.node.test.js tests\shift-repository.node.test.js tests\shift-draft-repository.node.test.js tests\shift-draft-conversion.node.test.js tests\workplace-shift-linking.node.test.js tests\shift-history.node.test.js tests\shift-form-history.node.test.js tests\dashboard-summary.node.test.js tests\shift-csv.node.test.js tests\shift-presentation.node.test.js tests\shift-validation.node.test.js tests\shift-report-serialization.node.test.js tests\shift-report-steps.node.test.js tests\shift-role-template.node.test.js tests\shift-worked-periods.node.test.js tests\shift-guided-position.node.test.js tests\shift-record.node.test.js
```

These tests cover shift calculations and validation, shift presentation, dashboard summaries, shift-history filtering and sorting, CSV generation, workplace and settings rules, app data persistence, the store and shift repositories, the storage adapter, backup parsing and recovery, and shift loading and recovery; they do not replace the browser workflow tests.

The coordinator test files can also be run with Node:

```powershell
node --test tests\shift-entry-coordinator.node.test.js tests\shift-dashboard-coordinator.node.test.js
```

The entry-coordinator test constructs a separate mock implementation rather than exercising the shipped coordinator; a pass does not verify its integration. The live entry script does not use that coordinator.

## Refactor foundation

The store accepts an initial JSON-compatible state and a reducer, and updates through `dispatch`, `dispatchPersisted`, or a staged transaction. Reducers return the current snapshot for a no-op, or a new state for a change; rejected actions must throw before returning. State snapshots are copied and deeply frozen. `undo()` and `redo()` from `assets/js/actions.js` restore whole-state snapshots, with a default history limit of 100; this is not a replacement for the app's form-specific undo. Subscribers run after a state change, cannot dispatch recursively, and errors are reported without rolling back a committed change. The live app uses the synchronous local-storage backend shared with the async adapter for shift writes; see [storage adapters](./assets/js/storage/README.md) for the persistence contract and remaining boundaries.

The store, JSON snapshot, and local-storage implementations are shared by ES module facades and classic scripts. The app uses a shift-only store with history disabled; workplaces, settings, and form state remain separate.

Settings loading and legacy normalization live in `assets/js/settings.js`. Settings changes are persisted before they replace in-memory values; failed writes restore the visible controls.

The app's `assets/js/app-data.js` repositories own settings and workplace snapshots. Writes finish before the repository publishes new values; workplace recovery protection and restore publication live in that boundary. The repositories currently wrap synchronous `localStorage` APIs.

Shift loading, migration backup, and recovery orchestration live in `assets/js/shift-loading.js`. `assets/js/shift-repository.js` owns the live shift snapshot, store creation, write protection, and persistence-before-publish transactions. It accepts a synchronous backend and an optional per-operation writer for coordinated multi-key changes. The app and loader share normalization and ID deduplication rules in `assets/js/shift-normalization.js`; Node tests exercise those same rules. Raw storage reads and backup writes preserve original bytes.

The `assets/js/shift-draft-repository.js` module owns draft storage and format validation. `assets/js/shift-draft-conversion.js` prepares legacy draft data for the current form without changing the saved draft; the app retains form serialization, restoration, and user-facing recovery messages.

Backup serialization, validation, and multi-key restore/rollback live in `assets/js/backup.js`. The UI retains file selection, restore confirmation, and status messages; the shared module preserves original unsafe shift bytes and unreadable workplace data, and only publishes a restore after storage succeeds.

The `assets/js/workplace-shift-linking.js` module coordinates the first-run shift backup and linked-shift write. It preserves the original raw shift bytes before asking the shift repository to publish the linked records.

The `assets/js/app-updates.js` module owns service-worker registration, update checks, update prompts, and reload guards. The app supplies its unsaved-shift state and confirmation dialog.

The `assets/js/app-navigation.js` module owns view rendering, browser history, and guarded shift-entry back navigation. The app supplies callbacks for view-specific UI behavior and form-level back decisions.

The `assets/js/shift-history.js` module owns pure shift filtering and sorting for the history list. The UI retains filter controls, validation messaging, and card rendering.

The `assets/js/shift-form-history.js` module manages shift-form undo and redo snapshots. The UI retains form capture and restoration, keyboard handling, and history messages; this history is separate from the shift store.

The `assets/js/dashboard-summary.js` module calculates dashboard totals and local week and month ranges. The live dashboard coordinator orchestrates those calculations; the UI retains formatting and rendering. Incomplete shifts remain excluded from summaries.

The `assets/js/shift-presentation.js` module provides shared report-status, worked-period, and overnight-display helpers for the UI and CSV export.

The `assets/js/shift-validation.js` module identifies missing fields and validates partial and complete shifts. The UI supplies workplace and guided-entry context and retains form-specific report validation and error display.

The `assets/js/shift-report-serialization.js` module builds flexible report data from form values, preserves historical fields according to role capabilities, and applies shared report coverage rules. The UI retains report controls and numeric input validation.

The `assets/js/shift-report-steps.js` module selects report-dialog questions based on role capabilities and report availability. The UI retains prompts, navigation, and draft restoration.

The `assets/js/shift-role-template.js` module selects role-template defaults for empty shift fields. The UI retains form updates, worked-period handling, and feedback.

The `assets/js/shift-worked-periods.js` module resolves form values and builds worked-period suggestions while retaining legacy meal-period fallbacks. The UI retains input rows and rendering.

The `assets/js/shift-guided-position.js` module resolves the current guided question and restores saved positions as visible questions change. The UI retains navigation and rendering.

The `assets/js/shift-record.js` module assembles shift records from form values and supplied workplace context, preserving legacy fields and report compatibility values. The UI retains form reading and validation.

The `assets/js/shift-csv.js` module builds CSV content and filenames, reusing shared presentation helpers and the workplace lookup supplied by the UI. The UI retains the download and status message.

The shared `shiftReducer` handles `addShift`, `replaceShift`, `deleteShift`, and whole-list `replaceShifts` actions against a `shifts` array using the current numeric IDs and date format. The live shift repository stages these actions for saves, deletes, backup restore, bulk deletion, and workplace linking, persisting each proposed list before publishing it. Restore and linking keep their existing multi-key backup and rollback safeguards. The shared domain runs as a classic script as well as through ES module exports, preserving direct-file use. Replacement requires complete records, and deletion is permanent, matching current app behavior. It checks identity and date shape but does not normalize or validate shift contents; callers must use existing validation before dispatching.

`createShiftStore(initialState, options)` from `assets/js/shift-store.js` snapshots the initial state and checks that every shift has a unique numeric ID and a date in the expected format before returning a store. It rejects incompatible data without writing, normalizing, or migrating it. It does not replace the live app's load, recovery, or migration logic.

For a single-key, atomic storage write, `await store.dispatchPersisted(action, next => adapter.write(key, next.shifts))` persists the proposed snapshot before publishing it. A failed write rejects without changing state, history, or notifying listeners; undo and redo follow the same rule. No-ops do not write. The action must contain only losslessly JSON-representable values. While a write is pending, other dispatches are rejected rather than queued. This does not resolve cross-tab conflicts or ambiguous failures from adapters that can commit and then reject. The live UI uses synchronous staged transactions and is not yet wired to an async adapter.

For synchronous persistence, `store.stage(action)` returns a transaction with a frozen `nextState`, or `null` for a no-op. The caller must write that snapshot, then call `commit()`; if the write fails, call `abort()` instead. A staged transaction locks dispatch until it is committed or aborted, and closing it twice throws. Staging does not itself write data or guarantee atomicity across multiple keys.

The store accepts only losslessly JSON-representable values. Browser tests cover loaded and normalized shifts, including legacy migration and incomplete reports. If loaded data cannot be represented, the app keeps it viewable outside the store and disables shift saving; a confirmed compatible restore or deletion creates a store only after persistence succeeds.

If saved shifts contain negative zero or a number too large to represent, including values produced during normalization, the app leaves the original saved bytes untouched and disables shift saving and automatic conversion or workplace linking. JSON backup export includes the original shift data in this case; backups containing these values cannot be restored until corrected. Restoring a compatible backup re-enables shift saving.

If saved workplaces cannot be read, workplace changes are disabled to protect the original data. Backups still include shifts but omit the unreadable workplaces, with a warning. A confirmed restore containing compatible workplaces first preserves the original bytes under `shift-ledger-workplaces-v1-recovery` and re-enables workplace changes only after both workplace and shift writes succeed. If the original cannot be preserved, the restore is not attempted. Workplace changes are also blocked if a failed restore cannot roll back workplaces; reload or restore a compatible backup to resolve the mismatch.

## Data and privacy

Shift data and preferences are saved in this browser's `localStorage`; they are not uploaded to a server. Stored and imported shifts are validated the same way. If saved data can't be read, the app keeps a copy under `shift-ledger-shifts-v1-recovery` and shows a notice instead of silently overwriting it. Clearing browser storage or switching browsers/devices can remove or make the data unavailable, so download a JSON backup before clearing data or moving devices. browser storage or switching browsers/devices can remove or make the data unavailable, so download a JSON backup before clearing data or moving devices.

If saving or deleting a shift fails, the existing saved list and totals remain unchanged. An unsaved shift stays in review so you can retry after resolving the storage problem; new-shift drafts are saved separately when browser storage allows it.

CSV exports include all saved shifts. Flexible reports for both single and double shifts are included as JSON in the "Flexible reports (JSON)" column; existing top-level amount and missing-report columns remain available as compatibility mirrors for older consumers. For new and edited shifts, the `reports` array is authoritative: an empty array means no report, and a report containing zeroes means a report was entered. Top-level amounts, availability flags, and the legacy `mealPeriod` designation are kept consistent for compatibility; `workedPeriods` is the authoritative list of labels and is independent of report labels and count. During editing, fields hidden by a role's current capabilities keep any historical amount or explicit report flag instead of overwriting it; new unavailable fields remain absent. Older drafts are converted when resumed, and undo/redo snapshots preserve report and period rows. Imported report arrays (including multiple reports and non-whole coverage) stay intact when edited; malformed arrays that cannot be represented safely are blocked rather than silently collapsed. Keep exported files somewhere private because they can contain work and earnings information.

## Project layout

```text
.
├── index.html
├── manifest.webmanifest
├── ROADMAP.md
├── REFACTOR_PLAN.md
├── V1_IMPLEMENTATION_PLAN.md
├── sw.js
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── icons/
│   │   ├── icon.svg
│   │   ├── icon-192.png
│   │   └── icon-512.png
│   └── js/
│       ├── script.js                        (main app UI coordinator)
│       ├── app-*.js                         (PWA, updates, navigation)
│       ├── shift-*.js                       (extracted shift logic)
│       ├── shift-report-*.js                (report and validation)
│       ├── shift-guided-position.js         (guided entry position tracking)
│       ├── shift-worked-periods.js          (worked period suggestions)
│       ├── store*.js, shift-store.js        (data store)
│       ├── shift-repository.js              (shift persistence)
│       ├── shift-draft-*.js                 (form draft storage)
│       ├── workplaces.js, settings.js       (settings persistence)
│       ├── backup.js                        (backup/restore)
│       ├── storage/
│       │   ├── adapter.js
│       │   ├── local-storage-adapter.js
│       │   └── local-storage-core.js
│       └── json-*.js                        (data format helpers)
├── tests/
│   ├── index.html                           (browser test runner)
│   ├── run-tests.js                         (browser test loader)
│   ├── app-harness.js                       (browser test helpers)
│   ├── assert.js                            (custom test framework)
│   ├── *.test.js                            (browser workflow tests)
│   └── *.node.test.js                       (Node.js headless tests)
└── README.md
```
