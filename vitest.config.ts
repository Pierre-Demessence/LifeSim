import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Determinism/survival tests deliberately run thousands of sim ticks.
    testTimeout: 20000,
  },
});
