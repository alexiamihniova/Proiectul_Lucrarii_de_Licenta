import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/core/config.js';
import { llmLimitsFromConfig } from '../src/modules/llm/service.js';
import { VALID_ENV } from './helpers/env.js';

/**
 * The configuration of the language model (Segment 3B, docs/design/llm.md §13): the limits of
 * the provider are never defaults in the code, and the key never appears in an error.
 */
const REAL = {
  ...VALID_ENV,
  LLM_PROVIDER: 'gemini',
  LLM_MODEL: 'some-model',
  LLM_API_KEY: 'AIzaSy-secret-key-0123456789',
  LLM_RPM: '10',
  LLM_MODEL_RPD: '250',
};
const problemsOf = (env: NodeJS.ProcessEnv): string => {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error.problems.join('\n');
    throw error;
  }
  return '';
};

describe('LLM configuration', () => {
  it('defaults for our own parameters: 80 %, 60 calls, 300 s, 3 retries, 6 attempts', () => {
    const { llm } = loadConfig({ ...VALID_ENV });
    expect(llm).toMatchObject({
      projectBudgetPercent: 80,
      userCallsPerDay: 60,
      rateWaitMaxSeconds: 300,
      rateLimitRetries: 3,
      maxAttemptsTotal: 6,
      batchMaxChars: 40_000,
    });
  });

  it('the limits of the provider have NO default: building the limits for a real provider without them fails', () => {
    for (const key of ['LLM_RPM', 'LLM_MODEL_RPD'] as const) {
      const env: NodeJS.ProcessEnv = { ...REAL };
      delete env[key];
      expect(() => llmLimitsFromConfig(loadConfig(env))).toThrow(key);
    }
    expect(problemsOf(REAL)).toBe('');
    expect(() => llmLimitsFromConfig(loadConfig(REAL))).not.toThrow();
  });

  it('with the fake provider the limits are not needed', () => {
    expect(loadConfig({ ...VALID_ENV }).llm.rpm).toBeUndefined();
    expect(llmLimitsFromConfig(loadConfig({ ...VALID_ENV })).rpm).toBeGreaterThan(0);
  });

  it('turns seconds into milliseconds and passes the configured numbers on', () => {
    const limits = llmLimitsFromConfig(
      loadConfig({ ...REAL, LLM_RATE_WAIT_MAX_SECONDS: '120', LLM_USER_CALLS_PER_DAY: '5' }),
    );
    expect(limits).toMatchObject({
      rpm: 10,
      modelRpd: 250,
      rateWaitMaxMs: 120_000,
      userCallsPerDay: 5,
    });
  });

  it('a wait cap outside 10–1800 s is refused', () => {
    expect(problemsOf({ ...REAL, LLM_RATE_WAIT_MAX_SECONDS: '5' })).toContain(
      'LLM_RATE_WAIT_MAX_SECONDS',
    );
    expect(problemsOf({ ...REAL, LLM_RATE_WAIT_MAX_SECONDS: '5000' })).toContain(
      'LLM_RATE_WAIT_MAX_SECONDS',
    );
  });

  it('a configuration error never contains the key', () => {
    expect(problemsOf({ ...REAL, LLM_RPM: 'abc' })).not.toContain(REAL.LLM_API_KEY);
  });
});
