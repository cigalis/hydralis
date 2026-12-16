import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    // Integration tests need the Docker demo API: run them with `pnpm test:integration`.
    exclude: ['**/*.browser.test.ts', 'tests/integration/**', '**/node_modules/**'],
    passWithNoTests: true,
  },
})
