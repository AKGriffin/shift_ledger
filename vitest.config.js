import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
export default defineConfig({
    test: {
        environment: 'node',
        globals: true,
        include: ['tests/**/*.node.test.js'],
        exclude: ['node_modules'],
        setupFiles: ['tests/vitest-setup.js'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json'],
            include: ['assets/js/**/*.js'],
            exclude: [
                'assets/js/app-version.js',
                'assets/js/app-updates.js',
            ],
            lines: 70,
            functions: 70,
            branches: 70,
            statements: 70,
        },
        testTimeout: 10000,
        hookTimeout: 10000,
        isolate: true,
        threads: true,
        maxThreads: 4,
        minThreads: 1,
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './assets/js'),
        },
    },
});
