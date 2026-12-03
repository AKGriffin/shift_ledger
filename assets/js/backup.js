(function exposeShiftBackup(global) {
    function serializeBackup({
        shifts,
        workplaces,
        includeWorkplaces = true,
        exportedAt,
        preserveRawShifts = false,
        rawShifts,
    }) {
        const backup = {
            format: "shift-ledger-backup",
            version: 2,
            exportedAt,
            shifts,
            ...(includeWorkplaces ? { workplaces } : {}),
        };
        if (!preserveRawShifts) {
            return JSON.stringify(backup, null, 2);
        }

        try {
            if (typeof rawShifts !== "string" || !Array.isArray(JSON.parse(rawShifts))) {
                throw new Error("Original shift data is no longer available.");
            }
        } catch (error) {
            if (error.message === "Original shift data is no longer available.") throw error;
            throw new Error("Original shift data is no longer available.");
        }
        const workplaceJson = includeWorkplaces
            ? `,\n  "workplaces": ${JSON.stringify(workplaces, null, 2)}`
            : "";
        return `{\n  "format": "shift-ledger-backup",\n  "version": 2,\n  "exportedAt": ${JSON.stringify(exportedAt)},\n  "shifts": ${rawShifts}${workplaceJson}\n}`;
    }

    function parseBackup(text, {
        hasUnsafeNumbers,
        normalizeShift,
        dedupeShiftIds,
        createReplaceAction,
        proposeShifts,
        normalizeWorkplaces,
    }) {
        const parsed = JSON.parse(text);
        const records = Array.isArray(parsed) ? parsed : parsed?.shifts;
        if (!Array.isArray(records)) {
            throw new Error("This file is not a Shift Ledger backup.");
        }
        if (hasUnsafeNumbers(records)) {
            throw new Error("This backup contains numbers that cannot be safely preserved. Your existing shifts were not changed.");
        }

        const action = createReplaceAction(dedupeShiftIds(records.map(normalizeShift)));
        const shifts = proposeShifts(action);
        if (hasUnsafeNumbers(shifts)) {
            throw new Error("This backup contains numbers that cannot be safely preserved. Your existing shifts were not changed.");
        }

        let workplaces = null;
        if (!Array.isArray(parsed) && parsed.workplaces !== undefined) {
            try {
                workplaces = normalizeWorkplaces({
                    version: 1,
                    setupDismissed: true,
                    workplaces: parsed.workplaces,
                });
            } catch (error) {
                throw new Error("This backup has invalid workplace data.");
            }
        }
        return { action, shifts, workplaces };
    }

    function restoreBackup({
        shifts,
        workplaces,
        workplacesWriteBlocked,
        storage,
        workplaceStorageKey,
        workplaceRecoveryKey,
        saveWorkplaces,
        persistShifts,
    }) {
        const previousWorkplaces = storage.getItem(workplaceStorageKey);
        if (workplaces && workplacesWriteBlocked && previousWorkplaces !== null) {
            try {
                if (storage.getItem(workplaceRecoveryKey) !== previousWorkplaces) {
                    storage.setItem(workplaceRecoveryKey, previousWorkplaces);
                }
            } catch (error) {
                console.error("Unable to preserve unreadable workplace data before restore:", error);
                throw new Error("Unable to restore: the original workplace data could not be preserved. Your existing data was not changed.");
            }
        }

        let workplaceWriteAttempted = false;
        try {
            if (workplaces) {
                workplaceWriteAttempted = true;
                saveWorkplaces(storage, workplaces);
            }
            persistShifts(shifts);
        } catch (error) {
            console.error("Unable to store restored shifts:", error);
            let rollbackFailed = false;
            try {
                if (workplaceWriteAttempted) {
                    if (previousWorkplaces === null) {
                        storage.removeItem(workplaceStorageKey);
                    } else {
                        storage.setItem(workplaceStorageKey, previousWorkplaces);
                    }
                }
            } catch (rollbackError) {
                console.error("Unable to roll back workplaces:", rollbackError);
                rollbackFailed = true;
            }
            const restoreError = new Error(rollbackFailed
                ? "Unable to restore. Your existing shifts were not changed, but workplaces may have changed because rollback failed. Workplace changes are disabled; reload or restore a compatible backup."
                : "Unable to restore: browser storage is full or unavailable. Your existing shifts were not changed.");
            restoreError.workplacesWriteBlocked = workplacesWriteBlocked || rollbackFailed;
            throw restoreError;
        }
        return { workplacesWriteBlocked: workplaces ? false : workplacesWriteBlocked };
    }

    global.ShiftBackup = Object.freeze({ serializeBackup, parseBackup, restoreBackup });
})(globalThis);
