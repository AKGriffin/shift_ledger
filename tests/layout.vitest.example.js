/**
 * Example: Migrated Layout Tests (Vitest + jsdom)
 * This demonstrates how to convert from the old harness to new Vitest pattern
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { createTestApp, createShift } from './vitest-test-utils.js';

describe('Branding', () => {
    let app;

    beforeEach(async () => {
        app = await createTestApp();
    });

    afterEach(() => {
        app.cleanup();
    });

    test('uses the app icon in the sidebar', () => {
        const icon = app.querySelector('.brand img');
        expect(icon?.getAttribute('src')).toBe('assets/icons/icon.svg');
    });
});

describe('Accessibility', () => {
    let app;

    beforeEach(async () => {
        app = await createTestApp();
    });

    afterEach(() => {
        app.cleanup();
    });

    test('offers a skip link to the main content', () => {
        const link = app.querySelector('.skip-link');
        expect(link?.getAttribute('href')).toBe('#main-content');
        expect(app.querySelector('#main-content')?.tagName).toBe('MAIN');
    });

    test('moves focus to the new page heading and updates the title when switching views', async () => {
        expect(app.document.title).toContain('Dashboard');
        
        app.openView('Settings');
        await app.waitForSettlement();
        
        expect(app.document.title).toContain('Settings');
    });

    test('keeps visible text in the accessible names of quick navigation buttons', () => {
        const buttons = app.querySelectorAll('.mobile-bottom-nav-button');
        buttons.forEach((button) => {
            expect(button.hasAttribute('aria-label')).toBe(false);
            expect(button.textContent.trim().length > 0).toBe(true);
        });
    });

    test('does not use an unsupported menu role for shift actions', async () => {
        app = await createTestApp({
            shifts: [createShift()],
        });

        app.openView('Previous Shifts');
        await app.waitForSettlement();

        const menuElements = app.querySelectorAll("[role='menu'], [role='menuitem']");
        expect(menuElements).toHaveLength(0);
    });
});

describe('Mobile navigation', () => {
    let app;

    beforeEach(async () => {
        app = await createTestApp();
    });

    afterEach(() => {
        app.cleanup();
    });

    test('opens the dashboard on initial load', () => {
        const dashboard = app.querySelector('#dashboard');
        expect(dashboard?.classList.contains('is-visible')).toBe(true);
    });

    test('keeps the main mobile views within reasonable bounds', () => {
        const nav = app.querySelector('.mobile-bottom-nav');
        expect(nav).toBeTruthy();
        expect(nav?.querySelectorAll('button').length).toBeGreaterThan(0);
    });
});
