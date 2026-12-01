import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-domain.js";
import "../assets/js/shift-loading.js";
import "../assets/js/json-data-core.js";
import "../assets/js/store-core.js";
import "../assets/js/shift-repository.js";
import "../assets/js/workplace-shift-linking.js";

const { STORAGE_KEY } = globalThis.ShiftLoading;
const { PRE_WORKPLACES_KEY, create } = globalThis.WorkplaceShiftLinking;

class MemoryStorage {
    #values = new Map();
    getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
    setItem(key, value) { this.#values.set(key, String(value)); }
    removeItem(key) { this.#values.delete(key); }
}

function createLinking(rawShifts = '[{"id":1,"date":"2026-10-20","reports":[]}]') {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, rawShifts);
    const events = [];
    const shiftStorage = {
        write(key, shifts) {
            events.push("shifts");
            storage.setItem(key, JSON.stringify(shifts));
        },
        delete(key) {
            storage.removeItem(key);
        },
    };
    const shiftRepository = globalThis.ShiftRepository.create({
        storage,
        shiftStorage,
        normalizeShift: (shift) => shift,
        dedupeShiftIds: (shifts) => shifts,
    });
    const linking = create({ storage, shiftStorage, shiftRepository });
    return { events, linking, shiftRepository, shiftStorage, storage };
}

test("preserves original shift bytes before persisting workplace links", () => {
    const raw = '[{"id":1,"date":"2026-10-20","job":"Server","reports":[]}]';
    const { events, linking, shiftRepository, storage } = createLinking(raw);
    const linked = [{ ...shiftRepository.shifts[0], workplaceId: "wp-1", roleId: "role-1" }];
    const originalStoreState = shiftRepository.store.getState();
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
        if (key === PRE_WORKPLACES_KEY) {
            events.push("backup");
            assert.strictEqual(shiftRepository.store.getState(), originalStoreState);
        }
        setItem(key, value);
    };

    linking.persistLinkedShifts(linked);

    assert.deepEqual(events, ["backup", "shifts"]);
    assert.equal(storage.getItem(PRE_WORKPLACES_KEY), raw);
    assert.deepEqual(shiftRepository.shifts, linked);
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), linked);
});

test("aborts the staged link if preserving original shifts fails", () => {
    const raw = '[{"id":1,"date":"2026-10-20","job":"Server","reports":[]}]';
    const { events, linking, shiftRepository, storage } = createLinking(raw);
    const originalStoreState = shiftRepository.store.getState();
    const linked = [{ ...shiftRepository.shifts[0], workplaceId: "wp-1", roleId: "role-1" }];
    const unavailable = new Error("Storage unavailable");
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
        if (key === PRE_WORKPLACES_KEY) throw unavailable;
        setItem(key, value);
    };

    assert.throws(() => linking.persistLinkedShifts(linked), (error) => error === unavailable);
    assert.deepEqual(events, []);
    assert.strictEqual(shiftRepository.store.getState(), originalStoreState);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(storage.getItem(PRE_WORKPLACES_KEY), null);
});
