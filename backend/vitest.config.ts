import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['node_modules/**'],
    globalSetup: ['tests/helpers/global-setup.ts'],
    // after every file the shared database is emptied: no file depends on what another one left
    setupFiles: ['tests/helpers/clean-after-file.ts'],
    // All files share one PostgreSQL database and the migration test drops the schema.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
