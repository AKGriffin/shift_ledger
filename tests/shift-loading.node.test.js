import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-math.js";
import "../assets/js/shift-normalization.js";
import "../assets/js/shift-loading.js";
import { LocalStorageBackend } from "../assets/js/storage/local-storage-adapter.js";

const { STORAGE_KEY, loadShifts } = globalThis.ShiftLoading;
const { normalizeImportedShift, dedupeShiftIds } = globalThis.ShiftNormalization;
const RECOVERY_KEY = `${STORAGE_KEY}-recovery`;
const BACKUP_KEY = `${STORAGE_KEY}-pre-flexible-reports`;

class MemoryStorage {
    #values = new Map();
    get length() { return this.#values.size; }
    key(index) { return [...this.#values.keys()][index] ?? null; }
    getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
    setItem(key, value) { this.#values.set(key, String(value)); }
    removeItem(key) { this.#values.delete(key); }
}

function setup(raw) {
    const storage = new MemoryStorage();
    if (raw !== null) storage.setItem(STORAGE_KEY, raw);
    const shiftStorage = new LocalStorageBackend(storage);
    const load = (options = {}) => loadShifts({
        storage, shiftStorage, normalizeShift: normalizeImportedShift, dedupeShiftIds, ...options,
    });
    return { storage, load };
}

test("loads missing or current shifts without writing or clearing a prior block", () => {
    const empty = setup(null);
    assert.deepEqual(empty.load(), { shifts: [], writeBlocked: false, hasUnsafeNumbers: false, notice: "" });
    const raw = '[{"id":1,"date":"2026-10-20","isIncomplete":true,"reports":[]}]';
    const { storage, load } = setup(raw);
    const result = load({ writeBlocked: true, notice: "Existing warning." });
    assert.equal(result.writeBlocked, true);
    assert.equal(result.notice, "Existing warning.");
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(storage.getItem(BACKUP_KEY), null);
});

test("keeps a recovery copy and readable records when a stored record is invalid", (t) => {
    const log = t.mock.method(console, "error", () => {});
    const raw = '[{"id":1,"date":"2026-10-20","isIncomplete":true,"reports":[]},{"bad":true}]';
    const { storage, load } = setup(raw);
    const result = load();
    assert.equal(result.shifts.length, 1);
    assert.equal(result.shifts[0].id, 1);
    assert.deepEqual(result.shifts[0].reports, []);
    assert.equal(result.writeBlocked, true);
    assert.match(result.notice, /1 saved shift was unreadable.*copy was kept/);
    assert.equal(storage.getItem(RECOVERY_KEY), raw);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(log.mock.callCount(), 1);
});

test("does not overwrite unreadable data when its recovery copy also fails", (t) => {
    const log = t.mock.method(console, "error", () => {});
    const raw = "{invalid json";
    const { storage, load } = setup(raw);
    const original = storage.setItem;
    storage.setItem = function (key, value) {
        if (key === RECOVERY_KEY) throw new Error("Storage unavailable");
        original.call(this, key, value);
    };
    const result = load();
    assert.deepEqual(result.shifts, []);
    assert.equal(result.writeBlocked, true);
    assert.match(result.notice, /could not be read/);
    assert.doesNotMatch(result.notice, /copy was kept/);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(log.mock.callCount(), 2);
});

test("protects unsafe numbers in raw and normalized records from migration", () => {
    for (const raw of [
        '[{"id":-0,"date":"2026-10-20","isIncomplete":true,"reports":[],"extra":1e400}]',
        '[{"id":1,"date":"2026-10-20","isIncomplete":true,"foodSales":"-0"}]',
    ]) {
        const { storage, load } = setup(raw);
        const result = load();
        assert.equal(result.writeBlocked, true);
        assert.equal(result.hasUnsafeNumbers, true);
        assert.match(result.notice, /cannot be safely preserved/);
        assert.equal(storage.getItem(STORAGE_KEY), raw);
        assert.equal(storage.getItem(BACKUP_KEY), null);
    }
});

test("preserves earlier migration backups and writes the normalized shifts", () => {
    const raw = '[{"id":1,"date":"2026-10-20","isIncomplete":true}]';
    const { storage, load } = setup(raw);
    storage.setItem(BACKUP_KEY, "older backup");
    const result = load();
    assert.equal(result.writeBlocked, false);
    assert.equal(storage.getItem(BACKUP_KEY), "older backup");
    assert.equal(storage.getItem(`${BACKUP_KEY}-2`), raw);
    const [saved] = JSON.parse(storage.getItem(STORAGE_KEY));
    assert.equal(saved.id, 1);
    assert.equal(saved.reports[0].coverage, "whole");
    assert.deepEqual(saved.notes, []);
});

test("retains original shifts when either migration backup or converted write fails", (t) => {
    const log = t.mock.method(console, "error", () => {});
    for (const failedKey of [BACKUP_KEY, STORAGE_KEY]) {
        const raw = '[{"id":1,"date":"2026-10-20","isIncomplete":true}]';
        const { storage, load } = setup(raw);
        const original = storage.setItem;
        storage.setItem = function (key, value) {
            if (key === failedKey) throw new Error("Storage unavailable");
            original.call(this, key, value);
        };
        const result = load();
        assert.equal(result.writeBlocked, true);
        assert.match(result.notice, /could not be saved/);
        assert.equal(storage.getItem(STORAGE_KEY), raw);
        assert.equal(storage.getItem(BACKUP_KEY), failedKey === BACKUP_KEY ? null : raw);
    }
    assert.equal(log.mock.callCount(), 2);
});

test("migrates real legacy reports without losing coverage, zeroes, notes, or unknown shift fields", () => {
    const raw = JSON.stringify([{
        id: 21.5, date: "2026-10-20", mealPeriod: "Double", job: "Server",
        clockIn: "10:00", clockOut: "22:00", notes: ["  note  ", ""], extra: { historical: true },
        reports: { lunch: { foodSales: 0 }, dinner: { foodSales: 50 }, whole: { foodSales: 100 } },
    }]);
    const { storage, load } = setup(raw);
    const result = load();
    assert.equal(result.writeBlocked, false);
    assert.equal(storage.getItem(BACKUP_KEY), raw);
    const shift = result.shifts[0];
    assert.equal(shift.id, 21.5);
    assert.deepEqual(shift.reports.map(report => report.coverage), ["part", "part", "reference"]);
    assert.equal(shift.reports[0].foodSales, 0);
    assert.equal(shift.foodSales, 50);
    assert.deepEqual(shift.notes, ["note"]);
    assert.deepEqual(shift.extra, { historical: true });
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), result.shifts);
});

test("keeps an empty report list distinct from a zero-valued report", () => {
    const base = { date: "2026-10-20", isIncomplete: true };
    const empty = normalizeImportedShift({ ...base, id: 1, reports: [] }, 0);
    const zero = normalizeImportedShift({
        ...base, id: 2,
        reports: [{ id: "generic-1", label: "Dinner", coverage: "whole", foodSales: 0, noTips: true }],
    }, 1);
    assert.deepEqual(empty.reports, []);
    assert.equal(empty.noReport, true);
    assert.equal(zero.reports[0].foodSales, 0);
    assert.equal(zero.reports[0].noTips, true);
    assert.equal(zero.noTips, true);
    assert.equal(Object.hasOwn(zero, "noReport"), false);
});

test("rejects malformed periods and conflicting flexible reports", () => {
    const base = { id: 1, date: "2026-10-20", isIncomplete: true };
    assert.throws(() => normalizeImportedShift({ ...base, workedPeriods: ["Lunch", ""] }, 0), /invalid worked periods/);
    assert.throws(() => normalizeImportedShift({
        ...base,
        reports: [
            { id: "generic-1", label: "First", coverage: "whole" },
            { id: "generic-2", label: "Second", coverage: "whole" },
        ],
    }, 0), /multiple whole-shift reports/);
    assert.throws(() => normalizeImportedShift({
        ...base,
        reports: [
            { id: "generic-1", label: "First", coverage: "part" },
            { id: "generic-1", label: "Second", coverage: "part" },
        ],
    }, 0), /invalid flexible report data/);
});

test("deduplicates numeric IDs and retries when a generated ID collides", (t) => {
    t.mock.method(Date, "now", () => 100);
    let calls = 0;
    t.mock.method(Math, "random", () => calls++ === 0 ? 0 : 0.5);
    const raw = JSON.stringify([
        { id: 100, date: "2026-10-20", isIncomplete: true, reports: [] },
        { id: 100, date: "2026-10-21", isIncomplete: true, reports: [] },
    ]);
    const { load } = setup(raw);
    const result = load();
    assert.deepEqual(result.shifts.map(shift => shift.id), [100, 100.5]);
    assert.equal(calls, 2);
    assert.equal(result.writeBlocked, false);
});
