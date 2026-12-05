(function exposeJsonData(global) {
    function snapshotJson(value) {
        const ancestors = new Set();

        function copy(item) {
            if (item === null || typeof item === "string" || typeof item === "boolean") return item;
            if (typeof item === "number" && Number.isFinite(item) && !Object.is(item, -0)) return item;
            if (typeof item !== "object" || ancestors.has(item)) {
                throw new TypeError("Data must contain only acyclic JSON values.");
            }

            const array = Array.isArray(item);
            const prototype = Object.getPrototypeOf(item);
            if (!array && prototype !== Object.prototype && prototype !== null) {
                throw new TypeError("Data must contain only plain objects and arrays.");
            }
            const keys = Reflect.ownKeys(item);
            if (keys.some(key => typeof key !== "string"
                || (array && key !== "length" && !/^(0|[1-9]\d*)$/.test(key)))) {
                throw new TypeError("Data must contain only JSON properties.");
            }
            ancestors.add(item);
            const result = array ? [] : {};
            for (const key of keys) {
                if (array && key === "length") continue;
                const descriptor = Object.getOwnPropertyDescriptor(item, key);
                if (!descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
                    throw new TypeError("Data properties must be enumerable data properties.");
                }
                Object.defineProperty(result, key, {
                    value: copy(descriptor.value),
                    enumerable: true,
                    writable: false,
                    configurable: false,
                });
            }
            if (array && (result.length !== item.length || Object.keys(result).length !== item.length)) {
                throw new TypeError("Data arrays must not contain holes.");
            }
            ancestors.delete(item);
            return Object.freeze(result);
        }

        return copy(value);
    }

    global.ShiftJsonData = Object.freeze({ snapshotJson });
})(globalThis);
