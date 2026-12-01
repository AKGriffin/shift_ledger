(function exposeShiftRepository(global) {
    const STORAGE_KEY = global.ShiftLoading.STORAGE_KEY;

    function createShiftStore(shifts) {
        const store = new global.ShiftStoreCore.AppStore(
            { shifts },
            global.ShiftDomain.shiftReducer,
            { historyLimit: 0 },
        );
        global.ShiftDomain.validateShiftState(store.getState());
        return store;
    }

    function create({ storage, shiftStorage, normalizeShift, dedupeShiftIds }) {
        let writeBlocked = false;
        let hasUnsafeNumbers = false;
        let notice = "";
        let shiftsOutsideStore = [];
        let store = null;
        let loadResult = null;

        function reload() {
            const loaded = global.ShiftLoading.loadShifts({
                storage,
                shiftStorage,
                normalizeShift,
                dedupeShiftIds,
                writeBlocked,
                hasUnsafeNumbers,
                notice,
            });
            let nextStore = null;
            let nextOutsideStore = loaded.shifts;
            let nextWriteBlocked = loaded.writeBlocked;
            let nextNotice = loaded.notice;
            try {
                nextStore = createShiftStore(nextOutsideStore);
                nextOutsideStore = null;
            } catch (error) {
                if (!nextWriteBlocked) {
                    console.error("Unable to initialize the shift store:", error);
                    nextWriteBlocked = true;
                    nextNotice = `${nextNotice ? `${nextNotice} ` : ""}Saved shifts cannot be safely managed. Saving is disabled to protect the original data. Export a backup or restore a compatible one.`;
                }
            }
            store = nextStore;
            shiftsOutsideStore = nextOutsideStore;
            writeBlocked = nextWriteBlocked;
            hasUnsafeNumbers = loaded.hasUnsafeNumbers;
            notice = nextNotice;
            loadResult = Object.freeze({
                shifts: getShifts(),
                writeBlocked,
                hasUnsafeNumbers,
                notice,
            });
            return loadResult;
        }

        function getShifts() {
            return store ? store.getState().shifts : shiftsOutsideStore;
        }

        function persist(action, write = (shifts) => shiftStorage.write(STORAGE_KEY, shifts)) {
            if (writeBlocked && action.type !== global.ShiftDomain.REPLACE_SHIFTS) {
                throw new Error("Saved shifts cannot be safely managed until a compatible backup is restored.");
            }
            let transaction = null;
            let replacementStore = null;
            if (store) {
                transaction = store.stage(action);
                if (!transaction) throw new Error("The shift action did not change the stored shifts.");
            } else {
                if (action.type !== global.ShiftDomain.REPLACE_SHIFTS) {
                    throw new Error("Saved shifts cannot be safely managed until a compatible backup is restored.");
                }
                const proposed = global.ShiftDomain.shiftReducer({ shifts: getShifts() }, action).shifts;
                replacementStore = createShiftStore(proposed);
            }
            const proposedShifts = transaction ? transaction.nextState.shifts : replacementStore.getState().shifts;
            try {
                write(proposedShifts);
            } catch (error) {
                if (transaction) transaction.abort();
                throw error;
            }
            if (transaction) {
                transaction.commit();
            } else {
                store = replacementStore;
                shiftsOutsideStore = null;
            }
        }

        reload();

        return Object.freeze({
            get loadResult() {
                return loadResult;
            },
            get shifts() {
                return getShifts();
            },
            get store() {
                return store;
            },
            get writeBlocked() {
                return writeBlocked;
            },
            get hasUnsafeNumbers() {
                return hasUnsafeNumbers;
            },
            readRaw() {
                return storage.getItem(STORAGE_KEY);
            },
            reload,
            propose(action) {
                return global.ShiftDomain.shiftReducer({ shifts: getShifts() }, action).shifts;
            },
            persist,
            clearWriteProtection() {
                writeBlocked = false;
                hasUnsafeNumbers = false;
            },
        });
    }

    global.ShiftRepository = Object.freeze({ STORAGE_KEY, create });
})(globalThis);
