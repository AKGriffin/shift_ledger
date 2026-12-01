import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script, createContext } from "node:vm";
import { AppStore } from "../assets/js/store.js";
import { ADD_SHIFT, addShift, deleteShift, redo, replaceShift, replaceShifts, undo } from "../assets/js/actions.js";
import { shiftReducer } from "../assets/js/shift-reducer.js";
import { createShiftStore } from "../assets/js/shift-store.js";

function reducer(state, action) {
    if (action.type === "add") return { ...state, shifts: [...state.shifts, action.shift] };
    if (action.type === "fail") throw new Error("invalid shift");
    if (action.type === "invalid") return { shifts: [undefined] };
    return state;
}

test("the shared shift domain also runs as a classic script", async () => {
    const source = await readFile(new URL("../assets/js/shift-domain.js", import.meta.url), "utf8");
    const context = createContext({});
    new Script(source).runInContext(context);
    const domain = context.ShiftDomain;
    const shift = { id: 21.5, date: "2026-10-20", reports: [] };
    const action = domain.addShift(shift);
    assert.equal(action.type, ADD_SHIFT);
    assert.equal(domain.shiftReducer({ shifts: [] }, action).shifts[0], shift);
});

test("the store runs as classic scripts without an ES module loader", async () => {
    const sources = await Promise.all(["shift-domain.js", "json-data-core.js", "store-core.js"]
        .map(name => readFile(new URL(`../assets/js/${name}`, import.meta.url), "utf8")));
    const context = createContext({});
    for (const source of sources) new Script(source).runInContext(context);
    const result = new Script(`(() => {
        const store = new ShiftStoreCore.AppStore({ shifts: [] }, ShiftDomain.shiftReducer);
        const transaction = store.stage(ShiftDomain.addShift({ id: 1, date: "2026-10-20", reports: [] }));
        const before = store.getState().shifts.length;
        transaction.commit();
        const after = store.getState().shifts.length;
        store.dispatch({ type: ShiftStoreCore.UNDO });
        return [before, after, store.getState().shifts.length];
    })()`).runInContext(context);
    assert.deepEqual(Array.from(result), [0, 1, 0]);
});

test("snapshots isolate and freeze initial and dispatched data", () => {
    const initial = { shifts: [{ id: "1", reports: [{ amount: 0 }] }] };
    const store = new AppStore(initial, reducer);
    initial.shifts[0].reports[0].amount = 99;
    assert.equal(store.getState().shifts[0].reports[0].amount, 0);
    assert.throws(() => { store.getState().shifts[0].reports[0].amount = 12; }, TypeError);
    const shift = { id: "2", reports: [] };
    store.dispatch({ type: "add", shift });
    shift.reports.push({ amount: 9 });
    assert.deepEqual(store.getState().shifts[1].reports, []);
});

test("undo and redo restore snapshots, invalidate redo on a new action, and respect the limit", () => {
    const store = new AppStore({ shifts: [] }, reducer, { historyLimit: 2 });
    for (const id of ["1", "2", "3"]) store.dispatch({ type: "add", shift: { id } });
    assert.equal(store.dispatch(undo()), true);
    assert.equal(store.dispatch(undo()), true);
    assert.equal(store.dispatch(undo()), false);
    assert.deepEqual(store.getState().shifts, [{ id: "1" }]);
    assert.equal(store.dispatch(redo()), true);
    store.dispatch({ type: "add", shift: { id: "4" } });
    assert.equal(store.dispatch(redo()), false);
    assert.deepEqual(store.getState().shifts.map(shift => shift.id), ["1", "2", "4"]);
});

test("failed and no-op actions do not change state, history, or notify", () => {
    const store = new AppStore({ shifts: [] }, reducer);
    let calls = 0;
    store.subscribe(() => calls++);
    const before = store.getState();
    assert.throws(() => store.dispatch({ type: "fail" }), /invalid shift/);
    assert.throws(() => store.dispatch({ type: "invalid" }), /JSON values/);
    assert.equal(store.dispatch({ type: "unknown" }), false);
    assert.equal(store.dispatch(undo()), false);
    assert.equal(store.getState(), before);
    assert.equal(calls, 0);
});

test("listeners are isolated and cannot dispatch recursively; unsubscribe stops notifications", () => {
    const errors = [];
    const store = new AppStore({ shifts: [] }, reducer, { onListenerError: error => errors.push(error.message) });
    let calls = 0;
    store.subscribe(() => store.dispatch(undo()));
    const unsubscribe = store.subscribe(() => calls++);
    assert.equal(store.dispatch({ type: "add", shift: { id: "1" } }), true);
    assert.deepEqual(errors, ["Cannot dispatch while dispatching or notifying listeners."]);
    assert.equal(calls, 1);
    unsubscribe();
    store.dispatch(undo());
    assert.equal(calls, 1);
    assert.deepEqual(store.getState(), { shifts: [] });
});

test("rejects state that cannot round-trip through JSON", () => {
    for (const state of [{ value: NaN }, { value: -0 }, { value: new Date() }, { value: [, 1] }, { value: undefined }]) {
        assert.throws(() => new AppStore(state, reducer), TypeError);
    }
    const cyclic = {};
    cyclic.self = cyclic;
    assert.throws(() => new AppStore(cyclic, reducer), TypeError);
});

test("shift store validates the initial snapshot before it can be used", () => {
    const initial = { shifts: [{ id: 21.5, date: "2026-10-20", reports: [] }] };
    const store = createShiftStore(initial, { historyLimit: 0 });
    initial.shifts[0].reports.push({ foodSales: 0 });
    assert.deepEqual(store.getState().shifts[0].reports, []);
    assert.equal(store.dispatch(addShift({ id: 22, date: "2026-10-21" })), true);
    assert.equal(store.dispatch(undo()), false);

    for (const [invalid, error] of [
        [{}, /shifts array/],
        [{ shifts: [{ id: 1, date: "2026-10-20" }, { id: 1, date: "2026-10-21" }] }, /duplicate/],
        [{ shifts: [{ id: "1", date: "2026-10-20" }] }, /numeric id/],
        [{ shifts: [{ id: 1, date: "" }] }, /YYYY-MM-DD/],
        [{ shifts: [{ id: -0, date: "2026-10-20" }] }, /JSON values/],
        [{ shifts: [{ id: 1, date: "2026-10-20", extra: Infinity }] }, /JSON values/],
    ]) {
        assert.throws(() => createShiftStore(invalid), error);
    }
});

test("shift actions preserve existing report semantics through replacement, deletion, and undo", () => {
    const shift = {
        id: 21.5, date: "2026-10-20", isIncomplete: true, workedPeriods: ["Lunch", "Dinner"],
        reports: [
            { id: "generic-1", coverage: "part", foodSales: 0, noTips: true },
            { id: "generic-2", coverage: "whole", strictWhole: true, ccTips: 25 },
            { id: "generic-3", coverage: "part", afterWhole: true, cashTips: 8 },
        ],
    };
    const store = new AppStore({ shifts: [], settings: { currency: "USD" } }, shiftReducer);
    store.dispatch(addShift(shift));
    const saved = store.getState().shifts[0];
    shift.reports[0].foodSales = 999;
    assert.equal(saved.reports[0].foodSales, 0);
    store.dispatch(replaceShift({ ...saved, date: "2026-10-21" }));
    assert.deepEqual(store.getState().shifts[0].reports, saved.reports);
    assert.deepEqual(store.getState().settings, { currency: "USD" });
    store.dispatch(deleteShift(saved.id));
    assert.deepEqual(store.getState().shifts, []);
    store.dispatch(undo());
    assert.equal(store.getState().shifts[0].date, "2026-10-21");
    store.dispatch(undo());
    assert.deepEqual(store.getState().shifts[0], saved);
    store.dispatch(redo());
    assert.equal(store.getState().shifts[0].date, "2026-10-21");
});

test("shift actions reject invalid identities and collisions without altering state or redo", () => {
    const first = { id: 1, date: "2026-10-20", reports: [] };
    const store = new AppStore({ shifts: [first] }, shiftReducer);
    store.dispatch(addShift({ id: 2, date: "2026-10-21", reports: [{ id: "generic-1", foodSales: 0 }] }));
    store.dispatch(undo());
    const before = store.getState();
    let notifications = 0;
    store.subscribe(() => notifications++);
    assert.throws(() => store.dispatch(addShift(first)), /already exists/);
    assert.throws(() => store.dispatch(addShift({ id: "1", date: "2026-10-20" })), /numeric id/);
    assert.throws(() => store.dispatch(addShift({ id: 3, date: "" })), /YYYY-MM-DD/);
    assert.throws(() => store.dispatch(replaceShift({ id: 3, date: "2026-10-20" })), /does not exist/);
    assert.throws(() => store.dispatch(deleteShift(3)), /does not exist/);
    assert.equal(store.getState(), before);
    assert.equal(notifications, 0);
    assert.equal(store.dispatch(redo()), true);
    assert.equal(store.getState().shifts[1].reports[0].foodSales, 0);
    assert.deepEqual(store.getState().shifts[0].reports, []);
});

test("whole-list replacement validates incoming data and supports recovery and history", () => {
    const first = { id: 1, date: "2026-10-20", reports: [] };
    const replacement = { id: 2, date: "2026-10-21", reports: [{ coverage: "whole", foodSales: 0 }] };
    const store = createShiftStore({ shifts: [first] });
    const before = store.getState();
    assert.throws(() => store.dispatch(replaceShifts([replacement, replacement])), /duplicate/);
    assert.throws(() => store.dispatch(replaceShifts([{ id: 3, date: "" }])), /YYYY-MM-DD/);
    assert.equal(store.getState(), before);
    assert.equal(store.dispatch(replaceShifts([replacement])), true);
    assert.deepEqual(store.getState().shifts, [replacement]);
    assert.equal(store.dispatch(undo()), true);
    assert.deepEqual(store.getState().shifts, [first]);
    assert.equal(store.dispatch(redo()), true);
    assert.deepEqual(store.getState().shifts, [replacement]);

    const incompatible = { shifts: [{ id: -0, date: "2026-10-20" }] };
    assert.deepEqual(shiftReducer(incompatible, replaceShifts([first])).shifts, [first]);
    assert.equal(Object.is(incompatible.shifts[0].id, -0), true);
});

test("persisted dispatch keeps state unchanged while pending and rejects concurrent dispatch", async () => {
    const store = new AppStore({ shifts: [] }, shiftReducer);
    const shift = { id: 1, date: "2026-10-20", reports: [] };
    let notifications = 0;
    store.subscribe(() => notifications++);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const pending = store.dispatchPersisted(addShift(shift), async next => {
        assert.deepEqual(next.shifts[0].reports, []);
        await gate;
    });
    try {
        shift.reports.push({ foodSales: 100 });
        assert.deepEqual(store.getState().shifts, []);
        assert.equal(notifications, 0);
        assert.throws(() => store.dispatch(undo()), /Cannot dispatch/);
        await assert.rejects(store.dispatchPersisted(undo(), () => {}), /Cannot dispatch/);
    } finally {
        release();
    }
    assert.equal(await pending, true);
    assert.deepEqual(store.getState().shifts[0].reports, []);
    assert.equal(notifications, 1);
});

test("persisted no-ops and invalid actions do not call persistence", async () => {
    const store = new AppStore({ shifts: [] }, shiftReducer);
    let writes = 0;
    const persist = () => { writes++; };
    assert.equal(await store.dispatchPersisted(undo(), persist), false);
    assert.equal(await store.dispatchPersisted(redo(), persist), false);
    assert.equal(await store.dispatchPersisted({ type: "unknown" }, persist), false);
    await assert.rejects(store.dispatchPersisted(addShift({ id: 1, date: "" }), persist), /YYYY-MM-DD/);
    await assert.rejects(store.dispatchPersisted(addShift({ id: 1, date: "2026-10-20", value: undefined }), persist), TypeError);
    assert.equal(writes, 0);
    assert.deepEqual(store.getState().shifts, []);
});

test("staged changes remain unpublished until committed and reject concurrent dispatch", () => {
    const store = createShiftStore({ shifts: [] });
    const shift = { id: 1, date: "2026-10-20", reports: [] };
    let notifications = 0;
    store.subscribe(() => notifications++);
    const transaction = store.stage(addShift(shift));
    shift.reports.push({ foodSales: 100 });
    assert.deepEqual(transaction.nextState.shifts[0].reports, []);
    assert.deepEqual(store.getState().shifts, []);
    assert.equal(notifications, 0);
    assert.throws(() => store.dispatch(undo()), /Cannot dispatch/);
    transaction.commit();
    assert.deepEqual(store.getState().shifts[0].reports, []);
    assert.equal(notifications, 1);
    assert.throws(() => transaction.commit(), /already closed/);
    assert.throws(() => transaction.abort(), /already closed/);
});

test("aborting staged changes preserves state and history and allows retry", () => {
    const store = createShiftStore({ shifts: [] });
    store.dispatch(addShift({ id: 1, date: "2026-10-20" }));
    store.dispatch(undo());
    const before = store.getState();
    let notifications = 0;
    store.subscribe(() => notifications++);
    const transaction = store.stage(addShift({ id: 2, date: "2026-10-21" }));
    transaction.abort();
    assert.equal(store.getState(), before);
    assert.equal(notifications, 0);
    assert.throws(() => transaction.commit(), /already closed/);
    const redoTransaction = store.stage(redo());
    assert.deepEqual(redoTransaction.nextState.shifts.map(shift => shift.id), [1]);
    redoTransaction.commit();
    assert.deepEqual(store.getState().shifts.map(shift => shift.id), [1]);
    assert.equal(store.stage(redo()), null);
    assert.throws(() => store.stage(addShift({ id: 1, date: "2026-10-20" })), /already exists/);
    assert.equal(store.dispatch(undo()), true);
});

test("staging no-ops and failed transitions releases the dispatch lock", async () => {
    const store = new AppStore({ shifts: [] }, reducer);
    assert.equal(store.stage(undo()), null);
    assert.equal(store.stage({ type: "unknown" }), null);
    assert.throws(() => store.stage({ type: "fail" }), /invalid shift/);
    assert.throws(() => store.stage({ type: "invalid" }), /JSON values/);
    assert.throws(() => store.stage({ type: "add", shift: undefined }), /JSON values/);
    const transaction = store.stage({ type: "add", shift: { id: "1" } });
    assert.throws(() => store.stage(undo()), /Cannot dispatch/);
    await assert.rejects(store.dispatchPersisted(undo(), () => {}), /Cannot dispatch/);
    assert.throws(() => { transaction.nextState.shifts.push({ id: "2" }); }, TypeError);
    transaction.commit();
    const undoTransaction = store.stage(undo());
    undoTransaction.abort();
    assert.deepEqual(store.getState().shifts, [{ id: "1" }]);
    assert.equal(store.dispatch(undo()), true);
});

test("a transaction cannot be closed recursively while notifying listeners", () => {
    const errors = [];
    const store = new AppStore({ shifts: [] }, reducer, { onListenerError: error => errors.push(error) });
    let transaction;
    let notifications = 0;
    store.subscribe(() => {
        notifications++;
        assert.throws(() => transaction.commit(), /already closed/);
        assert.throws(() => transaction.abort(), /already closed/);
        assert.throws(() => store.dispatch(undo()), /Cannot dispatch/);
    });
    transaction = store.stage({ type: "add", shift: { id: "1" } });
    transaction.commit();
    assert.equal(notifications, 1);
    assert.deepEqual(errors, []);
    assert.deepEqual(store.getState().shifts, [{ id: "1" }]);
    const undoTransaction = store.stage(undo());
    assert.equal(undoTransaction.nextState.shifts.length, 0);
    undoTransaction.abort();
});
