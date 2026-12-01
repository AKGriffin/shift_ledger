export const sampleData = () => ({
    version: 1,
    setupDismissed: true,
    workplaces: [{
        id: "wp-1",
        name: "Bistro",
        archived: false,
        roles: [
            { id: "r-1", name: "Server", archived: false },
            { id: "r-2", name: "Bartender", archived: false },
        ],
    }],
});

export const sampleDataWithTemplate = () => ({
    version: 1,
    setupDismissed: true,
    workplaces: [{
        id: "wp-1",
        name: "Bistro",
        archived: false,
        payPeriod: { type: "weekly", anchorDate: "2026-10-19" },
        roles: [
            {
                id: "r-1",
                name: "Server",
                archived: false,
                template: {
                    mealPeriod: "Dinner",
                    clockIn: "16:00",
                    clockOut: "22:00",
                    breakStart: "19:00",
                    breakEnd: "19:30",
                },
            },
            { id: "r-2", name: "Bartender", archived: false },
        ],
    }],
});
