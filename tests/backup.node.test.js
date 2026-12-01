import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/backup.js";

const { parseBackup, restoreBackup, serializeBackup } = globalThis.ShiftBackup;

class MemoryStorage {
    #values = new Map();
    getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
    setItem(key, value) { this.#values.set(key, String(value)); }
    removeItem(key) { this.#values.delete(key); }
}

function parseDependencies() {
    const hasUnsafeNumbers = (value) => {
        if (typeof value === "number") return !Number.isFinite(value) || Object.is(value, -0);
        return value !== null && typeof value === "object"
            && Object.values(value).some(hasUnsafeNumbers);
    };
    return {
        hasUnsafeNumbers,
        normalizeShift(shift, index) {
            if (!shift || typeof shift.date !== "string") throw new Error(`Invalid shift ${index + 1}.`);
            return { ...shift, normalized: true };
        },
        dedupeShiftIds: (shifts) => shifts.map((shift, index) => ({ ...shift, id: shift.id ?? index + 1 })),
        createReplaceAction: (shifts) => ({ type: "replace", shifts }),
        proposeShifts: (action) => action.shifts,
        normalizeWorkplaces(data) {
            if (!Array.isArray(data.workplaces)) throw new Error("Invalid workplaces.");
            return { ...data, normalized: true };
        },
    };
}

function restoreDependencies(overrides = {}) {
    const storage = new MemoryStorage();
    storage.setItem("workplaces", "{unreadable");
    const events = [];
    return {
        storage,
        events,
        options: {
            shifts: [{ id: 2 }],
            workplaces: { workplaces: [{ id: "wp" }] },
            workplacesWriteBlocked: true,
            storage,
            workplaceStorageKey: "workplaces",
            workplaceRecoveryKey: "workplaces-recovery",
            saveWorkplaces(target, data) {
                events.push("workplaces");
                target.setItem("workplaces", JSON.stringify(data));
            },
            persistShifts() {
                events.push("shifts");
            },
            ...overrides,
        },
    };
}

test("serializes complete and workplaces-omitted backups", () => {
    const complete = JSON.parse(serializeBackup({
        shifts: [{ id: 1 }],
        workplaces: [{ id: "wp" }],
        exportedAt: "2026-11-30T00:00:00.000Z",
    }));
    assert.deepEqual(complete.shifts, [{ id: 1 }]);
    assert.deepEqual(complete.workplaces, [{ id: "wp" }]);
    assert.equal(complete.version, 2);

    const partial = JSON.parse(serializeBackup({
        shifts: [{ id: 1 }],
        workplaces: [],
        includeWorkplaces: false,
        exportedAt: "2026-11-30T00:00:00.000Z",
    }));
    assert.equal(Object.hasOwn(partial, "workplaces"), false);
});

test("preserves original unsafe shift bytes and requires a valid original list", () => {
    const raw = '[{"id":-0,"date":"2026-11-30"}]';
    const content = serializeBackup({
        shifts: [],
        workplaces: [],
        includeWorkplaces: false,
        exportedAt: "now",
        preserveRawShifts: true,
        rawShifts: raw,
    });
    assert.match(content, /"shifts": \[\{"id":-0,"date":"2026-11-30"\}\]/);
    assert.equal(Object.hasOwn(JSON.parse(content), "workplaces"), false);
    assert.throws(() => serializeBackup({
        shifts: [],
        exportedAt: "now",
        preserveRawShifts: true,
        rawShifts: "{invalid",
    }), /Original shift data is no longer available/);
});

test("parses current and legacy backups with normalized shift and workplace data", () => {
    const dependencies = parseDependencies();
    const current = parseBackup(JSON.stringify({
        shifts: [{ id: 1, date: "2026-11-30" }],
        workplaces: [],
    }), dependencies);
    assert.equal(current.action.type, "replace");
    assert.equal(current.shifts[0].normalized, true);
    assert.equal(current.workplaces.normalized, true);

    const legacy = parseBackup(JSON.stringify([{ date: "2026-11-30" }]), dependencies);
    assert.equal(legacy.shifts[0].id, 1);
    assert.equal(legacy.workplaces, null);
});

test("rejects malformed, unsafe, and invalid-workplace backups", () => {
    const dependencies = parseDependencies();
    assert.throws(() => parseBackup("{invalid", dependencies), SyntaxError);
    assert.throws(() => parseBackup("{}", dependencies), /not a Shift Ledger backup/);
    assert.throws(() => parseBackup('{"shifts":[{"id":-0,"date":"2026-11-30"}]}', dependencies), /cannot be safely preserved/);
    assert.throws(() => parseBackup(JSON.stringify({ shifts: [], workplaces: null }), dependencies), /invalid workplace data/);
    const unsafeAfterNormalization = {
        ...dependencies,
        normalizeShift: (shift) => ({ ...shift, value: -0 }),
    };
    assert.throws(() => parseBackup('{"shifts":[{"date":"2026-11-30"}]}', unsafeAfterNormalization), /cannot be safely preserved/);
});

test("preserves unreadable workplaces, writes them before shifts, then clears the block", () => {
    const { options, storage, events } = restoreDependencies();
    const result = restoreBackup(options);
    assert.deepEqual(events, ["workplaces", "shifts"]);
    assert.equal(storage.getItem("workplaces-recovery"), "{unreadable");
    assert.equal(result.workplacesWriteBlocked, false);
});

test("does not clear workplace protection for a shifts-only restore", () => {
    const { options, events } = restoreDependencies({ workplaces: null });
    const result = restoreBackup(options);
    assert.deepEqual(events, ["shifts"]);
    assert.equal(result.workplacesWriteBlocked, true);
});

test("does not begin restore when unreadable workplaces cannot be preserved", (t) => {
    t.mock.method(console, "error", () => {});
    const { options, storage, events } = restoreDependencies();
    storage.setItem = (key) => {
        if (key === "workplaces-recovery") throw new Error("Storage unavailable");
    };
    assert.throws(() => restoreBackup(options), /original workplace data could not be preserved/);
    assert.deepEqual(events, []);
    assert.equal(storage.getItem("workplaces"), "{unreadable");
});

test("rolls workplaces back when shift persistence fails", (t) => {
    t.mock.method(console, "error", () => {});
    const { options, storage, events } = restoreDependencies({
        persistShifts() {
            events.push("shifts");
            throw new Error("Shift write failed");
        },
    });
    assert.throws(() => restoreBackup(options), (error) => {
        assert.match(error.message, /Your existing shifts were not changed/);
        assert.equal(error.workplacesWriteBlocked, true);
        return true;
    });
    assert.deepEqual(events, ["workplaces", "shifts"]);
    assert.equal(storage.getItem("workplaces"), "{unreadable");
});

test("reports a failed rollback and blocks further workplace writes", (t) => {
    t.mock.method(console, "error", () => {});
    const { options, storage } = restoreDependencies({
        persistShifts() { throw new Error("Shift write failed"); },
    });
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
        if (key === "workplaces" && value === "{unreadable") throw new Error("Rollback failed");
        setItem(key, value);
    };
    assert.throws(() => restoreBackup(options), (error) => {
        assert.match(error.message, /workplaces may have changed because rollback failed/);
        assert.equal(error.workplacesWriteBlocked, true);
        return true;
    });
});
