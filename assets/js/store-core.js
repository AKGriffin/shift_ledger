(function exposeStore(global) {
    const { snapshotJson } = global.ShiftJsonData;
    const UNDO = "@@shift-ledger/undo";
    const REDO = "@@shift-ledger/redo";

    class AppStore {
        #state;
        #reducer;
        #listeners = new Set();
        #past = [];
        #future = [];
        #historyLimit;
        #dispatching = false;
        #onListenerError;

        constructor(initialState, reducer, { historyLimit = 100, onListenerError = console.error } = {}) {
            if (typeof reducer !== "function") throw new TypeError("A reducer function is required.");
            if (!Number.isSafeInteger(historyLimit) || historyLimit < 0) {
                throw new RangeError("historyLimit must be a non-negative safe integer.");
            }
            if (typeof onListenerError !== "function") throw new TypeError("onListenerError must be a function.");
            this.#state = snapshotJson(initialState);
            this.#reducer = reducer;
            this.#historyLimit = historyLimit;
            this.#onListenerError = onListenerError;
        }

        getState() {
            return this.#state;
        }

        subscribe(listener) {
            if (typeof listener !== "function") throw new TypeError("A listener function is required.");
            this.#listeners.add(listener);
            return () => this.#listeners.delete(listener);
        }

        dispatch(action) {
            this.#validateDispatch(action);
            this.#dispatching = true;
            try {
                const transition = this.#prepare(action);
                if (!transition) return false;
                this.#commit(action, transition);
                return true;
            } finally {
                this.#dispatching = false;
            }
        }

        async dispatchPersisted(action, persist) {
            this.#validateDispatch(action);
            if (typeof persist !== "function") throw new TypeError("A persistence function is required.");
            this.#dispatching = true;
            try {
                const safeAction = snapshotJson(action);
                const transition = this.#prepare(safeAction);
                if (!transition) return false;
                await persist(transition.next);
                this.#commit(safeAction, transition);
                return true;
            } finally {
                this.#dispatching = false;
            }
        }

        stage(action) {
            this.#validateDispatch(action);
            this.#dispatching = true;
            try {
                const safeAction = snapshotJson(action);
                const transition = this.#prepare(safeAction);
                if (!transition) {
                    this.#dispatching = false;
                    return null;
                }
                let pending = true;
                const assertPending = () => {
                    if (!pending) throw new Error("The staged transition is already closed.");
                };
                const close = () => {
                    pending = false;
                    this.#dispatching = false;
                };
                return Object.freeze({
                    nextState: transition.next,
                    commit: () => {
                        assertPending();
                        pending = false;
                        try {
                            this.#commit(safeAction, transition);
                        } finally {
                            close();
                        }
                    },
                    abort: () => {
                        assertPending();
                        close();
                    },
                });
            } catch (error) {
                this.#dispatching = false;
                throw error;
            }
        }

        #validateDispatch(action) {
            if (this.#dispatching) throw new Error("Cannot dispatch while dispatching or notifying listeners.");
            if (!action || typeof action !== "object" || typeof action.type !== "string" || !action.type) {
                throw new TypeError("Actions must have a non-empty string type.");
            }
        }

        #prepare(action) {
            if (action.type === UNDO) {
                return this.#past.length ? { kind: UNDO, next: this.#past[this.#past.length - 1] } : null;
            }
            if (action.type === REDO) {
                return this.#future.length ? { kind: REDO, next: this.#future[this.#future.length - 1] } : null;
            }
            const reduced = this.#reducer(this.#state, action);
            return reduced === this.#state ? null : { kind: "change", next: snapshotJson(reduced) };
        }

        #commit(action, transition) {
            if (transition.kind === UNDO) {
                this.#past.pop();
                this.#future.push(this.#state);
            } else if (transition.kind === REDO) {
                this.#future.pop();
                this.#past.push(this.#state);
            } else {
                if (this.#historyLimit) {
                    this.#past.push(this.#state);
                    if (this.#past.length > this.#historyLimit) this.#past.shift();
                }
                this.#future = [];
            }
            this.#state = transition.next;
            for (const listener of [...this.#listeners]) {
                try {
                    listener(this.#state, action);
                } catch (error) {
                    try {
                        this.#onListenerError(error);
                    } catch (reportError) {
                        console.error("Store listener error reporter failed:", reportError, "Original error:", error);
                    }
                }
            }
        }
    }

    global.ShiftStoreCore = Object.freeze({ AppStore, UNDO, REDO });
})(globalThis);
