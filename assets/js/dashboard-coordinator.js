/**
 * Dashboard Coordinator
 *
 * Manages dashboard rendering orchestration, including:
 * - Dashboard totals calculation (shifts, hours, sales, tips)
 * - Recent shifts compilation and formatting
 * - Period summary calculations (week/month)
 * - Preference visibility application
 *
 * This module has no DOM dependencies. It notifies the caller
 * via callbacks when rendering is needed.
 *
 * Usage:
 *   const coordinator = window.DashboardCoordinator.create({
 *       getSettings: () => {...},
 *       getShifts: () => [...],
 *       onDashboardUpdate: (data) => {...},
 *       onPeriodUpdate: (data) => {...},
 *       onPreferencesApplied: (prefs) => {...},
 *   });
 *   coordinator.renderDashboard();
 */

window.DashboardCoordinator = (() => {
    const DASHBOARD_STATS = ["shifts", "hours", "sales", "tips"];
    const PERIODS = { week: "week", month: "month" };

    class DashboardCoordinator {
        constructor(options) {
            this.getSettings = options.getSettings;
            this.getShifts = options.getShifts;
            this.onDashboardUpdate = options.onDashboardUpdate;
            this.onPeriodUpdate = options.onPeriodUpdate;
            this.onPreferencesApplied = options.onPreferencesApplied;
        }

        /**
         * Render complete dashboard:
         * - Apply preferences
         * - Calculate and emit dashboard totals
         * - Calculate and emit period summaries
         * - Return data for caller
         */
        renderDashboard() {
            const preferences = this.getPreferencesToApply();
            if (this.onPreferencesApplied) {
                this.onPreferencesApplied(preferences);
            }

            const shifts = this.getShifts();
            const totals = window.DashboardSummary.summarizeShifts(shifts);
            const recent = this.getRecentShifts(shifts);

            const dashboardData = {
                totals,
                recent,
            };

            if (this.onDashboardUpdate) {
                this.onDashboardUpdate(dashboardData);
            }

            this.renderPeriodSummaries();

            return dashboardData;
        }

        /**
         * Render period summaries (week and month)
         */
        renderPeriodSummaries() {
            const settings = this.getSettings();
            const shifts = this.getShifts();
            const { week, month } = window.DashboardSummary.getPeriodRanges(
                new Date(),
                settings.weekStartsOn,
            );

            const weekTotals = window.DashboardSummary.summarizeShifts(shifts, week);
            const monthTotals = window.DashboardSummary.summarizeShifts(shifts, month);

            const weekLabel = settings.weekStartsOn === "sunday"
                ? "Sunday to Saturday"
                : "Monday to Sunday";

            const periodData = {
                week: {
                    label: weekLabel,
                    from: week.from,
                    to: week.to,
                    totals: weekTotals,
                },
                month: {
                    from: month.from,
                    to: month.to,
                    totals: monthTotals,
                },
            };

            if (this.onPeriodUpdate) {
                this.onPeriodUpdate(periodData);
            }

            return periodData;
        }

        /**
         * Apply dashboard preferences to determine visibility
         */
        applyPreferences() {
            const preferences = this.getPreferencesToApply();
            if (this.onPreferencesApplied) {
                this.onPreferencesApplied(preferences);
            }
            return preferences;
        }

        /**
         * Get dashboard data without rendering
         * (useful for testing or external use)
         */
        getState() {
            const settings = this.getSettings();
            const shifts = this.getShifts();
            const totals = window.DashboardSummary.summarizeShifts(shifts);
            const recent = this.getRecentShifts(shifts);
            const { week, month } = window.DashboardSummary.getPeriodRanges(
                new Date(),
                settings.weekStartsOn,
            );
            const weekTotals = window.DashboardSummary.summarizeShifts(shifts, week);
            const monthTotals = window.DashboardSummary.summarizeShifts(shifts, month);

            return {
                totals,
                recent,
                periods: {
                    week: { from: week.from, to: week.to, totals: weekTotals },
                    month: { from: month.from, to: month.to, totals: monthTotals },
                },
                preferences: this.getPreferencesToApply(),
            };
        }

        // ========== Internal Helpers ==========

        /**
         * Get last 3 non-incomplete shifts, sorted by date descending
         */
        getRecentShifts(shifts) {
            return shifts
                .filter((shift) => !shift.isIncomplete)
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 3);
        }

        /**
         * Calculate which sections and stats should be visible
         */
        getPreferencesToApply() {
            const settings = this.getSettings();
            const dashboardStats = settings.dashboard?.stats || {};
            const hasSelectedStats = ["shifts", "hours", "sales", "tips"].some(
                (key) => dashboardStats[key],
            );

            return {
                hasSelectedStats,
                visibleSections: this.getVisibleSections(settings, hasSelectedStats),
                visibleStats: this.getVisibleStats(settings),
            };
        }

        /**
         * Get which sections are visible based on settings and stats
         */
        getVisibleSections(settings, hasSelectedStats) {
            const sections = {};
            const dashboardSections = settings.dashboard?.sections || {};
            const sectionNames = ["totals", "periods", "recent"];

            sectionNames.forEach((sectionName) => {
                const isSectionEnabled = dashboardSections[sectionName] !== false;
                const isMetricSection = sectionName === "totals" || sectionName === "periods";
                const shouldHide = isMetricSection && !hasSelectedStats;

                sections[sectionName] = isSectionEnabled && !shouldHide;
            });

            return sections;
        }

        /**
         * Get which individual stats are visible
         */
        getVisibleStats(settings) {
            const stats = {};
            const dashboardStats = settings.dashboard?.stats || {};
            ["shifts", "hours", "sales", "tips"].forEach((statKey) => {
                stats[statKey] = dashboardStats[statKey] === true;
            });
            return stats;
        }
    }

    return {
        /**
         * Factory function to create a new DashboardCoordinator
         *
         * @param {Object} options Configuration object
         * @param {Function} options.getSettings - Returns current settings
         * @param {Function} options.getShifts - Returns current shifts array
         * @param {Function} options.onDashboardUpdate - Callback when dashboard data changes
         *                                              Receives: { totals, recent }
         * @param {Function} options.onPeriodUpdate - Callback when period data changes
         *                                           Receives: { week, month }
         * @param {Function} options.onPreferencesApplied - Callback when preferences change
         *                                                 Receives: { visibleSections, visibleStats, hasSelectedStats }
         * @returns {DashboardCoordinator} Coordinator instance
         */
        create(options) {
            return new DashboardCoordinator(options);
        },
    };
})();
