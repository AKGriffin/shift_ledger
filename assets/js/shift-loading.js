(function exposeShiftLoading(global) {
    const STORAGE_KEY = "shift-ledger-shifts-v1";
    const RECOVERY_KEY = `${STORAGE_KEY}-recovery`;
    const PRE_FLEXIBLE_REPORTS_KEY = `${STORAGE_KEY}-pre-flexible-reports`;
    const UNSAFE_NOTICE = "Saved shifts contain numbers that cannot be safely preserved. Saving is disabled to protect the original data. Export a backup or restore a compatible one.";

    function hasUnsafeJsonNumbers(value) {
        const pending = [value];
        while (pending.length) {
            const current = pending.pop();
            if (typeof current === "number" && (!Number.isFinite(current) || Object.is(current, -0))) {
                return true;
            }
            if (current && typeof current === "object") {
                for (const child of Object.values(current)) pending.push(child);
            }
        }
        return false;
    }

    function loadShifts({
        storage, shiftStorage, normalizeShift, dedupeShiftIds,
        writeBlocked = false, hasUnsafeNumbers = false, notice = "",
    }) {
        const result = (shifts) => ({ shifts, writeBlocked, hasUnsafeNumbers, notice });
        const preserveRecovery = (raw) => {
            try {
                storage.setItem(RECOVERY_KEY, raw);
                return true;
            } catch (error) {
                console.error("Unable to preserve unreadable shift data:", error);
                return false;
            }
        };
        let raw = null;
        try {
            raw = storage.getItem(STORAGE_KEY);
            if (!raw) return result([]);

            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
                throw new Error("Stored shifts are not a list.");
            }

            hasUnsafeNumbers = hasUnsafeJsonNumbers(parsed);
            if (hasUnsafeNumbers) {
                writeBlocked = true;
                notice = UNSAFE_NOTICE;
            }
            const valid = [];
            parsed.forEach((record, index) => {
                try {
                    valid.push(normalizeShift(record, index));
                } catch (error) {
                    console.error("Skipping invalid stored shift:", error);
                }
            });
            const skipped = parsed.length - valid.length;
            if (skipped > 0) {
                const kept = !hasUnsafeNumbers && preserveRecovery(raw);
                writeBlocked = true;
                const skippedNotice = `${skipped} saved ${skipped === 1 ? "shift was" : "shifts were"} unreadable and skipped. Saving is disabled to protect the original data.${kept ? " A copy was kept in this browser." : ""}`;
                notice = notice ? `${notice} ${skippedNotice}` : skippedNotice;
            }
            const shifts = dedupeShiftIds(valid);
            if (!hasUnsafeNumbers && hasUnsafeJsonNumbers(shifts)) {
                hasUnsafeNumbers = true;
                writeBlocked = true;
                notice = notice ? `${notice} ${UNSAFE_NOTICE}` : UNSAFE_NOTICE;
            }
            const needsMigration = parsed.some((record) => record && typeof record === "object"
                && !Array.isArray(record.reports));
            if (needsMigration && skipped === 0 && !writeBlocked) {
                try {
                    let backupKey = PRE_FLEXIBLE_REPORTS_KEY;
                    let suffix = 2;
                    while (storage.getItem(backupKey) !== null && storage.getItem(backupKey) !== raw) {
                        backupKey = `${PRE_FLEXIBLE_REPORTS_KEY}-${suffix++}`;
                    }
                    if (storage.getItem(backupKey) === null) {
                        storage.setItem(backupKey, raw);
                    }
                    shiftStorage.write(STORAGE_KEY, shifts);
                } catch (error) {
                    console.error("Unable to save converted reports:", error);
                    writeBlocked = true;
                    notice = "Reports were converted for this session, but could not be saved. Saving is disabled to protect your original data.";
                }
            }
            return result(shifts);
        } catch (error) {
            console.error("Unable to read stored shifts:", error);
            writeBlocked = true;
            const kept = raw ? preserveRecovery(raw) : false;
            notice = `Saved shifts could not be read. Saving is disabled to protect the original data.${kept ? " A copy was kept in this browser." : ""}`;
            return result([]);
        }
    }

    global.ShiftLoading = Object.freeze({ STORAGE_KEY, hasUnsafeJsonNumbers, loadShifts });
})(globalThis);
