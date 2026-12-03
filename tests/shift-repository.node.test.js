import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-domain.js";
import "../assets/js/shift-loading.js";
import "../assets/js/json-data-core.js";
import "../assets/js/store-core.js";
import "../assets/js/shift-repository.js";

const { STORAGE_KEY, create } = globalThis.ShiftRepository;

class MemoryStorage {
    #values = new Map();
    getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
    setItem(key, value) { this.#values.set(key, String(value)); }
    removeItem(key) { this.#values.delete(key); }
}

function createRepository(raw = null, normalizeShift = (shift) => shift) {
    const storage = new MemoryStorage();
    if (raw !== null) storage.setItem(STORAGE_KEY, raw);
    const shiftStorage = {
        write(key, shifts) { storage.setItem(key, JSON.stringify(shifts)); },
        delete(key) { storage.removeItem(key); },
    };
    const repository = create({
        storage,
        shiftStorage,
        normalizeShift,
        dedupeShiftIds: (shifts) => shifts,
    });
    return { repository, storage };
}

test("loads shifts into the store and exposes raw bytes through the repository", () => {
    const raw = '[{"id":1,"date":"2026-10-20","reports":[]}]';
    const { repository } = createRepository(raw);
    assert.equal(repository.shifts.length, 1);
    assert.equal(repository.store.getState().shifts, repository.shifts);
    assert.equal(repository.readRaw(), raw);
    assert.equal(repository.writeBlocked, false);
    assert.equal(repository.loadResult.notice, "");
});

test("reloads persisted shifts through the same loading boundary", () => {
    const { repository, storage } = createRepository('[{"id":1,"date":"2026-10-20","reports":[]}]');
    storage.setItem(STORAGE_KEY, '[{"id":2,"date":"2026-10-21","reports":[]}]');
    repository.reload();
    assert.deepEqual(repository.shifts.map((shift) => shift.id), [2]);
    assert.equal(repository.store.getState().shifts, repository.shifts);
});

test("persists staged changes before publishing and aborts on storage failure", () => {
    const { repository, storage } = createRepository('[{"id":1,"date":"2026-10-20","reports":[]}]');
    const original = repository.store.getState();
    const next = { id: 2, date: "2026-10-21", reports: [] };
    assert.throws(() => repository.persist(globalThis.ShiftDomain.addShift(next), () => {
        assert.strictEqual(repository.store.getState(), original);
        throw new Error("Storage unavailable");
    }), /Storage unavailable/);
    assert.strictEqual(repository.store.getState(), original);

    repository.persist(globalThis.ShiftDomain.addShift(next));
    assert.equal(repository.shifts.length, 2);
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)).map((shift) => shift.id), [1, 2]);
});

test("blocks ordinary writes for unreadable data and allows a persisted replacement recovery", (t) => {
    t.mock.method(console, "error", () => {});
    const raw = "{invalid";
    const { repository, storage } = createRepository(raw);
    assert.equal(repository.writeBlocked, true);
    assert.equal(repository.store.getState().shifts.length, 0);
    assert.throws(() => repository.persist(globalThis.ShiftDomain.addShift({
        id: 1, date: "2026-10-20",
    })), /compatible backup/);
    assert.equal(storage.getItem(STORAGE_KEY), raw);

    const restored = [{ id: 2, date: "2026-10-21", reports: [] }];
    repository.persist(globalThis.ShiftDomain.replaceShifts(restored));
    assert.equal(repository.writeBlocked, true);
    assert.equal(repository.store.getState().shifts[0].id, 2);
    repository.clearWriteProtection();
    assert.equal(repository.writeBlocked, false);
    assert.equal(repository.hasUnsafeNumbers, false);
});

test("can recover data that could not be represented in the initial store", (t) => {
    t.mock.method(console, "error", () => {});
    const raw = '[{"id":1,"date":"2026-10-20","reports":[]}]';
    const normalizeShift = (shift) => ({ ...shift, notJson: undefined });
    const { repository, storage } = createRepository(raw, normalizeShift);
    assert.equal(repository.store, null);
    assert.equal(repository.writeBlocked, true);
    assert.equal(repository.shifts.length, 1);
    const restored = [{ id: 3, date: "2026-10-22", reports: [] }];
    repository.persist(globalThis.ShiftDomain.replaceShifts(restored));
    assert.equal(repository.store.getState().shifts[0].id, 3);
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), restored);
});
