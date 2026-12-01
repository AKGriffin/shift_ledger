(function exposeLocalStorageCore(global) {
    const { snapshotJson } = global.ShiftJsonData;

    function assertKey(key) {
        if (typeof key !== "string") {
            throw new TypeError("Storage keys must be strings.");
        }
    }

    class LocalStorageBackend {
        #storage;

        constructor(storage = global.localStorage) {
            if (!storage
                || typeof storage.getItem !== "function"
                || typeof storage.setItem !== "function"
                || typeof storage.removeItem !== "function"
                || typeof storage.key !== "function") {
                throw new TypeError("A Web Storage-compatible storage object is required.");
            }
            this.#storage = storage;
        }

        read(key) {
            assertKey(key);
            const serialized = this.#storage.getItem(key);
            if (serialized === null) return undefined;
            const value = JSON.parse(serialized);
            snapshotJson(value);
            return value;
        }

        write(key, value) {
            assertKey(key);
            const serialized = JSON.stringify(snapshotJson(value));
            this.#storage.setItem(key, serialized);
        }

        delete(key) {
            assertKey(key);
            this.#storage.removeItem(key);
        }

        list(prefix) {
            if (typeof prefix !== "string") {
                throw new TypeError("Storage list prefix must be a string.");
            }

            const length = this.#storage.length;
            if (!Number.isSafeInteger(length) || length < 0) {
                throw new TypeError("Storage length must be a non-negative integer.");
            }
            const keys = [];
            for (let index = 0; index < length; index += 1) {
                const key = this.#storage.key(index);
                if (key !== null && key.startsWith(prefix)) {
                    keys.push(key);
                }
            }
            return keys.sort();
        }
    }

    global.ShiftLocalStorageCore = Object.freeze({ LocalStorageBackend });
})(globalThis);
