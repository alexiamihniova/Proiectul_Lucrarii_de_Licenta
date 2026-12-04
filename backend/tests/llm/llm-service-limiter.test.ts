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
