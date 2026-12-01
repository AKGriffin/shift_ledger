import { StorageAdapter } from "./adapter.js";
import "../json-data.js";
import "./local-storage-core.js";

export const { LocalStorageBackend } = globalThis.ShiftLocalStorageCore;

export class LocalStorageAdapter extends StorageAdapter {
    #backend;

    constructor(storage = globalThis.localStorage) {
        super();
        this.#backend = new LocalStorageBackend(storage);
    }

    async read(key) {
        return this.#backend.read(key);
    }

    async write(key, value) {
        this.#backend.write(key, value);
    }

    async delete(key) {
        this.#backend.delete(key);
    }

    async sync() {
        // Web Storage writes are synchronous; there is nothing to flush.
    }

    async list(prefix) {
        return this.#backend.list(prefix);
    }
}

export function createLocalStorageAdapter({ storage = globalThis.localStorage } = {}) {
    return new LocalStorageAdapter(storage);
}
