import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    // The tests share one database, so run the files one after another.
    fileParallelism: false,
  },
})
