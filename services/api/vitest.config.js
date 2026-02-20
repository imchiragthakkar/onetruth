import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        environment: 'node',
        globals: true,
        // Reset mocks between tests
        clearMocks: true,
        // Node ESM-compatible
        pool: 'forks',
        // Coverage configuration
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
            thresholds: {
                lines: 80,
                branches: 70,
                functions: 75,
            },
            // Include source files, exclude migrations and generated files
            include: ['src/**/*.js'],
            exclude: [
                'src/index.js',      // Express wiring — covered by integration tests
                'src/db/pool.js',    // DB connection wrapper
                'src/__tests__/**',
            ],
        },
        // Time out slow integration tests gracefully
        testTimeout: 10_000,
        hookTimeout: 5_000,
    },
})
