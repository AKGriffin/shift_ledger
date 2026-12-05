/**
 * Asynchronous storage adapter contract.
 *
 * read resolves to the decoded value, or undefined when the key is absent.
 * Values passed to write must be losslessly representable as JSON. Implementations must reject
 * failed operations rather than hiding storage or decoding errors.
 */
export class StorageAdapter {
    /** @param {string} key */
    async read(key) {
        throw new Error("StorageAdapter.read() must be implemented.");
    }

    /** @param {string} key @param {*} value */
    async write(key, value) {
        throw new Error("StorageAdapter.write() must be implemented.");
    }

    /** @param {string} key */
    async delete(key) {
        throw new Error("StorageAdapter.delete() must be implemented.");
    }

    async sync() {
        throw new Error("StorageAdapter.sync() must be implemented.");
    }

    /**
     * Return keys starting with the literal prefix. An empty prefix lists all
     * keys; wildcard characters have no special meaning.
     * @param {string} prefix
     * @returns {Promise<string[]>}
     */
    async list(prefix) {
        throw new Error("StorageAdapter.list() must be implemented.");
    }
}
