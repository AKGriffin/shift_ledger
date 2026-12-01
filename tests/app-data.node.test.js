import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/settings.js";
import "../assets/js/workplaces.js";
import "../assets/js/app-data.js";

const { createSettingsRepository, createWorkplaceRepository } = globalThis.AppData;
const { STORAGE_KEY: SETTINGS_KEY } = globalThis.AppSettings;
const { STORAGE_KEY: WORKPLACES_KEY, RECOVERY_KEY } = globalThis.Workplaces;

class MemoryStorage {
    #values = new Map();
    getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
    setItem(key, value) { this.#values.set(key, String(value)); }
    removeItem(key) { this.#values.delete(key); }
}

test("settings repository publishes only after persistence succeeds", () => {
    const storage = new MemoryStorage();
    const repository = createSettingsRepository(storage);
    const original = repository.data;
    const next = { ...original, currency: "GBP" };
    const setItem = storage.setItem.bind(storage);
    storage.setItem = () => { throw new Error("Storage unavailable"); };
    assert.throws(() => repository.save(next), /Storage unavailable/);
    assert.strictEqual(repository.data, original);
    assert.equal(storage.getItem(SETTINGS_KEY), null);

    storage.setItem = setItem;
    repository.save(next);
    assert.strictEqual(repository.data, next);
    assert.equal(JSON.parse(storage.getItem(SETTINGS_KEY)).currency, "GBP");
});

test("workplace repository persists before publishing a normal save", () => {
    const storage = new MemoryStorage();
    const repository = createWorkplaceRepository(storage);
    const original = repository.data;
    const next = { ...original, setupDismissed: true };
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
        assert.strictEqual(repository.data, original);
        setItem(key, value);
    };
    repository.save(next);
    assert.strictEqual(repository.data, next);
    assert.equal(JSON.parse(storage.getItem(WORKPLACES_KEY)).setupDismissed, true);
});

test("unreadable workplace protection survives failed writes until restore publication", (t) => {
    t.mock.method(console, "error", () => {});
    const storage = new MemoryStorage();
    const raw = "{unreadable";
    storage.setItem(WORKPLACES_KEY, raw);
    const repository = createWorkplaceRepository(storage);
    assert.equal(repository.loadResult.exists, true);
    assert.equal(repository.writeBlocked, true);
    assert.equal(storage.getItem(RECOVERY_KEY), raw);
    assert.throws(() => repository.save({ version: 1, workplaces: [] }), /disabled/);
    assert.equal(storage.getItem(WORKPLACES_KEY), raw);

    const restored = { version: 1, setupDismissed: true, workplaces: [] };
    repository.publishRestored(restored);
    assert.strictEqual(repository.data, restored);
    assert.equal(repository.writeBlocked, false);
    const updated = { ...restored, setupDismissed: false };
    repository.save(updated);
    assert.strictEqual(repository.data, updated);
    assert.equal(JSON.parse(storage.getItem(WORKPLACES_KEY)).setupDismissed, false);
});

test("failed workplace storage writes do not replace the repository snapshot", () => {
    const storage = new MemoryStorage();
    const repository = createWorkplaceRepository(storage);
    const original = repository.data;
    storage.setItem = () => { throw new Error("Storage unavailable"); };
    assert.throws(() => repository.save({ ...original, setupDismissed: true }), /Storage unavailable/);
    assert.strictEqual(repository.data, original);
    assert.equal(repository.writeBlocked, false);
});
