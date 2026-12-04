import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { factories } from '../helpers/db.js';
import { llmTestEnv } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * Order of the checks in `LlmService` (docs/design/llm.md §3): a read-only look at the quotas
 * comes BEFORE the rate limiter, so that a user who is over the quota takes no place in the
 * queue of the others. Time is the injected clock; nothing sleeps.
 */
const input = {
  passages: [{ id: 1, page: 1, text: 'Cheia primară identifică în mod unic un rând.' }],
};

describe('a user over the quota and the rate limiter', () => {
  let env: LlmTestEnv;
  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(() => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, documents, subjects, users RESTART IDENTITY CASCADE');
    env.fake.reset();
    env.clock.sleeps.length = 0;
  });

  it('is refused at once and consumes no place: the next user waits for one call, not two', async () => {
    const f = factories(env.pool);
    const [a, b] = [await f.user(), await f.user()];
    const service = env.service({ rpm: 12, userCallsPerDay: 1 });

    await service.extractConcepts({ userId: a, documentId: null }, input); // takes the first place
    await expect(
      service.extractConcepts({ userId: a, documentId: null }, input),
    ).rejects.toMatchObject({ code: 'LLM_QUOTA_EXHAUSTED', details: { scope: 'user' } });
    await service.extractConcepts({ userId: b, documentId: null }, input);

    // only the first call's place is ahead of b: 5000 ms, not 10 000
    expect(env.clock.sleeps).toEqual([5000]);
    expect(env.fake.calls).toHaveLength(2);
  });

  it('a refusal writes no journal row', async () => {
    const a = await factories(env.pool).user();
    const service = env.service({ userCallsPerDay: 1 });
    await service.extractConcepts({ userId: a, documentId: null }, input);
    await service.extractConcepts({ userId: a, documentId: null }, input).catch(() => undefined);
    expect(await env.journal()).toHaveLength(1);
  });
});

describe('the pause asked by the provider has a ceiling', () => {
  let env: LlmTestEnv;
  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(() => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, documents, subjects, users RESTART IDENTITY CASCADE');
    env.fake.reset();
    env.clock.sleeps.length = 0;
  });

  it('a Retry-After above the backoff ceiling is not waited for: LLM_QUOTA_EXHAUSTED at once, with the time to try again', async () => {
    env.fake.enqueue('extract_concepts', { error: 'rate_limited', retryAfterMs: 120_000 });
    const error = (await env
      .service({ backoffMaxMs: 30_000 })
      .extractConcepts({ userId: null, documentId: null }, input)
      .catch((e: unknown) => e)) as { code: string; details: { scope: string; resets_at: string } };
    expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
    expect(error.details.scope).toBe('rate');
    expect(error.details.resets_at).toBe('2026-12-01T10:02:00.000Z');
    expect(env.clock.sleeps).toEqual([]);
    expect(env.fake.calls).toHaveLength(1);
  });

  it('a Retry-After up to the ceiling is waited for in full', async () => {
    env.fake.enqueue('extract_concepts', { error: 'rate_limited', retryAfterMs: 30_000 });
    await env
      .service({ backoffBaseMs: 1000, backoffMaxMs: 30_000 })
      .extractConcepts({ userId: null, documentId: null }, input);
    expect(env.clock.sleeps).toEqual([30_000]);
  });
});
