import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppError } from '../../src/core/errors.js';
import { createQuotaGuard } from '../../src/modules/llm/service.js';
import { factories, truncateAll } from '../helpers/db.js';
import { llmTestEnv, testLimits } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * The quota guard on its own (Q44, docs/design/llm.md §3): what the service tests check through
 * `LlmService`, here without the model. Time is the injected clock; nothing sleeps.
 */
describe('QuotaGuard', () => {
  let env: LlmTestEnv;
  let userId: number;
  const call = (id: number | null = userId) => ({
    userId: id,
    documentId: null,
    operation: 'extract_concepts' as const,
    attempt: 1,
    promptVersion: 'test-v1',
  });
  const guard = (overrides = {}) =>
    createQuotaGuard({ db: env.db, limits: testLimits(overrides), clock: env.clock });

  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(() => env.close());
  beforeEach(async () => {
    await truncateAll(env.pool);
    userId = await factories(env.pool).user();
  });

  it('reserves a PENDING row dated by the injected clock, with the prompt version, and no text', async () => {
    const { callId } = await guard().reserve(call());
    const rows = await env.journal();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: String(callId),
      user_id: String(userId),
      status: 'error',
      error_code: 'PENDING',
      attempt: 1,
      prompt_version: 'test-v1',
      duration_ms: 0,
    });
    expect((rows[0]!.created_at as Date).toISOString()).toBe(env.clock.now().toISOString());
  });

  it('refuses over the user quota with scope "user", a reset time at local midnight, and reserves nothing', async () => {
    env.clock.set(new Date('2026-12-01T21:30:00Z')); // 23:30 in Chișinău
    const quota = guard({ userCallsPerDay: 1 });
    await quota.reserve(call());
    const error = (await quota.reserve(call()).catch((e: unknown) => e)) as AppError;
    expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
    expect(error.details).toEqual({
      scope: 'user',
      resets_at: '2026-12-01T22:00:00.000Z',
      fallback_available: true,
    });
    expect(await env.journal()).toHaveLength(1);
  });

  it('the budget is a share of the model limit, rounded down, counted over all users', async () => {
    const quota = guard({ modelRpd: 7, projectBudgetPercent: 80, userCallsPerDay: 100 }); // 5.6 → 5
    for (let i = 0; i < 5; i++) await quota.reserve(call(await factories(env.pool).user()));
    await expect(quota.reserve(call())).rejects.toMatchObject({
      details: { scope: 'project' },
    });
  });

  it('exactly N of many simultaneous reservations succeed', async () => {
    const quota = guard({ userCallsPerDay: 3 });
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => quota.reserve(call())),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    expect(await env.journal()).toHaveLength(3);
  });

  it('a call without a user (system work) counts for the project only', async () => {
    const quota = guard({ userCallsPerDay: 1, modelRpd: 100 });
    await quota.reserve(call(null));
    await expect(quota.reserve(call(null))).resolves.toBeDefined();
  });
  describe('check (read-only, before the rate limiter)', () => {
    it('passes when there is room and writes nothing', async () => {
      await expect(guard().check({ userId })).resolves.toBeUndefined();
      expect(await env.journal()).toHaveLength(0);
    });

    it('refuses at once over the user quota, with the same error as reserve, and writes nothing', async () => {
      const quota = guard({ userCallsPerDay: 1 });
      await quota.reserve(call());
      const error = (await quota.check({ userId }).catch((e: unknown) => e)) as AppError;
      expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(error.details).toMatchObject({ scope: 'user', fallback_available: true });
      expect(await env.journal()).toHaveLength(1);
    });

    it('refuses over the project budget', async () => {
      const quota = guard({ modelRpd: 1, projectBudgetPercent: 100, userCallsPerDay: 100 });
      await quota.reserve(call());
      await expect(quota.check({ userId: null })).rejects.toMatchObject({
        details: { scope: 'project' },
      });
    });
  });

  describe('the user day at a clock change in Europe/Chisinau (Q44)', () => {
    const resetsAt = async (quota: ReturnType<typeof guard>) => {
      const error = (await quota.reserve(call()).catch((e: unknown) => e)) as AppError;
      return (error.details as { resets_at: string }).resets_at;
    };

    it('25.10.2026 has 25 hours: the day runs from 00:00 to 24:00 local, resets_at is not "+24 h"', async () => {
      const quota = guard({ userCallsPerDay: 1 });
      env.clock.set(new Date('2026-10-24T21:30:00Z')); // 00:30 on the 25th (EEST, UTC+3)
      await quota.reserve(call());
      env.clock.set(new Date('2026-10-25T21:30:00Z')); // 23:30 on the 25th (EET, UTC+2): same day
      expect(await resetsAt(quota)).toBe('2026-10-25T22:00:00.000Z'); // 24:00 local, 25 h after the start
      env.clock.set(new Date('2026-10-25T22:30:00Z')); // 00:30 on the 26th
      await expect(quota.reserve(call())).resolves.toBeDefined();
    });

    it('28.03.2027 has 23 hours: the day ends 23 hours after it started', async () => {
      const quota = guard({ userCallsPerDay: 1 });
      env.clock.set(new Date('2027-03-27T22:30:00Z')); // 00:30 on the 28th (EET, UTC+2)
      await quota.reserve(call());
      env.clock.set(new Date('2027-03-28T20:30:00Z')); // 23:30 on the 28th (EEST, UTC+3): same day
      expect(await resetsAt(quota)).toBe('2027-03-28T21:00:00.000Z'); // 24:00 local, 23 h after the start
      env.clock.set(new Date('2027-03-28T21:30:00Z')); // 00:30 on the 29th
      await expect(quota.reserve(call())).resolves.toBeDefined();
    });
  });
});
