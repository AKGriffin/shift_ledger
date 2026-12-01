(function exposeShiftDraftRepository(global) {
    const STORAGE_KEY = `${global.ShiftLoading.STORAGE_KEY}-draft`;

    function isValidDraft(draft) {
        const valuesAreValid = draft?.values
            && typeof draft.values === "object"
            && !Array.isArray(draft.values)
            && Object.values(draft.values).every((value) => typeof value === "string" || typeof value === "boolean");
        const stepIsValid = draft?.step
            && typeof draft.step === "object"
            && typeof draft.step.id === "string"
            && Number.isInteger(draft.step.index)
            && draft.step.index >= 0
            && typeof draft.step.review === "boolean";
        return draft?.version === 1
            && ["guided", "manual"].includes(draft.mode)
            && valuesAreValid
            && (!Object.hasOwn(draft, "workedPeriodIds")
                || (Array.isArray(draft.workedPeriodIds)
                    && draft.workedPeriodIds.every((id) => typeof id === "string" && /^worked-period-\d+$/.test(id))))
            && Array.isArray(draft.notes)
            && draft.notes.every((note) => typeof note === "string")
            && (!draft.progress
                || (typeof draft.progress.workplace === "boolean" && typeof draft.progress.details === "boolean"))
            && (!Object.hasOwn(draft, "reviewing") || typeof draft.reviewing === "boolean")
            && (!draft.reportEntry
                || (Number.isInteger(draft.reportEntry.step)
                    && draft.reportEntry.step >= 0
                    && draft.reportEntry.values
                    && typeof draft.reportEntry.values === "object"
                    && !Array.isArray(draft.reportEntry.values)
                    && Object.values(draft.reportEntry.values)
                        .every((value) => typeof value === "string" || typeof value === "boolean")))
            && stepIsValid;
    }

    function create({ storage = global.localStorage, key = STORAGE_KEY } = {}) {
        function save(draft) {
            storage.setItem(key, JSON.stringify(draft));
        }

        function read() {
            const raw = storage.getItem(key);
            if (raw === null) {
                return null;
            }

            try {
                const draft = JSON.parse(raw);
                if (!isValidDraft(draft)) {
                    throw new Error("Saved shift draft has an unsupported format.");
                }
                return { draft, corrupt: false };
            } catch (error) {
                return { draft: null, corrupt: true, error };
            }
        }

        function clear() {
            storage.removeItem(key);
        }

        return Object.freeze({ save, read, clear });
    }

    global.ShiftDraftRepository = Object.freeze({ STORAGE_KEY, create });
})(globalThis);
