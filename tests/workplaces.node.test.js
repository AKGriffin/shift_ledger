import assert from "node:assert/strict";
import { describe, test } from "node:test";
import "../assets/js/workplaces.js";
import { sampleData, sampleDataWithTemplate } from "./workplace-fixtures.js";

const { Workplaces } = globalThis;

describe("Workplaces data module", () => {
    test("validates names, including duplicates among active siblings", () => {
        const data = sampleData();
        assert.strictEqual(Workplaces.validateName("  ", data.workplaces, "workplace"), "Enter a name.");
        assert.ok(Workplaces.validateName("bistro", data.workplaces, "workplace").includes("already have"));
        assert.strictEqual(Workplaces.validateName("Bistro", data.workplaces, "workplace", "wp-1"), "");
        assert.ok(Workplaces.validateName("x".repeat(61), data.workplaces, "workplace").includes("60"));
    });

    test("normalizes workplace label suggestions and validates edits", () => {
        const data = sampleData();
        data.workplaces[0].labelSuggestions = ["  Brunch  ", "brunch", "", "Late   Night"];
        assert.deepStrictEqual(Workplaces.normalizeData(data).workplaces[0].labelSuggestions, ["Brunch", "Late Night"]);
        assert.strictEqual(Workplaces.normalizeData(sampleData()).workplaces[0].labelSuggestions, undefined);
        assert.deepStrictEqual(Workplaces.parseLabelSuggestions("Brunch, brunch\nOvernight").labels, ["Brunch", "Overnight"]);
        assert.ok(Workplaces.parseLabelSuggestions("x".repeat(61)).error.includes("60 characters"));
        assert.deepStrictEqual(Workplaces.setLabelSuggestions(data, "wp-1", ["  Event ", "event", "Catering"]).item.labelSuggestions, ["Event", "Catering"]);
        assert.ok(Workplaces.setLabelSuggestions(data, "wp-1", ["x".repeat(61)]).error.includes("60 characters"));
        assert.ok(Workplaces.setLabelSuggestions(data, "missing", []).error.includes("no longer exists"));
        assert.throws(() => Workplaces.normalizeData({
            ...sampleData(),
            workplaces: [{ ...sampleData().workplaces[0], labelSuggestions: "Brunch" }],
        }), /Shift label suggestions/);
    });

    test("maps the legacy report switch to capabilities and survives normalization", () => {
        const data = sampleData();
        Workplaces.setTracksReports(data, "r-1", false);
        assert.strictEqual(data.workplaces[0].roles[0].tracksSales, false);
        assert.strictEqual(data.workplaces[0].roles[0].receivesTips, false);
        assert.strictEqual(data.workplaces[0].roles[0].tipsOut, false);
        assert.strictEqual(data.workplaces[0].roles[0].receivesTipOut, false);
        assert.strictEqual(Workplaces.normalizeData(data).workplaces[0].roles[0].tracksSales, false);
        Workplaces.setTracksReports(data, "r-1", true);
        assert.strictEqual(data.workplaces[0].roles[0].tracksSales, undefined);
        assert.strictEqual(data.workplaces[0].roles[0].receivesTips, undefined);
        assert.ok(Workplaces.setTracksReports(data, "nope", false).error);
    });

    test("stores independent capabilities while migrating legacy no-report roles", () => {
        const data = sampleData();
        const saved = Workplaces.setRoleCapabilities(data, "r-1", {
            tracksSales: false,
            receivesTips: true,
            tipsOut: false,
            receivesTipOut: true,
        });
        assert.strictEqual(saved.item.tracksSales, false);
        assert.strictEqual(saved.item.receivesTips, undefined);
        assert.strictEqual(saved.item.tipsOut, false);
        assert.deepStrictEqual(Workplaces.getRoleCapabilities(saved.item), {
            tracksSales: false,
            receivesTips: true,
            tipsOut: false,
            receivesTipOut: true,
        });

        const legacy = { ...sampleData().workplaces[0].roles[0], tracksReports: false };
        assert.deepStrictEqual(Workplaces.getRoleCapabilities(legacy), {
            tracksSales: false,
            receivesTips: false,
            tipsOut: false,
            receivesTipOut: false,
        });
        assert.strictEqual(Workplaces.normalizeData({
            ...sampleData(),
            workplaces: [{ ...sampleData().workplaces[0], roles: [legacy] }],
        }).workplaces[0].roles[0].tracksSales, false);
        assert.ok(Workplaces.setRoleCapabilities(data, "r-1", {}).error.includes("not valid"));
        assert.throws(() => Workplaces.normalizeData({
            ...sampleData(),
            workplaces: [{
                ...sampleData().workplaces[0],
                roles: [{ id: "bad-role", name: "Bad role", tracksSales: "false" }],
            }],
        }), /capability/);
    });

    test("stores optional hourly wages and validates restored values", () => {
        const data = sampleData();
        assert.strictEqual(Workplaces.setHourlyWage(data, "r-1", "18.75").item.hourlyWage, 18.75);
        assert.strictEqual(Workplaces.normalizeData(data).workplaces[0].roles[0].hourlyWage, 18.75);
        assert.strictEqual(Workplaces.setHourlyWage(data, "r-1", "").item.hourlyWage, undefined);
        assert.ok(Workplaces.setHourlyWage(data, "r-1", "-1").error.includes("non-negative"));
        assert.ok(Workplaces.setHourlyWage(data, "missing", 20).error.includes("no longer exists"));
        assert.throws(() => Workplaces.normalizeData({
            ...sampleData(),
            workplaces: [{
                ...sampleData().workplaces[0],
                roles: [{ id: "r-1", name: "Server", hourlyWage: -5 }],
            }],
        }), /hourly wage/);
    });

    test("adds, renames, archives and deletes", () => {
        const data = sampleData();
        const role = Workplaces.addRole(data, "wp-1", "Host").item;
        assert.ok(Workplaces.addRole(data, "wp-1", "server").error);
        assert.strictEqual(Workplaces.rename(data, "role", role.id, "Expo").item.name, "Expo");
        assert.strictEqual(Workplaces.setArchived(data, "role", role.id, true).item.archived, true);
        assert.strictEqual(Workplaces.remove(data, "role", role.id, []).error, undefined);
        assert.strictEqual(data.workplaces[0].roles.length, 2);
    });

    test("blocks deleting items that saved shifts use", () => {
        const data = sampleData();
        const shifts = [{ workplaceId: "wp-1", roleId: "r-1" }];
        assert.ok(Workplaces.remove(data, "role", "r-1", shifts).error.includes("archived"));
        assert.ok(Workplaces.remove(data, "workplace", "wp-1", shifts).error.includes("archived"));
        assert.strictEqual(Workplaces.remove(data, "role", "r-2", shifts).error, undefined);
    });

    test("blocks unarchiving into a name conflict", () => {
        const data = sampleData();
        Workplaces.setArchived(data, "role", "r-1", true);
        Workplaces.addRole(data, "wp-1", "Server");
        assert.ok(Workplaces.setArchived(data, "role", "r-1", false).error.includes("Rename"));
    });

    test("parses role names and finds distinct jobs", () => {
        assert.deepStrictEqual(Workplaces.parseRoleNames("Server, bartender,\nserver,  ").names, ["Server", "bartender"]);
        assert.ok(Workplaces.parseRoleNames("x".repeat(61)).error);
        const jobs = Workplaces.distinctJobs([{ job: "Server" }, { job: "server " }, { job: "Host" }]);
        assert.deepStrictEqual(jobs, ["Server", "Host"]);
    });

    test("links only shifts whose job matches a role and keeps the job", () => {
        const data = sampleData();
        const shifts = [{ job: "server" }, { job: "Host" }];
        const { shifts: linked, changed } = Workplaces.linkShifts(shifts, data.workplaces[0]);
        assert.strictEqual(changed, 1);
        assert.strictEqual(linked[0].roleId, "r-1");
        assert.strictEqual(linked[0].workplaceId, "wp-1");
        assert.strictEqual(linked[0].job, "server");
        assert.strictEqual(linked[1].roleId, undefined);
    });

    test("rejects invalid stored data", () => {
        const bad = sampleData();
        bad.workplaces.push({ ...bad.workplaces[0] });
        assert.throws(() => Workplaces.normalizeData(bad));
    });

    test("saves templates and pay periods with validation", () => {
        const data = sampleData();
        assert.strictEqual(Workplaces.setTemplate(data, "r-1", {
            mealPeriod: "Lunch",
            clockIn: "10:00",
            clockOut: "15:00",
        }).item.template.mealPeriod, "Lunch");
        assert.strictEqual(data.workplaces[0].roles[0].template.useTimes, true);
        assert.strictEqual(data.workplaces[0].roles[0].template.useBreak, undefined);
        assert.deepStrictEqual(Workplaces.setTemplate(data, "r-1", {
            useTimes: true,
            useBreak: true,
            clockIn: "",
            clockOut: "",
        }).item.template, { useTimes: true, useBreak: true });
        assert.strictEqual(Workplaces.setTemplate(data, "r-1", {
            useTimes: false,
            useBreak: false,
            clockIn: "10:00",
            clockOut: "15:00",
            breakStart: "12:00",
            breakEnd: "12:30",
        }).item.template, undefined);
        assert.ok(Workplaces.setTemplate(data, "r-1", { breakStart: "12:00" }).error.includes("both break times"));
        assert.ok(Workplaces.setTemplate(data, "r-1", { useTimes: "true" }).error.includes("default time"));
        assert.deepStrictEqual(Workplaces.setPayPeriod(data, "wp-1", { type: "weekly", startDay: "monday" }).item.payPeriod, { type: "weekly", startDay: "monday" });
        assert.deepStrictEqual(Workplaces.setPayPeriod(data, "wp-1", {
            type: "biweekly",
            startDay: "friday",
            anchorDate: "2026-10-16",
        }).item.payPeriod, { type: "biweekly", startDay: "friday", anchorDate: "2026-10-16" });
        assert.ok(Workplaces.setPayPeriod(data, "wp-1", {
            type: "biweekly",
            startDay: "monday",
            anchorDate: "2026-10-16",
        }).error.includes("selected start weekday"));
        assert.ok(Workplaces.setPayPeriod(data, "wp-1", { type: "biweekly", startDay: "monday" }).error.includes("reference date"));
        assert.ok(Workplaces.setPayPeriod(data, "wp-1", { type: "weekly", startDay: "funday" }).error.includes("weekday"));
    });

    test("migrates legacy pay-period anchors and validates workplace dates", () => {
        const data = sampleDataWithTemplate();
        const normalized = Workplaces.normalizeData(data).workplaces[0];
        assert.deepStrictEqual(normalized.payPeriod, { type: "weekly", startDay: "monday" });

        assert.strictEqual(Workplaces.setDates(data, "wp-1", {
            startDate: "2020-03-10",
            endDate: "2026-10-29",
        }).item, data.workplaces[0]);
        const datedWorkplace = Workplaces.normalizeData(data).workplaces[0];
        assert.strictEqual(datedWorkplace.startDate, "2020-03-10");
        assert.strictEqual(datedWorkplace.endDate, "2026-10-29");
        assert.ok(Workplaces.setDates(data, "wp-1", {
            startDate: "2026-10-30",
            endDate: "2026-10-29",
        }).error.includes("on or after"));
        assert.throws(() => Workplaces.normalizeData({
            ...sampleData(),
            workplaces: [{ ...sampleData().workplaces[0], startDate: "2026-02-30", roles: [] }],
        }));
    });

    test("keeps a recovery copy of corrupt data", () => {
        const store = new Map([[Workplaces.STORAGE_KEY, "{nope"]]);
        const storage = {
            getItem: (key) => store.get(key) ?? null,
            setItem: (key, value) => store.set(key, value),
            removeItem: (key) => store.delete(key),
        };
        const originalError = console.error;
        const logged = [];
        console.error = (...args) => logged.push(args);
        let result;
        try {
            result = Workplaces.load(storage);
        } finally {
            console.error = originalError;
        }
        assert.ok(logged.length > 0);
        assert.ok(result.notice.length > 0);
        assert.strictEqual(result.writeBlocked, true);
        assert.deepStrictEqual(result.data.workplaces, []);
        assert.strictEqual(result.data.setupDismissed, true);
        assert.strictEqual(store.get(Workplaces.RECOVERY_KEY), "{nope");
    });

    test("blocks writes when unreadable workplace data cannot be copied", (t) => {
        const log = t.mock.method(console, "error", () => {});
        const store = new Map([[Workplaces.STORAGE_KEY, "{nope"]]);
        const storage = {
            getItem: (key) => store.get(key) ?? null,
            setItem: () => { throw new Error("Storage unavailable"); },
        };
        const result = Workplaces.load(storage);
        assert.strictEqual(result.writeBlocked, true);
        assert.ok(result.notice.includes("disabled"));
        assert.ok(!result.notice.includes("copy of the original"));
        assert.strictEqual(store.get(Workplaces.STORAGE_KEY), "{nope");
        assert.strictEqual(log.mock.callCount(), 2);
    });

    test("distinguishes missing workplaces from inaccessible storage", (t) => {
        assert.strictEqual(Workplaces.load({ getItem: () => null }).writeBlocked, false);
        t.mock.method(console, "error", () => {});
        const result = Workplaces.load({ getItem: () => { throw new Error("Storage unavailable"); } });
        assert.strictEqual(result.exists, true);
        assert.strictEqual(result.writeBlocked, true);
    });
});
