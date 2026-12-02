/**
 * Dashboard Coordinator Tests
 *
 * Tests for dashboard rendering orchestration, including:
 * - Dashboard totals calculation
 * - Recent shifts compilation
 * - Period summary calculations
 * - Preference visibility application
 */

import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Setup file path utilities
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Mock DashboardSummary module
globalThis.window = {
    DashboardSummary: {
        summarizeShifts: (shifts, range = null) => {
            const shiftValues = range
                ? shifts.filter((s) => s.date >= range.from && s.date <= range.to)
                : shifts;

            let totalShifts = 0;
            let totalHours = 0;
            let totalSales = 0;
            let totalTips = 0;

            shiftValues.forEach((shift) => {
                if (!shift.isIncomplete) {
                    totalShifts += 1;

                    // Calculate hours from clock in/out
                    if (shift.clockIn && shift.clockOut) {
                        const [inH, inM] = shift.clockIn.split(":").map(Number);
                        const [outH, outM] = shift.clockOut.split(":").map(Number);
                        let hours = outH - inH;
                        let minutes = outM - inM;
                        if (minutes < 0) {
                            hours -= 1;
                            minutes += 60;
                        }
                        totalHours += hours + minutes / 60;
                    }

                    // Sum report data
                    if (Array.isArray(shift.reports)) {
                        shift.reports.forEach((report) => {
                            totalSales += Number(report.sales) || 0;
                            totalTips += (Number(report.ccTips) || 0) + (Number(report.cashTips) || 0);
                        });
                    }
                }
            });

            return {
                shifts: totalShifts,
                hours: Math.round(totalHours * 100) / 100,
                sales: totalSales,
                tips: totalTips,
            };
        },

        getPeriodRanges: (date, weekStartsOn = "sunday") => {
            const d = new Date(date);

            // Calculate week start
            const dayOfWeek = d.getDay();
            const startOffset = weekStartsOn === "sunday" ? dayOfWeek : (dayOfWeek + 6) % 7;
            const weekStart = new Date(d);
            weekStart.setDate(d.getDate() - startOffset);

            // Calculate week end
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);

            // Calculate month start and end
            const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);
            const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0);

            const formatDate = (date) => {
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, "0");
                const day = String(date.getDate()).padStart(2, "0");
                return `${year}-${month}-${day}`;
            };

            return {
                week: {
                    from: formatDate(weekStart),
                    to: formatDate(weekEnd),
                },
                month: {
                    from: formatDate(monthStart),
                    to: formatDate(monthEnd),
                },
            };
        },
    },
};

// Load the dashboard coordinator module
const coordinatorCode = readFileSync(
    join(__dirname, "..", "assets", "js", "dashboard-coordinator.js"),
    "utf-8",
);
eval(coordinatorCode);

test("Dashboard Coordinator - Creation", async (t) => {
    await t.test("creates coordinator with options", () => {
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({}),
            getShifts: () => [],
            onDashboardUpdate: () => {},
            onPeriodUpdate: () => {},
            onPreferencesApplied: () => {},
        });

        assert.ok(coordinator);
        assert.equal(typeof coordinator.renderDashboard, "function");
        assert.equal(typeof coordinator.renderPeriodSummaries, "function");
        assert.equal(typeof coordinator.applyPreferences, "function");
        assert.equal(typeof coordinator.getState, "function");
    });

    await t.test("requires getSettings and getShifts", () => {
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: { sections: {}, stats: {} },
            }),
            getShifts: () => [],
        });

        assert.ok(coordinator);
    });
});

test("Dashboard Coordinator - Dashboard Totals", async (t) => {
    await t.test("calculates totals for empty shifts", () => {
        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [],
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        const result = coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.totals.shifts, 0);
        assert.equal(capturedData.totals.hours, 0);
        assert.equal(capturedData.totals.sales, 0);
        assert.equal(capturedData.totals.tips, 0);
        assert.equal(capturedData.recent.length, 0);
    });

    await t.test("calculates totals for complete shifts", () => {
        const shift1 = {
            id: "s1",
            date: "2024-01-01",
            isIncomplete: false,
            clockIn: "09:00",
            clockOut: "17:00",
            reports: [{
                coverage: "whole",
                sales: 100,
                ccTips: 10,
                cashTips: 5,
            }],
        };

        const shift2 = {
            id: "s2",
            date: "2024-01-02",
            isIncomplete: false,
            clockIn: "10:00",
            clockOut: "18:00",
            reports: [{
                coverage: "whole",
                sales: 150,
                ccTips: 15,
                cashTips: 10,
            }],
        };

        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [shift1, shift2],
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        const result = coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.totals.shifts, 2);
        assert(capturedData.totals.hours > 0);
        assert.equal(capturedData.totals.sales, 250);
        assert.equal(capturedData.totals.tips, 40);
    });

    await t.test("excludes incomplete shifts from totals", () => {
        const complete = {
            id: "c1",
            date: "2024-01-01",
            isIncomplete: false,
            clockIn: "09:00",
            clockOut: "17:00",
            reports: [{
                coverage: "whole",
                sales: 100,
                ccTips: 10,
                cashTips: 5,
            }],
        };

        const incomplete = {
            id: "i1",
            date: "2024-01-02",
            isIncomplete: true,
            workplace: "w1",
        };

        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [complete, incomplete],
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.totals.shifts, 1);
        assert.equal(capturedData.totals.sales, 100);
    });
});

test("Dashboard Coordinator - Recent Shifts", async (t) => {
    await t.test("gets last 3 non-incomplete shifts", () => {
        const shifts = [
            { id: "1", date: "2024-01-01", isIncomplete: false },
            { id: "2", date: "2024-01-02", isIncomplete: false },
            { id: "3", date: "2024-01-03", isIncomplete: false },
            { id: "4", date: "2024-01-04", isIncomplete: false },
            { id: "5", date: "2024-01-05", isIncomplete: false },
        ];

        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => shifts,
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.recent.length, 3);
        assert.equal(capturedData.recent[0].id, "5"); // Most recent
        assert.equal(capturedData.recent[1].id, "4");
        assert.equal(capturedData.recent[2].id, "3");
    });

    await t.test("excludes incomplete shifts from recent", () => {
        const shifts = [
            { id: "1", date: "2024-01-01", isIncomplete: false },
            { id: "2", date: "2024-01-02", isIncomplete: true },
            { id: "3", date: "2024-01-03", isIncomplete: false },
        ];

        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => shifts,
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.recent.length, 2);
        assert.equal(capturedData.recent[0].id, "3");
        assert.equal(capturedData.recent[1].id, "1");
    });

    await t.test("handles fewer than 3 recent shifts", () => {
        const shifts = [
            { id: "1", date: "2024-01-01", isIncomplete: false },
            { id: "2", date: "2024-01-02", isIncomplete: false },
        ];

        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => shifts,
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.recent.length, 2);
    });
});

test("Dashboard Coordinator - Period Summaries", async (t) => {
    await t.test("calculates week summary", () => {
        const shift = {
            id: "1",
            date: "2024-01-01",
            isIncomplete: false,
            clockIn: "09:00",
            clockOut: "17:00",
            reports: [{
                coverage: "whole",
                sales: 100,
                ccTips: 10,
                cashTips: 5,
            }],
        };

        let capturedPeriodData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
                weekStartsOn: "sunday",
            }),
            getShifts: () => [shift],
            onPeriodUpdate: (data) => {
                capturedPeriodData = data;
            },
        });

        coordinator.renderPeriodSummaries();

        assert.ok(capturedPeriodData);
        assert.ok(capturedPeriodData.week);
        assert.ok(capturedPeriodData.month);
        assert.ok(capturedPeriodData.week.from);
        assert.ok(capturedPeriodData.week.to);
        assert.ok(capturedPeriodData.month.from);
        assert.ok(capturedPeriodData.month.to);
    });

    await t.test("includes week label in period data", () => {
        let capturedPeriodData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
                weekStartsOn: "sunday",
            }),
            getShifts: () => [],
            onPeriodUpdate: (data) => {
                capturedPeriodData = data;
            },
        });

        coordinator.renderPeriodSummaries();

        assert.ok(capturedPeriodData);
        assert.equal(capturedPeriodData.week.label, "Sunday to Saturday");
    });

    await t.test("includes monday-based week label", () => {
        let capturedPeriodData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
                weekStartsOn: "monday",
            }),
            getShifts: () => [],
            onPeriodUpdate: (data) => {
                capturedPeriodData = data;
            },
        });

        coordinator.renderPeriodSummaries();

        assert.ok(capturedPeriodData);
        assert.equal(capturedPeriodData.week.label, "Monday to Sunday");
    });
});

test("Dashboard Coordinator - Preferences", async (t) => {
    await t.test("applies dashboard preferences", () => {
        let capturedPrefs = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: false, sales: true, tips: false },
                },
            }),
            getShifts: () => [],
            onPreferencesApplied: (prefs) => {
                capturedPrefs = prefs;
            },
        });

        const prefs = coordinator.applyPreferences();

        assert.ok(capturedPrefs);
        assert.ok(prefs);
        assert.equal(prefs.hasSelectedStats, true);
        assert.ok(prefs.visibleStats.shifts);
        assert.ok(!prefs.visibleStats.hours);
        assert.ok(prefs.visibleStats.sales);
        assert.ok(!prefs.visibleStats.tips);
    });

    await t.test("hides sections when no stats selected", () => {
        let capturedPrefs = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: false, hours: false, sales: false, tips: false },
                },
            }),
            getShifts: () => [],
            onPreferencesApplied: (prefs) => {
                capturedPrefs = prefs;
            },
        });

        const prefs = coordinator.applyPreferences();

        assert.ok(capturedPrefs);
        assert.equal(prefs.hasSelectedStats, false);
        assert.ok(!prefs.visibleSections.totals);
        assert.ok(!prefs.visibleSections.periods);
        assert.ok(prefs.visibleSections.recent);
    });

    await t.test("respects disabled sections", () => {
        let capturedPrefs = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: false, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [],
            onPreferencesApplied: (prefs) => {
                capturedPrefs = prefs;
            },
        });

        const prefs = coordinator.applyPreferences();

        assert.ok(capturedPrefs);
        assert.ok(!prefs.visibleSections.totals);
        assert.ok(prefs.visibleSections.periods);
        assert.ok(prefs.visibleSections.recent);
    });

    await t.test("applies preferences during renderDashboard", () => {
        let capturedPrefs = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: false, sales: true, tips: false },
                },
            }),
            getShifts: () => [],
            onPreferencesApplied: (prefs) => {
                capturedPrefs = prefs;
            },
        });

        coordinator.renderDashboard();

        assert.ok(capturedPrefs);
        assert.equal(capturedPrefs.hasSelectedStats, true);
    });
});

test("Dashboard Coordinator - State Capture", async (t) => {
    await t.test("captures complete state", () => {
        const shift = {
            id: "1",
            date: "2024-01-01",
            isIncomplete: false,
            clockIn: "09:00",
            clockOut: "17:00",
            reports: [{
                coverage: "whole",
                sales: 100,
                ccTips: 10,
                cashTips: 5,
            }],
        };

        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
                weekStartsOn: "sunday",
            }),
            getShifts: () => [shift],
        });

        const state = coordinator.getState();

        assert.ok(state);
        assert.ok(state.totals);
        assert.ok(state.recent);
        assert.ok(state.periods);
        assert.ok(state.preferences);
        assert.equal(state.totals.shifts, 1);
        assert.equal(state.recent.length, 1);
    });

    await t.test("state captures period ranges", () => {
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
                weekStartsOn: "sunday",
            }),
            getShifts: () => [],
        });

        const state = coordinator.getState();

        assert.ok(state.periods.week);
        assert.ok(state.periods.week.from);
        assert.ok(state.periods.week.to);
        assert.ok(state.periods.month.from);
        assert.ok(state.periods.month.to);
    });
});

test("Dashboard Coordinator - Full Rendering Cycle", async (t) => {
    await t.test("renders complete dashboard with all callbacks", () => {
        const shift = {
            id: "1",
            date: "2024-01-01",
            isIncomplete: false,
            clockIn: "09:00",
            clockOut: "17:00",
            reports: [{
                coverage: "whole",
                sales: 100,
                ccTips: 10,
                cashTips: 5,
            }],
        };

        let dashboardCalled = false;
        let periodCalled = false;
        let prefsCalled = false;

        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
                weekStartsOn: "sunday",
            }),
            getShifts: () => [shift],
            onDashboardUpdate: () => {
                dashboardCalled = true;
            },
            onPeriodUpdate: () => {
                periodCalled = true;
            },
            onPreferencesApplied: () => {
                prefsCalled = true;
            },
        });

        coordinator.renderDashboard();

        assert.ok(dashboardCalled);
        assert.ok(periodCalled);
        assert.ok(prefsCalled);
    });

    await t.test("handles multiple renders correctly", () => {
        let renderCount = 0;

        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [],
            onDashboardUpdate: () => {
                renderCount++;
            },
        });

        coordinator.renderDashboard();
        coordinator.renderDashboard();
        coordinator.renderDashboard();

        assert.equal(renderCount, 3);
    });
});

test("Dashboard Coordinator - Edge Cases", async (t) => {
    await t.test("handles optional callbacks", () => {
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [],
        });

        assert.doesNotThrow(() => {
            coordinator.renderDashboard();
            coordinator.renderPeriodSummaries();
            coordinator.applyPreferences();
        });
    });

    await t.test("handles missing dashboard sections in settings", () => {
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => [],
        });

        assert.doesNotThrow(() => {
            const prefs = coordinator.applyPreferences();
            assert.ok(prefs);
        });
    });

    await t.test("handles missing dashboard stats in settings", () => {
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                },
            }),
            getShifts: () => [],
        });

        assert.doesNotThrow(() => {
            const prefs = coordinator.applyPreferences();
            assert.ok(prefs);
        });
    });

    await t.test("handles all shifts being incomplete", () => {
        const shifts = [
            { id: "1", date: "2024-01-01", isIncomplete: true },
            { id: "2", date: "2024-01-02", isIncomplete: true },
        ];

        let capturedData = null;
        const coordinator = window.DashboardCoordinator.create({
            getSettings: () => ({
                dashboard: {
                    sections: { totals: true, periods: true, recent: true },
                    stats: { shifts: true, hours: true, sales: true, tips: true },
                },
            }),
            getShifts: () => shifts,
            onDashboardUpdate: (data) => {
                capturedData = data;
            },
        });

        coordinator.renderDashboard();

        assert.ok(capturedData);
        assert.equal(capturedData.recent.length, 0);
    });
});
