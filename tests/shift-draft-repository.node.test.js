import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-loading.js";
import "../assets/js/shift-draft-repository.js";

const { STORAGE_KEY, create } = globalThis.ShiftDraftRepository;

class MemoryStorage {
    #values = new Map();
    getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
    setItem(key, value) { this.#values.set(key, String(value)); }
    removeItem(key) { this.#values.delete(key); }
}

function validDraft() {
    return {
        version: 1,
        mode: "guided",
        values: { "id:shift-date": "2026-10-28", "id:shift-no-tips-report": false },
        workedPeriodIds: ["worked-period-1"],
        notes: ["Closing"],
        step: { id: "shift-date-step", index: 0, review: false },
        progress: { workplace: true, details: false },
        reviewing: false,
        reportEntry: { step: 1, values: { "report-label": "Late" } },
    };
}

test("saves and reads a validated draft, and distinguishes missing data", () => {
    const storage = new MemoryStorage();
    const repository = create({ storage });

    assert.equal(repository.read(), null);
    repository.save(validDraft());
    assert.deepEqual(repository.read(), { draft: validDraft(), corrupt: false });
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), validDraft());

    repository.clear();
    assert.equal(repository.read(), null);
    assert.equal(storage.getItem(STORAGE_KEY), null);
});

test("reports corrupt drafts without replacing or deleting their original bytes", () => {
    const storage = new MemoryStorage();
    const repository = create({ storage });
    for (const raw of ["{", JSON.stringify({ ...validDraft(), version: 2 })]) {
        storage.setItem(STORAGE_KEY, raw);
        const result = repository.read();
        assert.equal(result.corrupt, true);
        assert.equal(result.draft, null);
        assert.ok(result.error instanceof Error);
        assert.equal(storage.getItem(STORAGE_KEY), raw);
    }
});

test("propagates storage failures to the caller", () => {
    const unavailable = new Error("Storage unavailable");
    const storage = new MemoryStorage();
    const repository = create({ storage });
    storage.getItem = () => { throw unavailable; };
    assert.throws(() => repository.read(), (error) => error === unavailable);

    storage.getItem = MemoryStorage.prototype.getItem.bind(storage);
    storage.setItem = () => { throw unavailable; };
    assert.throws(() => repository.save(validDraft()), (error) => error === unavailable);

    storage.removeItem = () => { throw unavailable; };
    assert.throws(() => repository.clear(), (error) => error === unavailable);
});
