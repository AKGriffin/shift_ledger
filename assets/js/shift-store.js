import { AppStore } from "./store.js";
import { shiftReducer, validateShiftState } from "./shift-reducer.js";

export function createShiftStore(initialState, options) {
    const store = new AppStore(initialState, shiftReducer, options);
    validateShiftState(store.getState());
    return store;
}
