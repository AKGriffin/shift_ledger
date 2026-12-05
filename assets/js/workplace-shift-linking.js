(function exposeWorkplaceShiftLinking(global) {
    const SHIFT_STORAGE_KEY = global.ShiftLoading.STORAGE_KEY;
    const PRE_WORKPLACES_KEY = `${SHIFT_STORAGE_KEY}-pre-workplaces`;

    function create({ storage, shiftStorage, shiftRepository }) {
        function persistLinkedShifts(shifts) {
            shiftRepository.persist(global.ShiftDomain.replaceShifts(shifts), proposedShifts => {
                storage.setItem(PRE_WORKPLACES_KEY, storage.getItem(SHIFT_STORAGE_KEY) ?? "[]");
                shiftStorage.write(SHIFT_STORAGE_KEY, proposedShifts);
            });
        }

        return Object.freeze({ persistLinkedShifts });
    }

    global.WorkplaceShiftLinking = Object.freeze({ PRE_WORKPLACES_KEY, create });
})(globalThis);
