(function exposeShiftFormHistory(global) {
    function create() {
        let current = null;
        let undo = [];
        let redo = [];

        function reset() {
            current = null;
            undo = [];
            redo = [];
        }

        function record(snapshot) {
            if (!current) {
                current = snapshot;
                return false;
            }
            const content = ({ values, notes, reportIds, workedPeriodIds }) => JSON.stringify({
                values, notes, reportIds, workedPeriodIds,
            });
            if (content(snapshot) === content(current)) {
                return false;
            }
            undo.push(current);
            current = snapshot;
            redo = [];
            return true;
        }

        function step(direction) {
            const from = direction < 0 ? undo : redo;
            const to = direction < 0 ? redo : undo;
            if (from.length === 0 || !current) {
                return null;
            }
            to.push(current);
            const undone = current.label;
            current = from.pop();
            return { snapshot: current, label: direction < 0 ? undone : current.label };
        }

        return Object.freeze({
            reset,
            record,
            step,
            get current() { return current; },
            get canUndo() { return undo.length > 0; },
            get canRedo() { return redo.length > 0; },
        });
    }

    global.ShiftFormHistory = Object.freeze({ create });
})(globalThis);
