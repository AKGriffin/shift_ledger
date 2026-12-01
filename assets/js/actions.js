import "./shift-domain.js";
import "./store.js";

export const { UNDO, REDO } = globalThis.ShiftStoreCore;
export const {
    ADD_SHIFT, REPLACE_SHIFT, DELETE_SHIFT, REPLACE_SHIFTS, addShift, replaceShift, deleteShift, replaceShifts,
} = globalThis.ShiftDomain;

export function undo() {
    return { type: UNDO };
}

export function redo() {
    return { type: REDO };
}
