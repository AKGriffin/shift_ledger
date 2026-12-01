import assert from "node:assert/strict";
import test from "node:test";
import { LocalStorageAdapter, LocalStorageBackend, createLocalStorageAdapter } from "../assets/js/storage/local-storage-adapter.js";
import { addShift, redo, undo } from "../assets/js/actions.js";
import { shiftReducer } from "../assets/js/shift-reducer.js";
import { AppStore } from "../assets/js/store.js";

class MemoryStorage {
    #values = new Map();

    get length() {
        return this.#values.size;
    }

    getItem(key) {
        return this.#values.has(key) ? this.#values.get(key) : null;
    }

    setItem(key, value) {
        this.#values.set(String(key), String(value));
    }

    removeItem(key) {
        this.#values.delete(String(key));
    }

    key(index) {
        return [...this.#values.keys()][index] ?? null;
    }
}

test("reads and writes JSON values, distinguishing absent keys from stored null", async () => {
    const rawStorage = new MemoryStorage();
    const adapter = createLocalStorageAdapter({ storage: rawStorage });

    assert.equal(await adapter.read("missing"), undefined);
    await adapter.write("entry", { count: 2, tags: ["a", "b"] });
    await adapter.write("nil", null);

    assert.deepEqual(await adapter.read("entry"), { count: 2, tags: ["a", "b"] });
    assert.equal(await adapter.read("nil"), null);
});

test("passes quota and security errors through without changing existing data", async () => {
    const quotaError = new DOMException("Storage full", "QuotaExceededError");
    const deniedError = new DOMException("Storage blocked", "SecurityError");
    const rawStorage = new MemoryStorage();
    rawStorage.setItem("kept", '"original"');
    const adapter = new LocalStorageAdapter({
        ...rawStorage,
        get length() { return rawStorage.length; },
        getItem(key) {
            if (key === "denied") {
                throw deniedError;
            }
            return rawStorage.getItem(key);
        },
        setItem(key, value) {
            if (key === "kept") {
                throw quotaError;
            }
            rawStorage.setItem(key, value);
        },
        removeItem(key) {
            rawStorage.removeItem(key);
        },
        key(index) {
            return rawStorage.key(index);
        },
    });

    await assert.rejects(adapter.write("kept", "replacement"), (error) => error === quotaError);
    await assert.rejects(adapter.read("denied"), (error) => error === deniedError);
    assert.equal(rawStorage.getItem("kept"), '"original"');
});

test("rejects corrupt JSON without deleting or replacing the stored bytes", async () => {
    const rawStorage = new MemoryStorage();
    rawStorage.setItem("corrupt", "{not-json");
    const adapter = createLocalStorageAdapter({ storage: rawStorage });

    await assert.rejects(adapter.read("corrupt"), SyntaxError);
    assert.equal(rawStorage.getItem("corrupt"), "{not-json");
    rawStorage.setItem("overflow", "1e400");
    await assert.rejects(adapter.read("overflow"), TypeError);
    assert.equal(rawStorage.getItem("overflow"), "1e400");
});

test("rejects unserializable values before touching an existing key", async () => {
    const rawStorage = new MemoryStorage();
    rawStorage.setItem("existing", '"original"');
    const adapter = createLocalStorageAdapter({ storage: rawStorage });
    const cyclic = {};
    cyclic.self = cyclic;

    await assert.rejects(adapter.write("existing", undefined), TypeError);
    await assert.rejects(adapter.write("existing", cyclic), TypeError);
    await assert.rejects(adapter.write("existing", { missing: undefined }), TypeError);
    await assert.rejects(adapter.write("existing", { amount: NaN }), TypeError);
    await assert.rejects(adapter.write("existing", { amount: -0 }), TypeError);
    await assert.rejects(adapter.write("existing", [1, , 3]), TypeError);
    assert.equal(rawStorage.getItem("existing"), '"original"');
});

test("lists literal prefixes in sorted order and deletes only when requested", async () => {
    const rawStorage = new MemoryStorage();
    const adapter = createLocalStorageAdapter({ storage: rawStorage });
    await adapter.write("app:b", 2);
    await adapter.write("other:a", 3);
    await adapter.write("app:a", 1);
    await adapter.write("app:*", 4);

    assert.deepEqual(await adapter.list("app:"), ["app:*", "app:a", "app:b"]);
    assert.deepEqual(await adapter.list("app:*"), ["app:*"]);
    assert.equal(await adapter.read("app:a"), 1);
    await adapter.delete("app:a");
    assert.equal(await adapter.read("app:a"), undefined);
    assert.deepEqual(await adapter.list(""), ["app:*", "app:b", "other:a"]);
});

test("sync resolves and invalid arguments reject", async () => {
    const adapter = createLocalStorageAdapter({ storage: new MemoryStorage() });

    await assert.doesNotReject(adapter.sync());
    await assert.rejects(adapter.read(1), TypeError);
    await assert.rejects(adapter.list(undefined), TypeError);
    assert.throws(() => createLocalStorageAdapter({ storage: {} }), TypeError);
});

test("stores and restores a shift snapshot without collapsing missing and zero reports", async () => {
    const adapter = createLocalStorageAdapter({ storage: new MemoryStorage() });
    const store = new AppStore({ shifts: [] }, shiftReducer);
    store.dispatch(addShift({ id: 1, date: "2026-10-20", reports: [] }));
    store.dispatch(addShift({
        id: 2, date: "2026-10-21",
        reports: [{ id: "generic-1", label: "Dinner", coverage: "whole", foodSales: 0, noTips: true }],
    }));
    await adapter.write("shifts", store.getState().shifts);
    const restored = await adapter.read("shifts");
    assert.deepEqual(restored, store.getState().shifts);
    assert.deepEqual(restored[0].reports, []);
    assert.equal(restored[1].reports[0].foodSales, 0);
    assert.equal(restored[1].reports[0].noTips, true);
});

test("persists before publishing changes, including undo and redo, and leaves history intact on failure", async () => {
    const rawStorage = new MemoryStorage();
    const adapter = createLocalStorageAdapter({ storage: rawStorage });
    const store = new AppStore({ shifts: [] }, shiftReducer);
    const persist = state => adapter.write("shifts", state.shifts);
    let notifications = 0;
    store.subscribe(() => notifications++);
    const shift = { id: 1, date: "2026-10-20", reports: [] };

    await store.dispatchPersisted(addShift(shift), persist);
    assert.deepEqual(await adapter.read("shifts"), [shift]);
    assert.deepEqual(store.getState().shifts, [shift]);
    assert.equal(notifications, 1);

    const original = rawStorage.setItem;
    rawStorage.setItem = () => { throw new Error("Storage unavailable"); };
    try {
        await assert.rejects(store.dispatchPersisted(undo(), persist), /Storage unavailable/);
        assert.deepEqual(await adapter.read("shifts"), [shift]);
        assert.deepEqual(store.getState().shifts, [shift]);
        assert.equal(notifications, 1);
    } finally {
        rawStorage.setItem = original;
    }

    assert.equal(await store.dispatchPersisted(undo(), persist), true);
    assert.deepEqual(await adapter.read("shifts"), []);
    assert.deepEqual(store.getState().shifts, []);
    rawStorage.setItem = () => { throw new Error("Storage unavailable"); };
    try {
        await assert.rejects(store.dispatchPersisted(addShift({ id: 2, date: "2026-10-21" }), persist), /Storage unavailable/);
        await assert.rejects(store.dispatchPersisted(redo(), persist), /Storage unavailable/);
        assert.deepEqual(await adapter.read("shifts"), []);
        assert.deepEqual(store.getState().shifts, []);
        assert.equal(notifications, 2);
    } finally {
        rawStorage.setItem = original;
    }
    assert.equal(await store.dispatchPersisted(redo(), persist), true);
    assert.deepEqual(await adapter.read("shifts"), [shift]);
    assert.deepEqual(store.getState().shifts, [shift]);
    assert.equal(notifications, 3);
});

test("staged transitions can safely coordinate synchronous backend writes", () => {
    const rawStorage = new MemoryStorage();
    const backend = new LocalStorageBackend(rawStorage);
    const store = new AppStore({ shifts: [] }, shiftReducer);
    rawStorage.setItem("shifts", "[]");
    const shift = { id: 1, date: "2026-10-20", reports: [] };
    const original = rawStorage.setItem;
    rawStorage.setItem = () => { throw new Error("Storage unavailable"); };
    const failed = store.stage(addShift(shift));
    try {
        backend.write("shifts", failed.nextState.shifts);
        assert.fail("Expected the write to fail.");
    } catch (error) {
        failed.abort();
        assert.match(error.message, /Storage unavailable/);
    } finally {
        rawStorage.setItem = original;
    }
    assert.deepEqual(store.getState().shifts, []);
    assert.equal(rawStorage.getItem("shifts"), "[]");

    const retry = store.stage(addShift(shift));
    backend.write("shifts", retry.nextState.shifts);
    retry.commit();
    assert.deepEqual(store.getState().shifts, [shift]);
    assert.deepEqual(JSON.parse(rawStorage.getItem("shifts")), [shift]);
});

test("the synchronous backend and async adapter share storage and validation", async () => {
    const rawStorage = new MemoryStorage();
    const backend = new LocalStorageBackend(rawStorage);
    const adapter = new LocalStorageAdapter(rawStorage);
    backend.write("shift", { reports: [] });
    assert.deepEqual(await adapter.read("shift"), { reports: [] });
    await adapter.write("other", { foodSales: 0 });
    assert.deepEqual(backend.read("other"), { foodSales: 0 });
    assert.throws(() => backend.write("shift", { amount: -0 }), TypeError);
    assert.deepEqual(backend.read("shift"), { reports: [] });
    backend.delete("shift");
    assert.equal(await adapter.read("shift"), undefined);
});
