(function exposeShiftDomain(global) {
    const ADD_SHIFT = "shift/add";
    const REPLACE_SHIFT = "shift/replace";
    const DELETE_SHIFT = "shift/delete";
    const REPLACE_SHIFTS = "shift/replace-all";

    function addShift(shift) {
        return { type: ADD_SHIFT, shift };
    }

    function replaceShift(shift) {
        return { type: REPLACE_SHIFT, shift };
    }

    function deleteShift(id) {
        return { type: DELETE_SHIFT, id };
    }

    function replaceShifts(shifts) {
        return { type: REPLACE_SHIFTS, shifts };
    }

    function isShiftId(id) {
        return typeof id === "number" && Number.isFinite(id) && !Object.is(id, -0);
    }

    function validateShiftIdentity(shift) {
        if (!shift || typeof shift !== "object" || Array.isArray(shift) || !isShiftId(shift.id)) {
            throw new TypeError("A shift must have a finite numeric id.");
        }
        if (typeof shift.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(shift.date)) {
            throw new TypeError("A shift must have a date in YYYY-MM-DD format.");
        }
    }

    function validateShiftState(state) {
        if (!state || typeof state !== "object" || !Array.isArray(state.shifts)) {
            throw new TypeError("State must contain a shifts array.");
        }
        const ids = new Set();
        for (const shift of state.shifts) {
            validateShiftIdentity(shift);
            if (ids.has(shift.id)) throw new Error("State contains duplicate shift ids.");
            ids.add(shift.id);
        }
        return ids;
    }

    function shiftReducer(state, action) {
        if (![ADD_SHIFT, REPLACE_SHIFT, DELETE_SHIFT, REPLACE_SHIFTS].includes(action.type)) return state;
        if (action.type === REPLACE_SHIFTS) {
            if (!state || typeof state !== "object" || !Array.isArray(state.shifts)) {
                throw new TypeError("State must contain a shifts array.");
            }
            validateShiftState({ shifts: action.shifts });
            return state.shifts === action.shifts ? state : { ...state, shifts: action.shifts };
        }
        const ids = validateShiftState(state);

        if (action.type === DELETE_SHIFT) {
            if (!isShiftId(action.id)) throw new TypeError("A finite numeric shift id is required.");
            if (!ids.has(action.id)) throw new Error("The shift to delete does not exist.");
            return { ...state, shifts: state.shifts.filter(shift => shift.id !== action.id) };
        }

        validateShiftIdentity(action.shift);
        const index = state.shifts.findIndex(shift => shift.id === action.shift.id);
        if (action.type === ADD_SHIFT) {
            if (index !== -1) throw new Error("A shift with this id already exists.");
            return { ...state, shifts: [...state.shifts, action.shift] };
        }
        if (index === -1) throw new Error("The shift to replace does not exist.");
        const shifts = [...state.shifts];
        shifts[index] = action.shift;
        return { ...state, shifts };
    }

    global.ShiftDomain = Object.freeze({
        ADD_SHIFT, REPLACE_SHIFT, DELETE_SHIFT, REPLACE_SHIFTS, addShift, replaceShift, deleteShift, replaceShifts,
        validateShiftState, shiftReducer,
    });
})(globalThis);
