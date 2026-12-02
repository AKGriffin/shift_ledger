/**
 * Test utilities for Vitest + jsdom
 * Provides simple helpers for testing the app with jsdom environment
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');

/**
 * List of app scripts in correct dependency order
 * This is derived from index.html script tags
 */
const APP_SCRIPTS = [
    'assets/js/app-version.js',
    'assets/js/storage/local-storage-core.js',
    'assets/js/storage/adapter.js',
    'assets/js/storage/local-storage-adapter.js',
    'assets/js/shift-time.js',
    'assets/js/shift-math.js',
    'assets/js/shift-domain.js',
    'assets/js/shift-validation.js',
    'assets/js/shift-presentation.js',
    'assets/js/shift-repository.js',
    'assets/js/shift-draft-repository.js',
    'assets/js/shift-draft-conversion.js',
    'assets/js/workplace-shift-linking.js',
    'assets/js/shift-history.js',
    'assets/js/shift-form-history.js',
    'assets/js/dashboard-summary.js',
    'assets/js/shift-csv.js',
    'assets/js/shift-report-serialization.js',
    'assets/js/shift-report-steps.js',
    'assets/js/shift-role-template.js',
    'assets/js/shift-worked-periods.js',
    'assets/js/shift-guided-position.js',
    'assets/js/shift-record.js',
    'assets/js/app-data.js',
    'assets/js/store.js',
    'assets/js/script.js',
];

/**
 * Load app HTML and prepare it for testing
 */
function loadAppHTML() {
    try {
        return readFileSync(join(PROJECT_ROOT, 'index.html'), 'utf-8');
    } catch (err) {
        throw new Error(`Failed to load index.html: ${err.message}`);
    }
}

/**
 * Inject scripts into the jsdom window
 */
function loadAppScriptsIntoWindow(window) {
    for (const scriptPath of APP_SCRIPTS) {
        try {
            const fullPath = join(PROJECT_ROOT, scriptPath);
            const code = readFileSync(fullPath, 'utf-8');
            const script = window.document.createElement('script');
            script.textContent = code;
            script.type = 'module';
            window.document.head.appendChild(script);
        } catch (err) {
            // Script not found - skip (some scripts may be optional)
            console.debug(`Skipped loading ${scriptPath}: ${err.message}`);
        }
    }
}

/**
 * Wait for the app to be ready
 */
async function waitForAppReady(window, timeout = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        if (window.app?.ready || window.state?.shifts !== undefined) {
            return;
        }
        await new Promise(r => setTimeout(r, 50));
    }
    throw new Error('App did not initialize within timeout');
}

/**
 * Create a test shift object
 */
export function createShift(overrides = {}) {
    return {
        id: 'test-shift-' + Math.random().toString(36).substr(2, 9),
        workplaceId: 'default',
        date: '2026-10-20',
        startTime: '09:00',
        endTime: '17:00',
        breakMinutes: 60,
        sales: 0,
        tips: 0,
        notes: '',
        ...overrides,
    };
}

/**
 * Create a test workplace object
 */
export function createWorkplace(overrides = {}) {
    return {
        id: 'default',
        name: 'Test Workplace',
        hourlyRate: 15.00,
        currency: 'USD',
        ...overrides,
    };
}

/**
 * Create and initialize a test app
 * Returns interface for interacting with the app
 */
export async function createTestApp(options = {}) {
    const {
        shifts = [],
        settings = {},
        workplaces = null,
    } = options;

    // Setup window object (jsdom provides this in test environment)
    const window = globalThis.window || (await import('jsdom')).JSDOM.fragment('').ownerDocument.defaultView;
    if (!window || !window.document) {
        throw new Error('jsdom window not available in test environment');
    }

    // Clear and setup storage
    if (window.localStorage) {
        window.localStorage.clear();
    }

    // Pre-populate storage with test data
    if (shifts.length > 0) {
        window.localStorage.setItem('shift-ledger-shifts-v1', JSON.stringify(shifts));
    }
    if (Object.keys(settings).length > 0) {
        window.localStorage.setItem('shift-ledger-settings-v1', JSON.stringify(settings));
    }
    if (workplaces) {
        window.localStorage.setItem('shift-ledger-workplaces-v1', JSON.stringify(workplaces));
    }

    // Load app scripts
    loadAppScriptsIntoWindow(window);

    // Wait for app to initialize
    await waitForAppReady(window);

    // Create and return test interface
    return new AppTestInterface(window);
}

/**
 * Interface for interacting with the app during tests
 */
export class AppTestInterface {
    constructor(window) {
        this.window = window;
        this.document = window.document;
    }

    /**
     * Query a single element (throws if not found)
     */
    querySelector(selector) {
        const el = this.document.querySelector(selector);
        if (!el) {
            throw new Error(`Element not found: ${selector}`);
        }
        return el;
    }

    /**
     * Query all matching elements
     */
    querySelectorAll(selector) {
        return Array.from(this.document.querySelectorAll(selector));
    }

    /**
     * Click an element by selector
     */
    click(selector) {
        this.querySelector(selector).click();
    }

    /**
     * Set value of an input and trigger change event
     */
    setValue(selector, value) {
        const el = this.querySelector(selector);
        el.value = value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    /**
     * Get current app state
     */
    getState() {
        return this.window.state;
    }

    /**
     * Get shifts from storage
     */
    getSavedShifts() {
        const json = this.window.localStorage.getItem('shift-ledger-shifts-v1');
        return json ? JSON.parse(json) : [];
    }

    /**
     * Get settings from storage
     */
    getSavedSettings() {
        const json = this.window.localStorage.getItem('shift-ledger-settings-v1');
        return json ? JSON.parse(json) : {};
    }

    /**
     * Get workplaces from storage
     */
    getSavedWorkplaces() {
        const json = this.window.localStorage.getItem('shift-ledger-workplaces-v1');
        return json ? JSON.parse(json) : null;
    }

    /**
     * Wait for DOM settlement (use for async operations)
     */
    async waitForSettlement(timeout = 1000) {
        await new Promise(r => setTimeout(r, timeout));
    }

    /**
     * Wait for an element to appear in the DOM
     */
    async waitForElement(selector, timeout = 2000) {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            try {
                return this.querySelector(selector);
            } catch {
                await new Promise(r => setTimeout(r, 50));
            }
        }
        throw new Error(`Element not found after ${timeout}ms: ${selector}`);
    }

    /**
     * Wait for text to appear in an element
     */
    async waitForText(selector, text, timeout = 2000) {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            const el = this.document.querySelector(selector);
            if (el && el.textContent.includes(text)) {
                return el;
            }
            await new Promise(r => setTimeout(r, 50));
        }
        throw new Error(`Text not found after ${timeout}ms in ${selector}: ${text}`);
    }

    /**
     * Fill a form with values
     */
    fillForm(values) {
        for (const [name, value] of Object.entries(values)) {
            const selector = `[name="${name}"]`;
            this.setValue(selector, value);
        }
    }

    /**
     * Open a view/screen by name or selector
     */
    openView(viewNameOrSelector) {
        try {
            // Try as selector first
            this.click(viewNameOrSelector);
        } catch {
            // Try finding button with matching text
            const buttons = this.querySelectorAll('button, [role="button"], [data-view]');
            const btn = buttons.find(b =>
                b.textContent.includes(viewNameOrSelector) ||
                b.getAttribute('data-view') === viewNameOrSelector
            );
            if (btn) {
                btn.click();
            } else {
                throw new Error(`View not found: ${viewNameOrSelector}`);
            }
        }
    }

    /**
     * Get text content from an element
     */
    getText(selector) {
        return this.querySelector(selector).textContent.trim();
    }

    /**
     * Check if element has a class
     */
    hasClass(selector, className) {
        return this.querySelector(selector).classList.contains(className);
    }

    /**
     * Get attribute value
     */
    getAttribute(selector, name) {
        return this.querySelector(selector).getAttribute(name);
    }

    /**
     * Cleanup after test
     */
    cleanup() {
        this.window.localStorage?.clear();
        this.window.sessionStorage?.clear();
    }
}
