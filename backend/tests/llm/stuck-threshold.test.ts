import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/core/config.js';
import { STUCK_MARGIN_SECONDS, stuckAfterSeconds } from '../../src/modules/documents/stuck.js';
import {
  buildDocumentsTestApp,
  createSubject,
  documentRow,
  upload,
} from '../helpers/documents-app.js';
import type { DocumentsTestApp } from '../helpers/documents-app.js';
import { VALID_ENV } from '../helpers/env.js';
import { registerStudent } from '../helpers/session.js';
import type { TestUser } from '../helpers/session.js';

/**
 * When is a document in "processing" declared stuck (docs/design/llm.md §1)? With the fake
 * provider after the work limit alone; with a real provider after the limit, the longest wait
 * for the rate limiter and a margin. The model client is simulated: nothing reaches a provider.
 */
const REAL = { LLM_PROVIDER: 'gemini', LLM_MODEL: 'some-model', LLM_API_KEY: 'k-test' };

describe('the threshold, computed in one place', () => {
  it('fake provider: the work limit; real provider: limit + longest wait + margin', () => {
    const fake = loadConfig({ ...VALID_ENV, DOCUMENT_PROCESSING_TIMEOUT_SECONDS: '60' });
    const real = loadConfig({
      ...VALID_ENV,
      ...REAL,
      DOCUMENT_PROCESSING_TIMEOUT_SECONDS: '60',
      LLM_RATE_WAIT_MAX_SECONDS: '300',
    });
    expect(stuckAfterSeconds(fake)).toBe(60);
    expect(STUCK_MARGIN_SECONDS).toBe(15);
    expect(stuckAfterSeconds(real)).toBe(60 + 300 + 15);
  });
});

describe.each([
  { name: 'fake provider', env: {}, stuckAt: 60 },
  {
    name: 'real provider (simulated)',
    env: { ...REAL, LLM_RATE_WAIT_MAX_SECONDS: '10' },
    stuckAt: 60 + 10 + 15,
  },
])('failStuckDocuments with the $name', ({ env, stuckAt }) => {
  let ctx: DocumentsTestApp;
  let user: TestUser;
  let subjectId: number;
  beforeAll(async () => {
    ctx = await buildDocumentsTestApp(env);
    user = await registerStudent(ctx.app);
    subjectId = await createSubject(ctx.app, user);
  });
  afterAll(() => ctx.close());

  async function processingSince(seconds: number): Promise<number> {
    const id = await upload(ctx.app, user, subjectId);
    await ctx.pool.query(
      `UPDATE documents SET status = 'processing',
         processing_started_at = now() - make_interval(secs => $2) WHERE id = $1`,
      [id, seconds],
    );
    return id;
  }

  it(`is not stuck just before ${stuckAt} s and is stuck just after`, async () => {
    const early = await processingSince(stuckAt - 4);
    expect(await ctx.app.documents.failStuckDocuments()).toBe(0);
    expect((await documentRow(ctx.pool, early))?.status).toBe('processing');

    const late = await processingSince(stuckAt + 2);
    expect(await ctx.app.documents.failStuckDocuments()).toBe(1);
    expect(await documentRow(ctx.pool, late)).toMatchObject({
      status: 'error',
      error_reason: 'DOCUMENT_PROCESSING_TIMEOUT',
    });
    expect((await documentRow(ctx.pool, early))?.status).toBe('processing');
  });
});

describe('the case of the report: 61 s', () => {
  it('a real provider does not declare a document stuck after 61 s of waiting', async () => {
    const ctx = await buildDocumentsTestApp({ ...REAL, LLM_RATE_WAIT_MAX_SECONDS: '10' });
    try {
      const user = await registerStudent(ctx.app);
      const id = await upload(ctx.app, user, await createSubject(ctx.app, user));
      await ctx.pool.query(
        `UPDATE documents SET status = 'processing', processing_started_at = now() - interval '61 seconds' WHERE id = $1`,
        [id],
      );
      expect(await ctx.app.documents.failStuckDocuments()).toBe(0);
    } finally {
      await ctx.close();
    }
  });
});
