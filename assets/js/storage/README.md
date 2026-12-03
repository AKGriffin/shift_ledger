# Storage adapters

This directory defines a small asynchronous storage contract and a browser
`localStorage` implementation. The app uses the implementation's synchronous
backend for shift writes and deletions. The asynchronous adapter remains
available separately; the app is not yet interchangeable with an async backend.
Storage keys and recovery data remain unchanged.

## Contract

Import `StorageAdapter` from `adapter.js` to implement another backend. Each
operation returns a promise:

- `read(key)` resolves to the decoded JSON value, or `undefined` when absent.
- `write(key, value)` stores a JSON-serialized value. An explicit write replaces
  the value at that key.
- `delete(key)` explicitly removes the key.
- `sync()` resolves after pending writes are durable. For `localStorage`, writes
  are synchronous, so this is a no-op.
- `list(prefix)` resolves to the matching keys in lexicographic order. Matching
  is literal `startsWith(prefix)`; there are no wildcard or glob rules. An empty
  prefix lists every key.

Keys and list prefixes must be strings. Values must be losslessly representable
as JSON: plain objects and dense arrays containing null, strings, booleans, and
finite numbers other than negative zero. Values such as `undefined`, non-finite numbers, dates, sparse
arrays, and cyclic structures reject before storage is changed. A missing key is
distinct from a stored JSON `null` (`undefined` versus `null` on read).

## Local storage adapter

```js
import { createLocalStorageAdapter } from "./local-storage-adapter.js";

const storage = createLocalStorageAdapter();
await storage.write("example:settings", { theme: "dark" });
const settings = await storage.read("example:settings");
```

Tests and alternate environments can inject any Web Storage-compatible object:

```js
const storage = createLocalStorageAdapter({ storage: injectedStorage });
```

Quota, security, and other storage errors propagate unchanged. Invalid stored
JSON or decoded values outside the contract reject on read and are left untouched; the adapter does not recover by
deleting or replacing it. Only explicit `write` and `delete` calls modify keys.

`LocalStorageBackend` is also exported from `local-storage-adapter.js` for
synchronous Web Storage operations. Its `read`, `write`, `delete`, and `list`
methods share the same validation and errors as the async adapter but return or
throw synchronously. The app uses it for the primary shift key, after staging
changes in the store. Loading, migration backups, recovery, workplaces, and
other keys retain their existing handling; raw reads preserve original bytes
for recovery and export.
