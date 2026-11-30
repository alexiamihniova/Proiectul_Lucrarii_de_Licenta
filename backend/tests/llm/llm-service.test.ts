import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../../src/core/errors.js';
import { factories } from '../helpers/db.js';
import type { WorkClock } from '../../src/modules/documents/service.js';
import { llmTestEnv } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * The service above the client: retries (C-14), the 429 backoff (ADR-0012), the journal (C-06,
 * RF23), the daily quotas (Q44) and the rate wait (Q56). docs/design/llm.md §2, §3, §10.
 * The real provider is never called: `FakeLLMClient` is scripted.
 */
const input = {
  passages: [
    { id: 1, page: 1, text: 'Cheia primară identifică în mod unic un rând dintr-un tabel.' },
  ],
};
const INVALID = { output: { concepts: 'nu este o listă' } };

describe('LlmService', () => {
  let env: LlmTestEnv;
  let userId: number;
  let documentId: number;
  const ctx = () => ({ userId, documentId });

  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(async () => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, documents, subjects, users RESTART IDENTITY CASCADE');
    env.fake.reset();
    env.clock.set(new Date('2026-12-01T10:00:00Z'));
    env.clock.sleeps.length = 0;
    const f = factories(env.pool);
    userId = await f.user();
    documentId = await f.document(await f.subject(userId));
  });

  describe('one call', () => {
    it('returns the reply and writes one journal row with usage, user and document (C-06, RF23)', async () => {
      const output = await env.service().extractConcepts(ctx(), input);
      expect(output.concepts.length).toBeGreaterThan(0);
      const rows = await env.journal();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        operation: 'extract_concepts',
        status: 'success',
        error_code: null,
        attempt: 1,
      });
      expect(Number(rows[0]!.user_id)).toBe(userId);
      expect(Number(rows[0]!.document_id)).toBe(documentId);
      expect(Number(rows[0]!.input_tokens)).toBeGreaterThan(0);
      expect(Number(rows[0]!.output_tokens)).toBeGreaterThan(0);
    });

    it('writes the journal time from the injected clock, not from the database', async () => {
      await env.service().extractConcepts(ctx(), input);
      const [row] = await env.journal();
      expect(new Date(row!.created_at as Date).toISOString()).toBe('2026-12-01T10:00:00.000Z');
    });

    it('never stores the text of the document in the journal (RF23, docs/design/llm.md §10)', async () => {
      await env.service().extractConcepts(ctx(), input);
      const dump = JSON.stringify(await env.journal());
      expect(dump).not.toContain('Cheia primară');
      expect(dump).not.toContain('identifică în mod unic');
    });

    it('works without a user (a system call) and without a document', async () => {
      await env.service().extractConcepts({ userId: null, documentId: null }, input);
      const [row] = await env.journal();
      expect(row).toMatchObject({ user_id: null, document_id: null, status: 'success' });
    });
  });

  describe('an invalid reply: retries (C-14)', () => {
    it('retries at most twice: two invalid replies and then a good one succeed, in 3 journal rows', async () => {
      env.fake.enqueue('extract_concepts', INVALID).enqueue('extract_concepts', INVALID);
      await env.service().extractConcepts(ctx(), input);
      const rows = await env.journal();
      expect(rows.map((r) => [r.attempt, r.status])).toEqual([
        [1, 'invalid_response'],
        [2, 'invalid_response'],
        [3, 'success'],
      ]);
      expect(rows[0]!.error_code).not.toBeNull(); // C-06
    });

    it('after the third failure it throws LLM_UNAVAILABLE (M07) and made exactly 3 calls', async () => {
      for (let i = 0; i < 3; i++) env.fake.enqueue('extract_concepts', INVALID);
      const error = await env
        .service()
        .extractConcepts(ctx(), input)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('LLM_UNAVAILABLE');
      expect(env.fake.calls).toHaveLength(3);
      expect((await env.journal()).map((r) => r.status)).toEqual([
        'invalid_response',
        'invalid_response',
        'invalid_response',
      ]);
    });

    it('a timeout and a provider error are retried the same way, with their own status', async () => {
      env.fake
        .enqueue('extract_concepts', { error: 'timeout' })
        .enqueue('extract_concepts', { error: 'unavailable' });
      await env.service().extractConcepts(ctx(), input);
      expect((await env.journal()).map((r) => r.status)).toEqual(['timeout', 'error', 'success']);
    });

    it('three timeouts end in LLM_UNAVAILABLE', async () => {
      for (let i = 0; i < 3; i++) env.fake.enqueue('extract_concepts', { error: 'timeout' });
      await expect(env.service().extractConcepts(ctx(), input)).rejects.toMatchObject({
        code: 'LLM_UNAVAILABLE',
      });
    });
  });

  describe('429: backoff, limited retries, then LLM_QUOTA_EXHAUSTED (ADR-0012)', () => {
    it('waits base · 2^n between retries (jitter fixed by the test clock) and then succeeds', async () => {
      env.fake
        .enqueue('extract_concepts', { error: 'rate_limited' })
        .enqueue('extract_concepts', { error: 'rate_limited' });
      await env.service({ backoffBaseMs: 1000 }).extractConcepts(ctx(), input);
      expect(env.clock.sleeps).toEqual([1000, 2000]);
      const rows = await env.journal();
      expect(rows.map((r) => r.status)).toEqual(['error', 'error', 'success']);
      // a resend after a 429 is the same attempt (C-06: attempt is 1–3, a database constraint)
      expect(rows.map((r) => r.attempt)).toEqual([1, 1, 1]);
    });

    it('the backoff has a ceiling', async () => {
      for (let i = 0; i < 3; i++) env.fake.enqueue('extract_concepts', { error: 'rate_limited' });
      await env
        .service({ backoffBaseMs: 10_000, backoffMaxMs: 15_000, rateLimitRetries: 3 })
        .extractConcepts(ctx(), input);
      expect(env.clock.sleeps).toEqual([10_000, 15_000, 15_000]);
    });

    it('honours the pause the provider asks for when it is longer', async () => {
      env.fake.enqueue('extract_concepts', { error: 'rate_limited', retryAfterMs: 8000 });
      await env.service({ backoffBaseMs: 1000 }).extractConcepts(ctx(), input);
      expect(env.clock.sleeps).toEqual([8000]);
    });

    it('after the allowed retries it throws LLM_QUOTA_EXHAUSTED with a clear body, not LLM_UNAVAILABLE', async () => {
      for (let i = 0; i < 6; i++) env.fake.enqueue('extract_concepts', { error: 'rate_limited' });
      const error = (await env
        .service({ rateLimitRetries: 3 })
        .extractConcepts(ctx(), input)
        .catch((e: unknown) => e)) as AppError;
      expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(error.status).toBe(429);
      expect(error.details).toMatchObject({ fallback_available: true });
      expect(env.fake.calls).toHaveLength(4); // 1 + 3 retries
    });

    it('the total number of attempts of one request is bounded by maxAttemptsTotal', async () => {
      for (let i = 0; i < 6; i++) env.fake.enqueue('extract_concepts', { error: 'rate_limited' });
      await expect(
        env.service({ rateLimitRetries: 5, maxAttemptsTotal: 2 }).extractConcepts(ctx(), input),
      ).rejects.toMatchObject({ code: 'LLM_QUOTA_EXHAUSTED' });
      expect(env.fake.calls).toHaveLength(2);
    });

    it('a daily quota error from the provider is NOT retried', async () => {
      env.fake.enqueue('extract_concepts', { error: 'quota_exhausted' });
      await expect(env.service().extractConcepts(ctx(), input)).rejects.toMatchObject({
        code: 'LLM_QUOTA_EXHAUSTED',
      });
      expect(env.fake.calls).toHaveLength(1);
      expect(env.clock.sleeps).toEqual([]);
    });
  });

  describe('daily quotas (Q44)', () => {
    it('a user over their daily number of calls gets LLM_QUOTA_EXHAUSTED with scope "user" and a reset time; the model is not called', async () => {
      const service = env.service({ userCallsPerDay: 2 });
      await service.extractConcepts(ctx(), input);
      await service.extractConcepts(ctx(), input);
      const error = (await service
        .extractConcepts(ctx(), input)
        .catch((e: unknown) => e)) as AppError;
      expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(error.details).toMatchObject({ scope: 'user', fallback_available: true });
      expect((error.details as { resets_at?: string }).resets_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(env.fake.calls).toHaveLength(2);
    });

    it('another user is not affected by the quota of the first', async () => {
      const service = env.service({ userCallsPerDay: 1 });
      await service.extractConcepts(ctx(), input);
      const other = await factories(env.pool).user();
      await expect(
        service.extractConcepts({ userId: other, documentId: null }, input),
      ).resolves.toBeDefined();
    });

    it("the user's day is the day in Europe/Chisinau: the quota is available again after local midnight", async () => {
      const service = env.service({ userCallsPerDay: 1 });
      env.clock.set(new Date('2026-12-01T21:30:00Z')); // 23:30 in Chișinău (UTC+2)
      await service.extractConcepts(ctx(), input);
      await expect(service.extractConcepts(ctx(), input)).rejects.toMatchObject({
        code: 'LLM_QUOTA_EXHAUSTED',
      });
      env.clock.set(new Date('2026-12-01T22:30:00Z')); // 00:30 on the 2nd in Chișinău
      await expect(service.extractConcepts(ctx(), input)).resolves.toBeDefined();
    });

    it('the project budget is 80 % of the model RPD, counted over all users, scope "project"', async () => {
      const service = env.service({ modelRpd: 10, projectBudgetPercent: 80, userCallsPerDay: 100 });
      for (let i = 0; i < 8; i++) {
        const other = await factories(env.pool).user();
        await service.extractConcepts({ userId: other, documentId: null }, input);
      }
      const error = (await service
        .extractConcepts(ctx(), input)
        .catch((e: unknown) => e)) as AppError;
      expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(error.details).toMatchObject({ scope: 'project' });
      expect(env.fake.calls).toHaveLength(8);
    });

    it("the project's day follows the provider's time zone, not the user's", async () => {
      const service = env.service({ modelRpd: 1, projectBudgetPercent: 100, userCallsPerDay: 100 });
      env.clock.set(new Date('2026-12-01T21:30:00Z')); // 13:30 on the 1st in Los Angeles
      await service.extractConcepts(ctx(), input);
      env.clock.set(new Date('2026-12-01T22:30:00Z')); // still the 1st in Los Angeles
      await expect(service.extractConcepts(ctx(), input)).rejects.toMatchObject({
        code: 'LLM_QUOTA_EXHAUSTED',
      });
      env.clock.set(new Date('2026-12-02T09:00:00Z')); // 01:00 on the 2nd in Los Angeles
      await expect(service.extractConcepts(ctx(), input)).resolves.toBeDefined();
    });

    it('retries are calls: they count, and the quota can stop a retry (the error is the quota, not M07)', async () => {
      env.fake.enqueue('extract_concepts', INVALID).enqueue('extract_concepts', INVALID);
      const service = env.service({ userCallsPerDay: 2 });
      await expect(service.extractConcepts(ctx(), input)).rejects.toMatchObject({
        code: 'LLM_QUOTA_EXHAUSTED',
      });
      expect(env.fake.calls).toHaveLength(2);
    });

    it('a call left PENDING by a worker that died still counts', async () => {
      await env.pool.query(
        `INSERT INTO llm_calls (user_id, operation, status, error_code, attempt, duration_ms, created_at)
         VALUES ($1, 'extract_concepts', 'error', 'PENDING', 1, 0, $2)`,
        [userId, env.clock.now()],
      );
      await expect(
        env.service({ userCallsPerDay: 1 }).extractConcepts(ctx(), input),
      ).rejects.toMatchObject({
        code: 'LLM_QUOTA_EXHAUSTED',
      });
    });

    it('the limits are read at each call: a lower number applies from the next call (RF25)', async () => {
      await env.service({ userCallsPerDay: 5 }).extractConcepts(ctx(), input);
      await expect(
        env.service({ userCallsPerDay: 1 }).extractConcepts(ctx(), input),
      ).rejects.toMatchObject({
        code: 'LLM_QUOTA_EXHAUSTED',
      });
    });
  });

  describe('two requests at the limit at the same time', () => {
    it('with a quota of 3 and 8 simultaneous requests, exactly 3 reach the model', async () => {
      const service = env.service({ userCallsPerDay: 3 });
      const results = await Promise.allSettled(
        Array.from({ length: 8 }, () => service.extractConcepts(ctx(), input)),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
      const refused = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
      expect(refused).toHaveLength(5);
      for (const r of refused) expect((r.reason as AppError).code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(env.fake.calls).toHaveLength(3);
      expect(await env.journal()).toHaveLength(3);
    });

    it('with a project budget of 4 and requests from different users, exactly 4 reach the model', async () => {
      const service = env.service({ modelRpd: 5, projectBudgetPercent: 80, userCallsPerDay: 100 });
      const users = await Promise.all(Array.from({ length: 10 }, () => factories(env.pool).user()));
      const results = await Promise.allSettled(
        users.map((id) => service.extractConcepts({ userId: id, documentId: null }, input)),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(4);
      expect(env.fake.calls).toHaveLength(4);
    });
  });

  describe('waiting for the rate limiter (Q56)', () => {
    it('pauses the analysis clock while it waits and counts nothing of that wait as work', async () => {
      const events: string[] = [];
      const work: WorkClock = {
        pause: () => void events.push('pause'),
        resume: () => void events.push('resume'),
      };
      const service = env.service({ rpm: 12 });
      await service.extractConcepts({ ...ctx(), work }, input);
      expect(events).toEqual([]);
      await service.extractConcepts({ ...ctx(), work }, input);
      expect(events).toEqual(['pause', 'resume']);
      expect(env.clock.sleeps).toContain(5000);
    });

    it('a wait longer than the cap is LLM_QUOTA_EXHAUSTED with scope "rate" and does not call the model', async () => {
      const service = env.service({ rpm: 1, rateWaitMaxMs: 1000 });
      await service.extractConcepts(ctx(), input);
      const error = (await service
        .extractConcepts(ctx(), input)
        .catch((e: unknown) => e)) as AppError;
      expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(error.details).toMatchObject({ scope: 'rate' });
      expect(env.fake.calls).toHaveLength(1);
    });

    it('a call that was refused by the limiter takes no quota', async () => {
      const service = env.service({ rpm: 1, rateWaitMaxMs: 1000, userCallsPerDay: 1 });
      await service.extractConcepts(ctx(), input);
      env.clock.advance(61_000);
      // the day quota is used up, but the refusal reason must be the quota, not a leftover reservation
      await expect(service.extractConcepts(ctx(), input)).rejects.toMatchObject({
        details: { scope: 'user' },
      });
      expect(await env.journal()).toHaveLength(1);
    });
  });

  it('an aborted signal stops the call before the model is reached', async () => {
    const controller = new AbortController();
    controller.abort(new Error('stop'));
    await expect(
      env.service().extractConcepts({ ...ctx(), signal: controller.signal }, input),
    ).rejects.toThrow();
    expect(env.fake.calls).toHaveLength(0);
  });
});
