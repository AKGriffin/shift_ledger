(function exposeSettings(global) {
    const STORAGE_KEY = "shift-ledger-settings-v1";

    function defaultSettings() {
        return {
            visualStyle: "minimalist",
            colorMode: "system",
            weekStartsOn: "monday",
            currency: "USD",
            zeroDetails: "hide",
            dashboard: {
                sections: { totals: true, periods: true, recent: true },
                stats: { shifts: true, hours: true, sales: true, tips: true },
            },
        };
    }

    function normalizeSettings(stored) {
        const defaults = defaultSettings();
        if (!stored || typeof stored !== "object") {
            return defaults;
        }

        const availableStyles = [
            "minimalist", "material", "neo-brutalist", "cyberpunk",
            "glassmorphism", "skeuomorphic", "high-contrast",
        ];
        const legacyTheme = ["system", "light", "dark", ...availableStyles].includes(stored.theme)
            ? stored.theme
            : null;
        const legacyStyle = legacyTheme && availableStyles.includes(legacyTheme) && legacyTheme !== "minimalist"
            ? legacyTheme
            : "minimalist";
        const legacyMode = legacyTheme === "light" || legacyTheme === "dark"
            ? legacyTheme
            : legacyTheme === "system" ? "system"
                : legacyTheme ? "light" : defaults.colorMode;

        const storedDashboard = stored.dashboard && typeof stored.dashboard === "object"
            ? stored.dashboard
            : {};
        const storedSections = storedDashboard.sections && typeof storedDashboard.sections === "object"
            ? storedDashboard.sections
            : {};
        const storedStats = storedDashboard.stats && typeof storedDashboard.stats === "object"
            ? storedDashboard.stats
            : {};

        return {
            visualStyle: availableStyles.includes(stored.visualStyle)
                ? stored.visualStyle
                : legacyStyle,
            colorMode: ["system", "light", "dark"].includes(stored.colorMode)
                ? stored.colorMode
                : legacyMode,
            weekStartsOn: ["monday", "sunday"].includes(stored.weekStartsOn)
                ? stored.weekStartsOn
                : defaults.weekStartsOn,
            currency: ["USD", "CAD", "GBP", "EUR"].includes(stored.currency)
                ? stored.currency
                : defaults.currency,
            zeroDetails: ["hide", "show"].includes(stored.zeroDetails)
                ? stored.zeroDetails
                : defaults.zeroDetails,
            dashboard: {
                sections: {
                    totals: typeof storedSections.totals === "boolean" ? storedSections.totals : true,
                    periods: typeof storedSections.periods === "boolean" ? storedSections.periods : true,
                    recent: typeof storedSections.recent === "boolean" ? storedSections.recent : true,
                },
                stats: {
                    shifts: typeof storedStats.shifts === "boolean" ? storedStats.shifts : true,
                    hours: typeof storedStats.hours === "boolean" ? storedStats.hours : true,
                    sales: typeof storedStats.sales === "boolean" ? storedStats.sales : true,
                    tips: typeof storedStats.tips === "boolean" ? storedStats.tips : true,
                },
            },
        };
    }

    function load(storage) {
        try {
            return normalizeSettings(JSON.parse(storage.getItem(STORAGE_KEY)));
        } catch (error) {
            console.error("Unable to read saved settings:", error);
            return defaultSettings();
        }
    }

    function save(storage, settings) {
        storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }

    global.AppSettings = Object.freeze({ STORAGE_KEY, normalizeSettings, load, save });
})(globalThis);
