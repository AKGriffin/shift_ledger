/**
 * Vitest setup file - runs before all tests
 * Sets up global test utilities and environment
 */

import { expect, afterEach } from 'vitest';

// jsdom provides localStorage, so we just need to clear it between tests
// If needed, we can extend it with custom helpers

// Clean up localStorage after each test
afterEach(() => {
    if (globalThis.localStorage) {
        globalThis.localStorage.clear();
    }
});

// Extend expect with custom matchers if needed
expect.extend({
    toHaveStorageKey(received, key) {
        const pass = key in received;
        return {
            message: () =>
                `expected localStorage to ${pass ? 'not ' : ''}have key "${key}"`,
            pass,
        };
    },
});

// Silence console in tests unless explicitly needed
const originalWarn = console.warn;
const originalError = console.error;

globalThis.console.warn = (...args) => {
    // Filter out expected warnings
    if (args[0]?.includes?.('Not implemented')) return;
    originalWarn(...args);
};

globalThis.console.error = (...args) => {
    // Filter out expected errors
    if (args[0]?.includes?.('Not implemented')) return;
    originalError(...args);
};

// Add test utilities to global scope
globalThis.testUtils = {};
