import { describe, expect, test } from "./assert.js";
import { makeShift, PRE_FLEXIBLE_REPORTS_STORAGE_KEY, SHIFT_STORAGE_KEY, withApp } from "./app-harness.js";

async function loadFoundation(win) {
    const importFromApp = (path) => win.eval(`import(${JSON.stringify(new URL(path, import.meta.url).href)})`);
    const [store, actions] = await Promise.all([
        importFromApp("../assets/js/shift-store.js"),
        importFromApp("../assets/js/actions.js"),
    ]);
    return { ...store, ...actions };
}

describe("Store compatibility with loaded shifts", () => {
    test("persists live shifts through the synchronous storage backend", () => withApp((harness) => {
        const backend = harness.win.eval("shiftStorage");
        const originalWrite = backend.write;
        let writes = 0;
        backend.write = function (...args) {
            writes++;
            return originalWrite.apply(this, args);
        };
        try {
            harness.saveShift({ foodSales: 25 });
            expect(writes).toBe(1);
            expect(harness.savedShifts()[0].foodSales).toBe(25);
            expect(harness.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
        } finally {
            backend.write = originalWrite;
        }
    }));

    test("validates a proposed transition before calling persistence", () => withApp({
        shifts: [makeShift({ reports: [] })],
    }, (harness) => {
        const before = harness.win.eval("shiftRepository.store.getState()");
        const saved = localStorage.getItem(SHIFT_STORAGE_KEY);
        expect(() => harness.win.eval(`shiftRepository.persist(
            ShiftDomain.addShift({ id: 99, date: "2026-10-20", extra: undefined }),
            () => localStorage.setItem("shift-ledger-shifts-v1", "changed")
        )`)).toThrow(/JSON values/);
        expect(harness.win.eval("shiftRepository.store.getState()")).toBe(before);
        expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(saved);
        expect(harness.win.eval("state.shifts === shiftRepository.store.getState().shifts")).toBe(true);
    }));

    test("loads the store as classic scripts before the app", () => withApp((harness) => {
        const result = harness.win.eval(`(() => {
            const store = new ShiftStoreCore.AppStore({ shifts: [] }, ShiftDomain.shiftReducer);
            const transaction = store.stage(ShiftDomain.addShift({ id: 21.5, date: "2026-10-20", reports: [] }));
            const before = store.getState().shifts.length;
            transaction.commit();
            return [before, store.getState().shifts.length];
        })()`);
        expect(Array.from(result)).toEqual([0, 1]);
    }));

    test("preserves normalized reports, incomplete shifts, and unknown shift fields", () => withApp({
        shifts: [
            makeShift({
                id: 21.5, isIncomplete: true, workedPeriods: [],
                reports: [
                    { id: "generic-1", label: "Earlier", coverage: "reference", foodSales: 0 },
                    { id: "generic-2", label: "Total", coverage: "whole", strictWhole: true, ccTips: 25 },
                    { id: "generic-3", label: "Later", coverage: "part", afterWhole: true, cashTips: 8, noSales: true },
                ],
                extra: { historical: true },
            }),
            makeShift({ id: 22, isIncomplete: true, clockOut: "", reports: [] }),
        ],
    }, async (harness) => {
        const { createShiftStore, replaceShift } = await loadFoundation(harness.win);
        const loaded = harness.win.eval("state.shifts");
        const store = createShiftStore(harness.win.eval("({ shifts: state.shifts })"));
        const storedBefore = localStorage.getItem(SHIFT_STORAGE_KEY);
        let persisted;
        const edited = harness.win.eval('({ ...state.shifts[0], date: "2026-10-21" })');
        expect(await store.dispatchPersisted(replaceShift(edited), next => {
            persisted = JSON.stringify(next.shifts);
        })).toBe(true);

        const result = JSON.parse(persisted);
        expect(result[0].reports).toEqual(loaded[0].reports);
        expect(result[0].reports[0].foodSales).toBe(0);
        expect(result[0].extra).toEqual({ historical: true });
        expect(result[1]).toEqual(loaded[1]);
        expect(result[1].reports).toEqual([]);
        expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toBe(storedBefore);
    }));

    test("accepts legacy records after the app migrates and deduplicates them", () => {
        const legacy = [
            makeShift({ id: 7, noReport: true }),
            makeShift({ id: 7, foodSales: 0 }),
        ];
        return withApp({ shifts: legacy }, async (harness) => {
            const { createShiftStore, deleteShift } = await loadFoundation(harness.win);
            const loaded = harness.win.eval("state.shifts");
            const backup = localStorage.getItem(PRE_FLEXIBLE_REPORTS_STORAGE_KEY);
            expect(JSON.parse(backup)).toEqual(legacy);
            expect(loaded[0].id === loaded[1].id).toBe(false);
            const store = createShiftStore(harness.win.eval("({ shifts: state.shifts })"));
            expect(store.dispatch(deleteShift(loaded[0].id))).toBe(true);
            expect(store.getState().shifts[0]).toEqual(loaded[1]);
            expect(localStorage.getItem(PRE_FLEXIBLE_REPORTS_STORAGE_KEY)).toBe(backup);
        });
    });

    test("detects loaded negative-zero identities that the store cannot snapshot", () => withApp({
        shifts: '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[]}]',
    }, async (harness) => {
        const { createShiftStore } = await loadFoundation(harness.win);
        const loaded = harness.win.eval("({ shifts: state.shifts })");
        expect(Object.is(loaded.shifts[0].id, -0)).toBe(true);
        expect(() => createShiftStore(loaded)).toThrow(/JSON values/);
        expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toContain('"id":-0');
    }));

    test("detects non-finite values in preserved unknown fields", () => withApp({
        shifts: '[{"id":1,"date":"2026-10-20","isIncomplete":true,"reports":[],"extra":1e400}]',
    }, async (harness) => {
        const { createShiftStore } = await loadFoundation(harness.win);
        const loaded = harness.win.eval("({ shifts: state.shifts })");
        expect(loaded.shifts[0].extra).toBe(Infinity);
        expect(() => createShiftStore(loaded)).toThrow(/JSON values/);
        expect(localStorage.getItem(SHIFT_STORAGE_KEY)).toContain('"extra":1e400');
    }));
});
