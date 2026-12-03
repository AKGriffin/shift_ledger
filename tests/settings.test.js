import { describe, expect, test } from "./assert.js";
import {
    contrastRatio, makeShift, PRE_FLEXIBLE_REPORTS_STORAGE_KEY, PRE_WORKPLACES_STORAGE_KEY,
    RECOVERY_STORAGE_KEY, SETTINGS_STORAGE_KEY, SHIFT_STORAGE_KEY, WORKPLACES_STORAGE_KEY, withApp,
} from "./app-harness.js";

const styleOptions = [
    "minimalist",
    "material",
    "neo-brutalist",
    "cyberpunk",
    "glassmorphism",
    "skeuomorphic",
    "high-contrast",
];

describe("Settings page", () => {
    test("publishes settings only after successful storage writes and restores controls on failure", () => withApp({
        expectConsoleErrors: true,
    }, (app) => {
        app.openView("settings");
        const storage = app.win.Storage.prototype;
        const original = storage.setItem;
        const before = app.win.eval("state.settings");
        let fail = true;
        let observed;
        storage.setItem = function (key, value) {
            if (key === SETTINGS_STORAGE_KEY) {
                observed = app.win.eval("state.settings");
                if (fail) throw new Error("Storage unavailable");
            }
            return original.call(this, key, value);
        };
        try {
            app.change("#setting-style", "material");
            expect(observed).toBe(before);
            expect(app.win.eval("state.settings")).toBe(before);
            expect(app.element("#setting-style").value).toBe("minimalist");
            expect(app.doc.documentElement.dataset.style).toBe("minimalist");
            expect(app.element("#form-status").textContent).toContain("Unable to save");
            expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();

            const toggle = app.element('[data-dashboard-option="stat"][data-dashboard-key="tips"]');
            toggle.checked = false;
            app.fire(toggle, "change");
            expect(observed).toBe(before);
            expect(app.win.eval("state.settings")).toBe(before);
            expect(toggle.checked).toBe(true);
            expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();

            fail = false;
            app.change("#setting-style", "material");
            expect(observed).toBe(before);
            expect(app.win.eval("state.settings.visualStyle")).toBe("material");
            expect(app.savedSettings().visualStyle).toBe("material");
            const afterStyle = app.win.eval("state.settings");
            toggle.checked = false;
            app.fire(toggle, "change");
            expect(observed).toBe(afterStyle);
            expect(observed.dashboard.stats.tips).toBe(true);
            expect(app.win.eval("state.settings.dashboard.stats.tips")).toBe(false);
            expect(app.savedSettings().dashboard.stats.tips).toBe(false);
        } finally {
            storage.setItem = original;
        }
    }));

    test("shows the appearance, formats, dashboard, work setup, data, and updates cards", () => withApp(({ element, elements, openView }) => {
        openView("settings");

        expect(elements(".settings-card")).toHaveLength(6);
        expect(element("#app-updates-title").textContent).toBe("App updates");
        expect(element("#appearance-title").textContent).toBe("Appearance");
        expect(element("#formats-title").textContent).toBe("Formats & display");
        expect(element("#work-setup-title").textContent).toBe("Workplaces & roles");
        expect(element("#dashboard-settings-title").textContent).toBe("Dashboard");
        expect(element("#export-csv").textContent).toBe("Download CSV");
        expect(element("#add-workplace")).toBeDefined();
    }));

    test("shows the current app version in update settings", () => withApp(({ element, openView, win }) => {
        openView("settings");

        expect(element("#current-app-version").textContent).toBe(win.SHIFT_LEDGER_VERSION);
    }));

    test("makes inputs distinct from their cards in both minimalist themes", () => withApp(({
        element,
        openView,
        style,
        doc,
    }) => {
        openView("new-shift", { entryMode: null });
        const root = doc.documentElement;
        const input = element("#shift-date");
        const fieldset = element("#shift-date-card");

        root.dataset.style = "minimalist";
        root.dataset.theme = "light";
        expect(style(input).backgroundColor).not.toBe(style(fieldset).backgroundColor);

        root.dataset.theme = "dark";
        expect(style(input).backgroundColor).not.toBe(style(fieldset).backgroundColor);
    }));

    test("labels every setting and links it to a hint", () => withApp(({ doc, elements, openView }) => {
        openView("settings");

        const selects = elements("#settings .settings-grid select");
        expect(selects).toHaveLength(5);
        selects.forEach((select) => {
            const hint = doc.getElementById(select.getAttribute("aria-describedby"));
            expect(hint.textContent.trim().length).toBeGreaterThan(0);
            expect(doc.querySelector(`label[for="${select.id}"]`).textContent.trim().length).toBeGreaterThan(0);
        });
    }));
});

describe("CSV export", () => {
    test("escapes spreadsheet formulas and quotes in exported notes", () => withApp({
        shifts: [makeShift({ notes: ['=SUM(1,2)', 'A "quote"'] })],
    }, async ({ element, win, openView }) => {
        let blob;
        const create = win.URL.createObjectURL;
        const click = win.HTMLAnchorElement.prototype.click;
        win.URL.createObjectURL = (value) => { blob = value; return "blob:test"; };
        win.HTMLAnchorElement.prototype.click = () => {};
        try {
            openView("settings");
            element("#export-csv").click();
            expect(await blob.text()).toContain(`"'=SUM(1,2) | A ""quote"""`);
        } finally {
            win.URL.createObjectURL = create;
            win.HTMLAnchorElement.prototype.click = click;
        }
    }));

    test("exports single flexible reports as JSON while retaining legacy amount columns", () => withApp({
        shifts: [makeShift({ foodSales: 125, reports: [
            { id: "generic-1", label: "Dinner", coverage: "whole", strictWhole: true, foodSales: 125 },
        ] })],
    }, async ({ element, win, openView }) => {
        let blob;
        const create = win.URL.createObjectURL;
        const click = win.HTMLAnchorElement.prototype.click;
        win.URL.createObjectURL = (value) => { blob = value; return "blob:test"; };
        win.HTMLAnchorElement.prototype.click = () => {};
        try {
            openView("settings");
            element("#export-csv").click();
            const [header, row] = (await blob.text()).split("\r\n").map((line) => (
                [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1].replace(/""/g, '"'))
            ));
            expect(row[header.indexOf("Food sales")]).toBe("125");
            expect(row[header.indexOf("Dinner Food Sales")]).toBe("125");
            const reports = JSON.parse(row[header.indexOf("Flexible reports (JSON)")]);
            expect(reports[0].coverage).toBe("whole");
            expect(reports[0].foodSales).toBe(125);
        } finally {
            win.URL.createObjectURL = create;
            win.HTMLAnchorElement.prototype.click = click;
        }
    }));

    test("keeps migrated report details in their columns and flexible JSON", () => withApp({
        shifts: [makeShift({ mealPeriod: "Double", reports: {
            lunch: { foodSales: 100 },
            dinner: { foodSales: 200 },
            whole: { foodSales: 900 },
        } })],
    }, async ({ element, win, openView }) => {
        let blob;
        const create = win.URL.createObjectURL;
        const click = win.HTMLAnchorElement.prototype.click;
        win.URL.createObjectURL = (value) => { blob = value; return "blob:test"; };
        win.HTMLAnchorElement.prototype.click = () => {};
        try {
            openView("settings");
            element("#export-csv").click();
            const [header, row] = (await blob.text()).split("\r\n").map((line) => (
                [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1].replace(/""/g, '"'))
            ));
            expect(row[header.indexOf("Lunch Food Sales")]).toBe("100");
            expect(row[header.indexOf("Dinner Food Sales")]).toBe("200");
            expect(row[header.indexOf("Whole Food Sales")]).toBe("900");
            expect(JSON.parse(row[header.indexOf("Flexible reports (JSON)")])[2].coverage).toBe("reference");
        } finally {
            win.URL.createObjectURL = create;
            win.HTMLAnchorElement.prototype.click = click;
        }
    }));

    test("uses the exported date range and includes a single job when applicable", () => withApp({
        shifts: [
            makeShift({ date: "2026-10-22", job: "Server" }),
            makeShift({ date: "2026-10-20", job: "Server" }),
        ],
    }, ({ element, win, openView }) => {
        const anchorPrototype = win.HTMLAnchorElement.prototype;
        const originalClick = anchorPrototype.click;
        let filename;
        anchorPrototype.click = function captureDownload() {
            filename = this.download;
        };

        try {
            openView("settings");
            element("#export-csv").click();
        } finally {
            anchorPrototype.click = originalClick;
        }

        expect(filename).toBe("shift-ledger-shifts-2026-10-20-to-2026-10-22-server.csv");
    }));

    test("omits a job name for mixed-job exports and uses one date when appropriate", () => withApp({
        shifts: [
            makeShift({ date: "2026-10-21", job: "Server" }),
            makeShift({ date: "2026-10-21", job: "Expo" }),
        ],
    }, ({ element, win, openView }) => {
        const anchorPrototype = win.HTMLAnchorElement.prototype;
        const originalClick = anchorPrototype.click;
        let filename;
        anchorPrototype.click = function captureDownload() {
            filename = this.download;
        };

        try {
            openView("settings");
            element("#export-csv").click();
        } finally {
            anchorPrototype.click = originalClick;
        }

        expect(filename).toBe("shift-ledger-shifts-2026-10-21.csv");
    }));
});

describe("Dashboard customization", () => {
    test("saves section and stat choices from Settings and applies them across dashboard views", () => withApp({
        shifts: [makeShift({ foodSales: 125, ccTips: 24 })],
    }, ({ element, elements, openView, fire, savedSettings }) => {
        openView("settings");
        const recentToggle = element('.dashboard-settings-card [data-dashboard-option="section"][data-dashboard-key="recent"]');
        recentToggle.checked = false;
        fire(recentToggle, "change");
        const tipsToggle = element('.dashboard-settings-card [data-dashboard-option="stat"][data-dashboard-key="tips"]');
        tipsToggle.checked = false;
        fire(tipsToggle, "change");

        expect(savedSettings().dashboard.sections.recent).toBe(false);
        expect(savedSettings().dashboard.stats.tips).toBe(false);
        expect(element('#dashboard [data-dashboard-section="recent"]').hidden).toBe(true);
        expect(element("#summary-total-tips").closest(".stat-card").hidden).toBe(true);
        expect(elements(".period-metric")).toHaveLength(6);
        expect(elements(".recent-metric")).toHaveLength(1);
        expect(element('#dashboard-customize-dialog [data-dashboard-option="section"][data-dashboard-key="recent"]').checked).toBe(false);
        expect(element('#dashboard-customize-dialog [data-dashboard-option="stat"][data-dashboard-key="tips"]').checked).toBe(false);
    }));

    test("opens dashboard options and hides empty stat sections when all stats are disabled", () => withApp(({ element, fire, openView }) => {
        element("#open-dashboard-customize").click();
        expect(element("#dashboard-customize-dialog").open).toBe(true);
        const statToggle = element('#dashboard-customize-dialog [data-dashboard-option="stat"][data-dashboard-key="shifts"]');
        statToggle.checked = false;
        fire(statToggle, "change");
        for (const key of ["hours", "sales", "tips"]) {
            const toggle = element(`#dashboard-customize-dialog [data-dashboard-option="stat"][data-dashboard-key="${key}"]`);
            toggle.checked = false;
            fire(toggle, "change");
        }

        expect(element('#dashboard [data-dashboard-section="totals"]').hidden).toBe(true);
        expect(element('#dashboard [data-dashboard-section="periods"]').hidden).toBe(true);
        element("#done-dashboard-customize").click();
        openView("settings");
        expect(element('.dashboard-settings-card [data-dashboard-option="stat"][data-dashboard-key="shifts"]').checked).toBe(false);
    }));
});

describe("Visual styles", () => {
    test("offers every style", () => withApp(({ element }) => {
        expect([...element("#setting-style").options].map((option) => option.value)).toEqual(styleOptions);
    }));

    test("applies and saves the Material light theme", () => withApp(({ doc, element, openView, change, style, rootStyleValue, savedSettings }) => {
        openView("settings");
        change("#setting-mode", "light");
        change("#setting-style", "material");

        expect(doc.documentElement.dataset.style).toBe("material");
        expect(doc.documentElement.dataset.theme).toBe("light");
        expect(rootStyleValue("--bg")).toBe("#e9e2d6");
        expect(style(element(".panel")).borderRadius).toBe("5px");
        expect(doc.querySelector('meta[name="theme-color"]').content).toBe("#6750a4");
        expect(savedSettings().visualStyle).toBe("material");
    }));

    test("applies and saves the Material dark theme", () => withApp(({ doc, openView, change, rootStyleValue, savedSettings }) => {
        openView("settings");
        change("#setting-style", "material");
        change("#setting-mode", "dark");

        expect(doc.documentElement.dataset.theme).toBe("dark");
        expect(rootStyleValue("--bg")).toBe("#171923");
        expect(doc.querySelector('meta[name="theme-color"]').content).toBe("#d0bcff");
        expect(savedSettings().colorMode).toBe("dark");
    }));

    test("keeps style and color mode independent", () => withApp(({ doc, element, openView, change, style, rootStyleValue }) => {
        openView("settings");
        change("#setting-style", "neo-brutalist");
        change("#setting-mode", "dark");

        expect(rootStyleValue("--bg")).toBe("#171717");
        expect(style(element(".panel")).borderRadius).toBe("4px");

        change("#setting-mode", "light");

        expect(rootStyleValue("--bg")).toBe("#fff4c2");
        expect(doc.querySelector('meta[name="theme-color"]').content).toBe("#efbd26");

        change("#setting-style", "minimalist");
        change("#setting-mode", "dark");

        expect(rootStyleValue("--bg")).toBe("#202124");
    }));

    test("defines colors for every style in light and dark modes", () => withApp(({ doc, openView, change, style, rootStyleValue }) => {
        openView("settings");

        for (const visualStyle of styleOptions) {
            change("#setting-style", visualStyle);
            for (const mode of ["light", "dark"]) {
                change("#setting-mode", mode);

                expect(doc.documentElement.dataset.style).toBe(visualStyle);
                expect(doc.documentElement.dataset.theme).toBe(mode);
                expect(style(doc.documentElement).colorScheme).toBe(mode);
                expect(rootStyleValue("--bg")).toBeTruthy();
                expect(doc.querySelector('meta[name="theme-color"]').content).toBeTruthy();
            }
        }
    }));

    test("keeps high-contrast text and buttons at AAA contrast", () => withApp(({ openView, change, rootStyleValue }) => {
        openView("settings");
        change("#setting-style", "high-contrast");

        for (const mode of ["light", "dark"]) {
            change("#setting-mode", mode);

            expect(contrastRatio(rootStyleValue("--text"), rootStyleValue("--bg"))).toBeGreaterThanOrEqual(7);
            expect(contrastRatio(rootStyleValue("--button-text"), rootStyleValue("--primary"))).toBeGreaterThanOrEqual(7);
        }

        change("#setting-mode", "dark");

        expect(rootStyleValue("--bg")).toBe("#000000");
        expect(rootStyleValue("--text")).toBe("#ffffff");
    }));

    test("follows the system when color mode is set to system", () => withApp(({ doc, openView, change, savedSettings }) => {
        openView("settings");
        change("#setting-mode", "dark");
        change("#setting-mode", "system");

        expect(doc.documentElement.hasAttribute("data-theme")).toBe(false);
        expect(savedSettings().colorMode).toBe("system");
    }));
});

describe("Currency", () => {
    test("changes how amounts are displayed and saves the choice", () => withApp({
        shifts: [makeShift({ foodSales: 325.5 })],
    }, ({ element, openView, change, savedSettings }) => {
        openView("settings");
        change("#setting-currency", "GBP");

        expect(element("#summary-total-sales").textContent).toBe("£325.50");
        expect(savedSettings().currency).toBe("GBP");
    }));
});

describe("Data reliability", () => {
    test("a previous confirmation close does not cancel the next confirmation", () => withApp(async (app) => {
        const dialog = app.element("#confirm-dialog");
        const firstClose = new Promise((resolve) => {
            dialog.addEventListener("close", resolve, { once: true });
        });
        const first = app.win.showConfirmDialog("First", "First confirmation");
        app.element("#confirm-ok").click();
        expect(await first).toBe(true);

        const second = app.win.showConfirmDialog("Second", "Second confirmation");
        await firstClose;
        expect(dialog.open).toBe(true);
        expect(app.element("#confirm-title").textContent).toBe("Second");

        dialog.close();
        expect(await second).toBe(false);
    }));

    test("does not apply one approval to overlapping confirmations", () => withApp(async (app) => {
        const first = app.win.showConfirmDialog("First", "Approve only the first action");
        const second = app.win.showConfirmDialog("Second", "Approve the second action");
        expect(await second).toBe(false);
        expect(app.element("#confirm-title").textContent).toBe("First");
        expect(app.element("#form-status").textContent).toContain("Another confirmation is open");
        app.element("#confirm-ok").click();
        expect(await first).toBe(true);
    }));

    const restore = async ({ doc, win, element, fire, respondToConfirmDialog }, payload, confirm = true, expectedMessage = "") => {
        const input = element("#backup-file");
        const transfer = new win.DataTransfer();
        transfer.items.add(new win.File([payload], "backup.json", { type: "application/json" }));
        input.files = transfer.files;
        fire(input, "change");
        if (confirm) {
            if (expectedMessage) {
                for (let attempt = 0; attempt < 100 && !element("#confirm-dialog").open; attempt += 1) {
                    await new Promise((resolve) => win.setTimeout(resolve, 10));
                }
                expect(element("#confirm-message").textContent).toContain(expectedMessage);
            }
            await respondToConfirmDialog(true);
            // Wait for the restore to complete by checking if the status becomes non-empty,
            // then wait for it to stabilize (either clear or stay). This avoids a race condition
            // where the status updates then auto-clears before the test checks it.
            let statusChanged = false;
            for (let attempt = 0; attempt < 100; attempt += 1) {
                const currentStatus = element("#form-status").textContent;
                if (currentStatus !== "" && currentStatus !== "Restoring your backup…") {
                    statusChanged = true;
                    break;
                }
                await new Promise((resolve) => win.setTimeout(resolve, 10));
            }
            if (!statusChanged) throw new Error("Backup restore did not finish.");
        } else {
            await new Promise((resolve) => win.setTimeout(resolve, 100));
        }
        return doc;
    };

    test("keeps a recovery copy and warns when stored data cannot be read", () => withApp({
        shifts: "{not json",
        expectConsoleErrors: true,
    }, ({ element }) => {
        expect(element("#form-status").hidden).toBe(false);
        expect(element("#form-status").textContent).toContain("could not be read");
        expect(localStorage.getItem(RECOVERY_STORAGE_KEY)).toBe("{not json");
    }));

    test("skips unreadable stored shifts, keeps valid ones and preserves the original", () => withApp({
        shifts: [makeShift({ job: "Expo" }), { id: 9, date: "bad" }],
        expectConsoleErrors: true,
    }, ({ element, savedShifts }) => {
        expect(element("#summary-total-shifts").textContent).toBe("1");
        expect(element("#form-status").textContent).toContain("1 saved shift was unreadable");
        expect(JSON.parse(localStorage.getItem(RECOVERY_STORAGE_KEY))).toHaveLength(2);
        expect(savedShifts()).toHaveLength(2);
    }));

    test("protects unreadable workplaces and excludes them from shift backups", () => withApp({
        workplaces: "{invalid workplaces",
        shifts: [makeShift({ reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        const raw = localStorage.getItem(WORKPLACES_STORAGE_KEY);
        expect(app.win.eval("workplaceRepository.writeBlocked")).toBe(true);
        expect(app.element("#form-status").textContent).toContain("Workplace changes are disabled");
        expect(localStorage.getItem(`${WORKPLACES_STORAGE_KEY}-recovery`)).toBe(raw);
        app.openView("settings");
        app.element("#open-workplace-setup").click();
        expect(app.element("#workplace-setup-dialog").open).toBe(false);
        expect(app.element("#form-status").textContent).toContain("disabled to protect");
        expect(localStorage.getItem(WORKPLACES_STORAGE_KEY)).toBe(raw);

        let blob;
        const create = app.win.URL.createObjectURL;
        const click = app.win.HTMLAnchorElement.prototype.click;
        app.win.URL.createObjectURL = (value) => { blob = value; return "blob:test"; };
        app.win.HTMLAnchorElement.prototype.click = () => {};
        try {
            app.element("#export-backup").click();
            const backup = JSON.parse(await blob.text());
            expect(backup.shifts).toHaveLength(1);
            expect(Object.hasOwn(backup, "workplaces")).toBe(false);
            expect(app.element("#form-status").textContent).toContain("workplaces are unavailable");
        } finally {
            app.win.URL.createObjectURL = create;
            app.win.HTMLAnchorElement.prototype.click = click;
        }
    }));

    test("does not restore unreadable workplaces if their recovery copy cannot be written", () => withApp({
        workplaces: "{invalid workplaces",
        shifts: [makeShift({ job: "Existing", reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const raw = localStorage.getItem(WORKPLACES_STORAGE_KEY);
        const originalShifts = localStorage.getItem(SHIFT_STORAGE_KEY);
        const payload = JSON.stringify({
            shifts: [makeShift({ job: "Restored", reports: [] })],
            workplaces: [{ id: "restored-workplace", name: "Restored", roles: [] }],
        });
        const storage = app.win.Storage.prototype;
        const original = storage.setItem;
        const recoveryKey = `${WORKPLACES_STORAGE_KEY}-recovery`;
        localStorage.removeItem(recoveryKey);
        storage.setItem = function failRecoveryWrite(key, value) {
            if (key === recoveryKey) throw new Error("Storage unavailable");
            return original.call(this, key, value);
        };
        try {
            await restore(app, payload, true, "Your protected saved workplaces will also be replaced.");
            expect(localStorage.getItem(WORKPLACES_STORAGE_KEY)).toBe(raw);
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(originalShifts);
            expect(app.win.eval("workplaceRepository.writeBlocked")).toBe(true);
            expect(app.element("#form-status").textContent).toContain("could not be preserved");
        } finally {
            storage.setItem = original;
        }
    }));

    test("rolls back a failed restore and allows retrying it", () => withApp({
        workplaces: "{invalid workplaces",
        shifts: [makeShift({ job: "Existing", reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const raw = localStorage.getItem(WORKPLACES_STORAGE_KEY);
        const originalShifts = localStorage.getItem(SHIFT_STORAGE_KEY);
        const recoveryKey = `${WORKPLACES_STORAGE_KEY}-recovery`;
        const payload = JSON.stringify({
            shifts: [makeShift({ job: "Restored", reports: [] })],
            workplaces: [{ id: "restored-workplace", name: "Restored", roles: [] }],
        });
        const storage = app.win.Storage.prototype;
        const original = storage.setItem;
        storage.setItem = function failShiftWrite(key, value) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key, value);
        };
        try {
            await restore(app, payload);
            expect(localStorage.getItem(WORKPLACES_STORAGE_KEY)).toBe(raw);
            expect(localStorage.getItem(recoveryKey)).toBe(raw);
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(originalShifts);
            expect(app.win.eval("workplaceRepository.writeBlocked")).toBe(true);
        } finally {
            storage.setItem = original;
        }
        expect(storage.setItem).toBe(original);
        await restore(app, payload);
        expect(app.win.eval("workplaceRepository.writeBlocked")).toBe(false);
        expect(app.savedWorkplaces().workplaces[0].name).toBe("Restored");
        expect(app.savedShifts()[0].job).toBe("Restored");
        app.element("#open-workplace-setup").click();
        app.element("#setup-workplace-name").value = "Bistro";
        app.fire(app.element("#workplace-setup-form"), "submit");
        expect(app.savedWorkplaces().workplaces).toHaveLength(2);
    }));

    test("restores successfully when retry starts before the previous dialog close event", () => withApp({
        shifts: [makeShift({ job: "Existing", reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const payload = JSON.stringify({ shifts: [makeShift({ job: "Restored", reports: [] })] });
        const input = app.element("#backup-file");
        const dialog = app.element("#confirm-dialog");
        const firstClose = new Promise((resolve) => {
            dialog.addEventListener("close", resolve, { once: true });
        });
        const storage = app.win.Storage.prototype;
        const originalSetItem = storage.setItem;
        const originalText = app.win.File.prototype.text;
        app.win.File.prototype.text = () => app.win.Promise.resolve(payload);
        const selectBackup = () => {
            const transfer = new app.win.DataTransfer();
            transfer.items.add(new app.win.File([payload], "backup.json", { type: "application/json" }));
            input.files = transfer.files;
            app.fire(input, "change");
        };
        try {
            storage.setItem = function failShiftWrite(key, value) {
                if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
                return originalSetItem.call(this, key, value);
            };
            selectBackup();
            await Promise.resolve();
            expect(dialog.open).toBe(true);
            app.element("#confirm-ok").click();
            await Promise.resolve();
            expect(app.element("#form-status").textContent).toContain("Unable to restore");
            expect(app.savedShifts()[0].job).toBe("Existing");

            storage.setItem = originalSetItem;
            selectBackup();
            await Promise.resolve();
            expect(dialog.open).toBe(true);
            await firstClose;
            expect(dialog.open).toBe(true);
            app.element("#confirm-ok").click();
            await Promise.resolve();
            expect(app.savedShifts()[0].job).toBe("Restored");
        } finally {
            storage.setItem = originalSetItem;
            app.win.File.prototype.text = originalText;
        }
    }));

    test("keeps workplaces protected after restoring a shifts-only backup", () => withApp({
        workplaces: "{invalid workplaces",
        shifts: [makeShift({ reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const raw = localStorage.getItem(WORKPLACES_STORAGE_KEY);
        await restore(app, JSON.stringify({ shifts: [makeShift({ job: "Restored", reports: [] })] }));
        expect(app.savedShifts()[0].job).toBe("Restored");
        expect(localStorage.getItem(WORKPLACES_STORAGE_KEY)).toBe(raw);
        expect(app.win.eval("workplaceRepository.writeBlocked")).toBe(true);
        expect(app.element("#form-status").textContent).toContain("remain unavailable and protected");
    }));

    test("omits unreadable workplaces when exporting original unsafe shift bytes", () => withApp({
        workplaces: "{invalid workplaces",
        shifts: '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[]}]',
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        let blob;
        const create = app.win.URL.createObjectURL;
        const click = app.win.HTMLAnchorElement.prototype.click;
        app.win.URL.createObjectURL = (value) => { blob = value; return "blob:test"; };
        app.win.HTMLAnchorElement.prototype.click = () => {};
        try {
            app.element("#export-backup").click();
            const text = await blob.text();
            expect(text).toContain('"id":-0');
            expect(Object.hasOwn(JSON.parse(text), "workplaces")).toBe(false);
            expect(app.element("#form-status").textContent).toContain("workplaces are unavailable");
        } finally {
            app.win.URL.createObjectURL = create;
            app.win.HTMLAnchorElement.prototype.click = click;
        }
    }));

    test("blocks workplace edits if restoring the previous workplaces fails", () => withApp({
        shifts: [makeShift({ job: "Existing", reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const originalShifts = localStorage.getItem(SHIFT_STORAGE_KEY);
        const storage = app.win.Storage.prototype;
        const original = storage.setItem;
        let workplaceWrites = 0;
        storage.setItem = function failRollback(key, value) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Shift write failed");
            if (key === WORKPLACES_STORAGE_KEY && ++workplaceWrites === 2) throw new Error("Rollback failed");
            return original.call(this, key, value);
        };
        try {
            await restore(app, JSON.stringify({
                shifts: [makeShift({ job: "Restored", reports: [] })],
                workplaces: [{ id: "restored-workplace", name: "Restored", roles: [] }],
            }));
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(originalShifts);
            expect(app.win.eval("workplaceRepository.writeBlocked")).toBe(true);
            expect(app.element("#form-status").textContent).toContain("rollback failed");
            const changedWorkplaces = localStorage.getItem(WORKPLACES_STORAGE_KEY);
            app.element("#open-workplace-setup").click();
            expect(app.element("#workplace-setup-dialog").open).toBe(false);
            expect(localStorage.getItem(WORKPLACES_STORAGE_KEY)).toBe(changedWorkplaces);
        } finally {
            storage.setItem = original;
        }
    }));

    test("protects and exports original legacy data with unsafe numeric values", () => {
        const raw = '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"job":"Server","extra":{"value":1e400}}]';
        return withApp({ shifts: raw }, async (app) => {
            expect(app.element("#form-status").textContent).toContain("cannot be safely preserved");
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
            expect(localStorage.getItem(PRE_FLEXIBLE_REPORTS_STORAGE_KEY)).toBeNull();
            let blob;
            const create = app.win.URL.createObjectURL;
            const click = app.win.HTMLAnchorElement.prototype.click;
            app.win.URL.createObjectURL = (value) => { blob = value; return "blob:test"; };
            app.win.HTMLAnchorElement.prototype.click = () => {};
            try {
                app.openView("settings");
                app.element("#export-backup").click();
                const text = await blob.text();
                expect(text).toContain(raw);
                const backup = JSON.parse(text);
                expect(Object.is(backup.shifts[0].id, -0)).toBe(true);
                expect(backup.shifts[0].extra.value).toBe(Infinity);
            } finally {
                app.win.URL.createObjectURL = create;
                app.win.HTMLAnchorElement.prototype.click = click;
            }
            app.saveShift();
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
        });
    });

    test("does not link first-run workplaces over protected shift data", () => {
        const raw = '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"job":"Server","reports":[]}]';
        return withApp({ shifts: raw, workplaces: null }, (app) => {
            app.element("#setup-workplace-name").value = "Bistro";
            app.element("#setup-roles .note-input").value = "Server";
            app.fire(app.element("#workplace-setup-form"), "submit");
            expect(app.savedWorkplaces().workplaces[0].name).toBe("Bistro");
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
            expect(localStorage.getItem(PRE_WORKPLACES_STORAGE_KEY)).toBeNull();
            expect(app.element("#form-status").textContent).toContain("left unchanged");
        });
    });

    test("protects legacy numeric strings that normalize to negative zero", () => {
        const raw = JSON.stringify([makeShift({ foodSales: "-0" })]);
        return withApp({ shifts: raw }, (app) => {
            expect(app.element("#form-status").textContent).toContain("cannot be safely preserved");
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
            expect(localStorage.getItem(PRE_FLEXIBLE_REPORTS_STORAGE_KEY)).toBeNull();
            expect(app.win.eval("shiftRepository.store")).toBeNull();
            app.saveShift();
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
        });
    });

    test("rejects unsafe backup numbers without replacing data and accepts a compatible restore", () => withApp({
        shifts: '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[]}]',
        expectConsoleErrors: true,
    }, async (app) => {
        const original = localStorage.getItem(SHIFT_STORAGE_KEY);
        expect(app.win.eval("shiftRepository.store")).toBeNull();
        app.openView("settings");
        for (const payload of [
            '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[]}]',
            '[{"id":1,"date":"2026-10-20","isIncomplete":true,"reports":[],"extra":1e400}]',
        ]) {
            await restore(app, payload, false);
            expect(app.element("#form-status").textContent).toContain("cannot be safely preserved");
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(original);
        }
        await restore(app, JSON.stringify([makeShift({ job: "Restored" })]));
        expect(app.savedShifts()[0].job).toBe("Restored");
        expect(app.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        app.saveShift();
        expect(app.savedShifts()).toHaveLength(2);
    }));

    test("allows saving again after the user confirms deletion of protected shifts", () => withApp({
        shifts: '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[]}]',
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const raw = localStorage.getItem(SHIFT_STORAGE_KEY);
        const storage = app.win.Storage.prototype;
        const original = storage.removeItem;
        storage.removeItem = function failShiftDelete(key) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key);
        };
        try {
            app.element("#clear-all-data").click();
            await app.respondToConfirmDialog(true);
            await Promise.resolve();
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
            expect(app.win.eval("shiftRepository.writeBlocked")).toBe(true);
            expect(app.element("#form-status").textContent).toContain("Unable to delete");
        } finally {
            storage.removeItem = original;
        }
        app.element("#clear-all-data").click();
        await app.respondToConfirmDialog(true);
        await Promise.resolve();
        expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBeNull();
        expect(app.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        app.saveShift();
        expect(app.savedShifts()).toHaveLength(1);
        expect(app.element("#form-status").textContent).toBe("Shift saved.");
    }));

    test("keeps the active store unchanged when bulk deletion fails, then allows retry", () => withApp({
        shifts: [makeShift({ reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const before = app.win.eval("shiftRepository.store.getState()");
        const raw = localStorage.getItem(SHIFT_STORAGE_KEY);
        const storage = app.win.Storage.prototype;
        const original = storage.removeItem;
        storage.removeItem = function failShiftDelete(key) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key);
        };
        try {
            app.element("#clear-all-data").click();
            await app.respondToConfirmDialog(true);
            await Promise.resolve();
            expect(app.win.eval("shiftRepository.store.getState()")).toBe(before);
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
        } finally {
            storage.removeItem = original;
        }
        app.element("#clear-all-data").click();
        await app.respondToConfirmDialog(true);
        await Promise.resolve();
        expect(app.win.eval("shiftRepository.store.getState().shifts.length")).toBe(0);
        expect(app.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBeNull();
    }));

    test("keeps protected data outside the store when a compatible restore fails", () => withApp({
        shifts: '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[]}]',
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        const raw = localStorage.getItem(SHIFT_STORAGE_KEY);
        const payload = JSON.stringify([makeShift({ job: "Restored", reports: [] })]);
        const storage = app.win.Storage.prototype;
        const original = storage.setItem;
        storage.setItem = function failShiftWrite(key, value) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key, value);
        };
        try {
            await restore(app, payload);
            expect(app.win.eval("shiftRepository.store")).toBeNull();
            expect(app.win.eval("shiftRepository.writeBlocked")).toBe(true);
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(raw);
        } finally {
            storage.setItem = original;
        }
        await restore(app, payload);
        expect(app.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        expect(app.savedShifts()[0].job).toBe("Restored");
    }));

    test("rolls back workplaces when a backup's shift write fails", () => withApp({
        shifts: [makeShift({ job: "Existing", reports: [] })],
        expectConsoleErrors: true,
    }, async (app) => {
        const shiftsBefore = localStorage.getItem(SHIFT_STORAGE_KEY);
        const storeBefore = app.win.eval("shiftRepository.store.getState()");
        const workplacesBefore = localStorage.getItem(WORKPLACES_STORAGE_KEY);
        const storage = app.win.Storage.prototype;
        const original = storage.setItem;
        app.openView("settings");
        storage.setItem = function failShiftWrite(key, value) {
            if (key === SHIFT_STORAGE_KEY) throw new Error("Storage unavailable");
            return original.call(this, key, value);
        };
        try {
            await restore(app, JSON.stringify({
                shifts: [makeShift({ job: "Restored", reports: [] })],
                workplaces: [],
            }));
            expect(app.element("#form-status").textContent).toContain("Unable to restore");
            expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(shiftsBefore);
            expect(localStorage.getItem(WORKPLACES_STORAGE_KEY)).toBe(workplacesBefore);
            expect(app.win.eval("state.shifts[0].job")).toBe("Existing");
            expect(app.win.eval("shiftRepository.store.getState()")).toBe(storeBefore);
        } finally {
            storage.setItem = original;
        }
        await restore(app, JSON.stringify({
            shifts: [makeShift({ job: "Restored", reports: [] })],
            workplaces: [],
        }));
        expect(app.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        expect(app.savedShifts()[0].job).toBe("Restored");
    }));

    test("restores a valid backup and rejects invalid times or meal periods", () => withApp({
        shifts: [makeShift()],
        expectConsoleErrors: true,
    }, async (app) => {
        const { element, savedShifts, openView } = app;
        openView("settings");

        await restore(app, JSON.stringify({ shifts: [makeShift({ job: "Bar" }), makeShift({ job: "Host" })] }));
        expect(savedShifts()).toHaveLength(2);
        expect(app.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        expect(element("#form-status").textContent).toContain("Restored 2 shifts");

        await restore(app, JSON.stringify([makeShift({ clockIn: "25:99" })]), false);
        expect(element("#form-status").textContent).toContain("missing valid required fields");
        expect(savedShifts()).toHaveLength(2);

        await restore(app, JSON.stringify([makeShift({ mealPeriod: "Brunch" })]), false);
        expect(element("#form-status").textContent).toContain("missing valid required fields");
        expect(savedShifts()).toHaveLength(2);
    }));

    test("rejects a backup with conflicting whole-shift reports without replacing saved shifts", () => withApp({
        shifts: [makeShift({ job: "Existing" })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        await restore(app, JSON.stringify({ shifts: [makeShift({
            mealPeriod: "Double",
            reports: [
                { id: "generic-1", label: "First", coverage: "whole" },
                { id: "generic-2", label: "Second", coverage: "whole" },
            ],
        })] }), false);
        expect(app.element("#form-status").textContent).toContain("multiple whole-shift reports");
        expect(app.savedShifts()).toHaveLength(1);
        expect(app.savedShifts()[0].job).toBe("Existing");
    }));

    test("rejects invalid worked periods without replacing saved shifts", () => withApp({
        shifts: [makeShift({ job: "Existing" })],
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        await restore(app, JSON.stringify({ shifts: [makeShift({ workedPeriods: ["Lunch", 42] })] }), false);
        expect(app.element("#form-status").textContent).toContain("invalid worked periods");
        expect(app.savedShifts()[0].job).toBe("Existing");
    }));

    test("restores empty capability fields and legacy-independent role settings", () => withApp({
        expectConsoleErrors: true,
    }, async (app) => {
        app.openView("settings");
        await restore(app, JSON.stringify({
            shifts: [makeShift({ foodSales: "", noSales: true })],
            workplaces: [{
                id: "backup-workplace",
                name: "Bistro",
                archived: false,
                roles: [{
                    id: "backup-role",
                    name: "Server",
                    tracksSales: false,
                    receivesTips: true,
                    tipsOut: false,
                    receivesTipOut: true,
                }],
            }],
        }));

        expect(app.savedShifts()[0].foodSales).toBe("");
        const restoredWorkplaces = JSON.parse(localStorage.getItem(WORKPLACES_STORAGE_KEY));
        expect(restoredWorkplaces.workplaces[0].roles[0].tracksSales).toBe(false);
        expect(restoredWorkplaces.workplaces[0].roles[0].receivesTips).toBeUndefined();
        expect(restoredWorkplaces.workplaces[0].roles[0].receivesTipOut).toBeUndefined();
    }));

    test("gives duplicate ids in a backup unique ids", () => withApp(async (app) => {
        app.openView("settings");
        await restore(app, JSON.stringify([makeShift({ id: 5 }), makeShift({ id: 5, job: "Bar" })]));
        const ids = app.savedShifts().map((shift) => shift.id);
        expect(new Set(ids).size).toBe(2);
    }));
});

describe("Saved settings", () => {
    test("migrates legacy settings that predate color modes", () => withApp({
        settings: { theme: "neo-brutalist", weekStartsOn: "sunday", currency: "CAD" },
    }, ({ doc, element }) => {
        expect(doc.documentElement.dataset.style).toBe("neo-brutalist");
        expect(doc.documentElement.dataset.theme).toBe("light");
        expect(element("#setting-week-start").value).toBe("sunday");
        expect(element("#setting-currency").value).toBe("CAD");
    }));
});
