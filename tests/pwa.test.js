import { describe, expect, test } from "./assert.js";
import { withApp } from "./app-harness.js";

describe("PWA updates", () => {
    test("precaches the standalone store and all its module dependencies on install", () => withApp(async (harness) => {
        await harness.win.navigator.serviceWorker.ready;
        const cache = await caches.open(`shift-ledger-shell-${harness.win.SHIFT_LEDGER_VERSION}`);
        const modules = [
            "../assets/js/actions.js",
            "../assets/js/app-data.js",
            "../assets/js/backup.js",
            "../assets/js/dashboard-summary.js",
            "../assets/js/app-updates.js",
            "../assets/js/app-navigation.js",
            "../assets/js/json-data.js",
            "../assets/js/json-data-core.js",
            "../assets/js/shift-domain.js",
            "../assets/js/shift-validation.js",
            "../assets/js/shift-csv.js",
            "../assets/js/shift-history.js",
            "../assets/js/shift-form-history.js",
            "../assets/js/settings.js",
            "../assets/js/shift-loading.js",
            "../assets/js/shift-draft-repository.js",
            "../assets/js/shift-draft-conversion.js",
            "../assets/js/shift-entry-coordinator.js",
            "../assets/js/shift-guided-position.js",
            "../assets/js/shift-normalization.js",
            "../assets/js/shift-record.js",
            "../assets/js/shift-report-serialization.js",
            "../assets/js/shift-report-steps.js",
            "../assets/js/shift-role-template.js",
            "../assets/js/shift-presentation.js",
            "../assets/js/shift-repository.js",
            "../assets/js/workplace-shift-linking.js",
            "../assets/js/shift-reducer.js",
            "../assets/js/shift-store.js",
            "../assets/js/script.js",
            "../assets/js/store.js",
            "../assets/js/store-core.js",
            "../assets/js/storage/adapter.js",
            "../assets/js/storage/local-storage-core.js",
            "../assets/js/storage/local-storage-adapter.js",
        ];
        for (const module of modules) {
            const response = await cache.match(new URL(module, import.meta.url));
            expect(response?.ok).toBe(true);
        }
    }));

    test("offers a manual reload when a new app worker takes control", () => withApp((harness) => {
        expect("serviceWorker" in harness.win.navigator).toBe(true);

        const serviceWorker = harness.win.navigator.serviceWorker;
        const controllerChange = () => serviceWorker.dispatchEvent(
            new harness.win.Event("controllerchange"),
        );
        controllerChange();
        controllerChange();

        const dialog = harness.element("#app-update-dialog");
        expect(dialog.open).toBe(true);
        expect(harness.element("#app-update-title").textContent).toBe("Update ready");

        const foodSales = harness.element("#shift-food-sales");
        foodSales.value = "25";
        harness.fire(foodSales, "input");
        harness.win.confirm = () => false;
        harness.element("#reload-app").click();
        expect(foodSales.value).toBe("25");
        expect(dialog.open).toBe(true);

        harness.element("#dismiss-app-update").click();
        expect(dialog.open).toBe(false);
    }));

    test("explains manual update checks when no app worker is registered", () => withApp(async (harness) => {
        // The real registration can finish at any time on localhost.
        harness.win.eval("appUpdates.setRegistration(null)");
        harness.element("#check-for-updates").click();
        await Promise.resolve();
        expect(harness.element("#update-check-status").textContent).toContain("only available");
    }));

    test("restores saved shifts when a fresh app instance loads", () => withApp(async (harness) => {
        harness.saveShift({ foodSales: 125 });

        const refreshedFrame = harness.doc.createElement("iframe");
        refreshedFrame.title = "Fresh Shift Ledger app test";
        const loaded = new Promise((resolve, reject) => {
            const timeout = harness.win.setTimeout(
                () => reject(new Error("The fresh app instance did not load.")),
                10000,
            );
            refreshedFrame.addEventListener("load", () => {
                harness.win.clearTimeout(timeout);
                resolve();
            }, { once: true });
        });
        refreshedFrame.src = new URL("../index.html", import.meta.url).href;
        harness.doc.body.appendChild(refreshedFrame);

        try {
            await loaded;
            expect(refreshedFrame.contentDocument.querySelector("#summary-total-shifts").textContent).toBe("1");
            expect(refreshedFrame.contentDocument.querySelector("#summary-total-sales").textContent).toBe("$125.00");
        } finally {
            refreshedFrame.remove();
        }
    }));

    test("warns before leaving a shift form with unsaved changes", () => withApp((harness) => {
        const foodSales = harness.element("#shift-food-sales");
        foodSales.value = "25";
        harness.fire(foodSales, "input");

        const event = new harness.win.Event("beforeunload", { cancelable: true });
        harness.win.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
    }));
});
