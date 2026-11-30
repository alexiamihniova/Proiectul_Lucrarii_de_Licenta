import { defineConfig } from 'vitest/config';

/**
 * TEMPORARY (Segment 3A → 3B). Runs the LLM core specification in tests/llm/ and tests/llm-eval/.
 * These tests fail with NOT_IMPLEMENTED until Segment 3B implements the llm and analysis
 * modules, so they are kept out of `npm test` (see `exclude` in vitest.config.ts) and run with
 * `npm run test:llm`.
 *
 * Segment 3B, when the tests pass: delete this file, the `test:llm` script, the `test-llm` make
 * target, the `exclude` entries in vitest.config.ts and the `llm-spec` job in
 * .github/workflows/ci.yml, and the "Temporary" paragraph of CLAUDE.md.
 */
export default defineConfig({
  test: {
    include: ['tests/llm/**/*.test.ts', 'tests/llm-eval/**/*.test.ts'],
    globalSetup: ['tests/helpers/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
