import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/settings.js";

const { STORAGE_KEY, load, normalizeSettings, save } = globalThis.AppSettings;

test("migrates legacy themes and preserves valid current choices", () => {
    const legacy = normalizeSettings({ theme: "neo-brutalist", weekStartsOn: "sunday", currency: "CAD" });
    assert.equal(legacy.visualStyle, "neo-brutalist");
    assert.equal(legacy.colorMode, "light");
    assert.equal(legacy.weekStartsOn, "sunday");
    assert.equal(legacy.currency, "CAD");
    const current = normalizeSettings({
        theme: "dark", visualStyle: "material", colorMode: "system",
        dashboard: { sections: { recent: false }, stats: { tips: false } },
    });
    assert.equal(current.visualStyle, "material");
    assert.equal(current.colorMode, "system");
    assert.equal(current.dashboard.sections.recent, false);
    assert.equal(current.dashboard.stats.tips, false);
    assert.equal(current.dashboard.stats.sales, true);
});

test("defaults invalid options and returns independent dashboard values", () => {
    const first = normalizeSettings({
        visualStyle: "invalid", colorMode: "invalid", weekStartsOn: "invalid",
        currency: "invalid", zeroDetails: "invalid", dashboard: { sections: { totals: "false" } },
    });
    const second = normalizeSettings(null);
    assert.deepEqual(first, second);
    first.dashboard.sections.totals = false;
    assert.equal(second.dashboard.sections.totals, true);
});

test("logs unreadable settings and leaves the saved bytes untouched", (t) => {
    const errorLog = t.mock.method(console, "error", () => {});
    const raw = "{invalid json";
    let writes = 0;
    const storage = {
        getItem: () => raw,
        setItem: () => { writes++; },
    };
    const settings = load(storage);
    assert.equal(settings.visualStyle, "minimalist");
    assert.equal(writes, 0);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(errorLog.mock.callCount(), 1);
});

test("writes normalized settings and propagates storage failures", () => {
    let raw = null;
    const storage = {
        getItem: () => raw,
        setItem: (key, value) => { assert.equal(key, STORAGE_KEY); raw = value; },
    };
    const settings = normalizeSettings({ currency: "GBP", dashboard: { stats: { tips: false } } });
    save(storage, settings);
    assert.deepEqual(load(storage), settings);
    const before = raw;
    storage.setItem = () => { throw new Error("Storage unavailable"); };
    assert.throws(() => save(storage, settings), /Storage unavailable/);
    assert.equal(raw, before);
});
