(function exposeAppData(global) {
    function createSettingsRepository(storage) {
        let current = global.AppSettings.load(storage);
        return Object.freeze({
            get data() {
                return current;
            },
            save(next) {
                global.AppSettings.save(storage, next);
                current = next;
                return current;
            },
        });
    }

    function createWorkplaceRepository(storage) {
        const loadResult = global.Workplaces.load(storage);
        let current = loadResult.data;
        let writeBlocked = loadResult.writeBlocked;
        return Object.freeze({
            loadResult,
            get data() {
                return current;
            },
            get writeBlocked() {
                return writeBlocked;
            },
            save(next) {
                if (writeBlocked) {
                    throw new Error("Workplace changes are disabled to protect saved data.");
                }
                global.Workplaces.save(storage, next);
                current = next;
                return current;
            },
            publishRestored(next) {
                current = next;
                writeBlocked = false;
                return current;
            },
            setWriteBlocked(blocked) {
                writeBlocked = Boolean(blocked);
            },
        });
    }

    global.AppData = Object.freeze({ createSettingsRepository, createWorkplaceRepository });
})(globalThis);
