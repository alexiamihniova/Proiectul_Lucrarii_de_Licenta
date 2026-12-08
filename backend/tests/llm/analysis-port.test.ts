import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { startWorker } from '../../src/core/worker.js';
import type { WorkerHandle } from '../../src/core/worker.js';
import { createAnalysisService } from '../../src/modules/analysis/service.js';
import {
  createDocumentsService,
  documentsWorkerTasks,
} from '../../src/modules/documents/service.js';
import { FakeLLMClient, createLlmService, systemClock } from '../../src/modules/llm/service.js';
import {
  buildDocumentsTestApp,
  createSubject,
  actorOf,
  documentRow,
  upload,
} from '../helpers/documents-app.js';
import type { DocumentsTestApp } from '../helpers/documents-app.js';
import { registerStudent } from '../helpers/session.js';
import type { TestUser } from '../helpers/session.js';
import { testLimits } from './helpers.js';

/**
 * The port of Segment 2C (`analyseDocument`) with the REAL analysis: a document goes from
 * "queued" to "ready" WITH concepts, through the real worker runtime and the real documents
 * tasks, with `FakeLLMClient` as the model (docs/design/llm.md §1; Q52, Q53, Q56; UC-04, UC-05).
 * Only the wiring is built here, exactly as `src/worker.ts` must do it in 3B.
 */
const silent = { info: () => undefined, error: () => undefined };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(condition: () => Promise<boolean>, timeoutMs: number, what: string) {
  const started = Date.now();
  while (!(await condition())) {
    if (Date.now() - started > timeoutMs) throw new Error(`timed out: ${what}`);
    await wait(25);
  }
}
const INVALID = { output: { concepts: 'nu este o listă' } };

describe('the document queue with the real analysis', () => {
  let ctx: DocumentsTestApp;
  let user: TestUser;
  let subjectId: number;
  let worker: WorkerHandle | undefined;
  let fake: FakeLLMClient;

  /** Wires documents and analysis like the worker does, and starts the real worker runtime. */
  function startRealWorker(
    options: {
      limits?: Parameters<typeof testLimits>[0];
      batchMaxChars?: number;
      env?: DocumentsTestApp;
    } = {},
  ) {
    const target = options.env ?? ctx;
    const llm = createLlmService({
      db: target.db,
      client: fake,
      limits: testLimits(options.limits),
      clock: systemClock,
      log: target.app.log,
      promptVersion: 'extract-test',
    });
    const holder: { analyse?: ReturnType<typeof createAnalysisService>['analyseDocument'] } = {};
    const documents = createDocumentsService({
      config: target.config,
      db: target.db,
      log: target.app.log,
      analyseDocument: (input, signal, clock) => holder.analyse!(input, signal, clock),
    });
    const analysis = createAnalysisService({
      db: target.db,
      log: target.app.log,
      llm,
      documents,
      batchMaxChars: options.batchMaxChars ?? 40_000,
    });
    holder.analyse = analysis.analyseDocument;
    worker = startWorker(documentsWorkerTasks(documents, { pollIntervalMs: 50 }), silent);
    return worker;
  }
  const status = async (id: number) => (await documentRow(ctx.pool, id))?.status;
  const conceptsOf = async () =>
    (await ctx.pool.query('SELECT * FROM concepts WHERE subject_id = $1 ORDER BY id', [subjectId]))
      .rows;

  beforeAll(async () => {
    ctx = await buildDocumentsTestApp();
    user = await registerStudent(ctx.app);
    subjectId = await createSubject(ctx.app, user);
  });
  afterEach(async () => {
    await worker?.stop();
    worker = undefined;
    await ctx.pool.query(`DELETE FROM documents WHERE status IN ('queued', 'processing')`);
    await ctx.pool.query('DELETE FROM concepts WHERE subject_id = $1', [subjectId]);
    fake = new FakeLLMClient();
  });
  beforeAll(() => {
    fake = new FakeLLMClient();
  });

  it('a document goes from "queued" to "ready" with concepts, each linked to its own passages (UC-04, UC-05, RB1)', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    expect(await status(id)).toBe('queued');
    startRealWorker();
    await waitFor(async () => (await status(id)) === 'ready', 8000, 'the document is ready');

    const concepts = await conceptsOf();
    expect(concepts.length).toBeGreaterThan(0);
    expect(fake.calls.length).toBeGreaterThan(0);
    const { rows } = await ctx.pool.query(
      `SELECT cp.passage_id, p.document_id FROM concept_passages cp
         JOIN passages p ON p.id = cp.passage_id
         JOIN concepts c ON c.id = cp.concept_id WHERE c.subject_id = $1`,
      [subjectId],
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(Number(row.document_id)).toBe(id);
  });

  it('the model never sees anything but passages (the worker path, end to end)', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    startRealWorker();
    await waitFor(async () => (await status(id)) === 'ready', 8000, 'ready');
    const sent = JSON.stringify(fake.calls.map((c) => c.input));
    expect(sent).not.toContain(user.email);
    expect(sent).not.toContain('curs.txt');
  });

  it('three invalid replies: the document ends in "error" with LLM_UNAVAILABLE and has no concepts (C-14, M07)', async () => {
    fake = new FakeLLMClient();
    for (let i = 0; i < 3; i++) fake.enqueue('extract_concepts', INVALID);
    const id = await upload(ctx.app, user, subjectId);
    startRealWorker();
    await waitFor(async () => (await status(id)) === 'error', 8000, 'the document is in error');
    expect((await documentRow(ctx.pool, id))?.error_reason).toBe('LLM_UNAVAILABLE');
    expect(await conceptsOf()).toEqual([]);
  });

  it('an exhausted quota: "error" with LLM_QUOTA_EXHAUSTED, so that the interface can offer the classic method', async () => {
    fake = new FakeLLMClient();
    fake.enqueue('extract_concepts', { error: 'quota_exhausted' });
    const id = await upload(ctx.app, user, subjectId);
    startRealWorker();
    await waitFor(async () => (await status(id)) === 'error', 8000, 'error');
    expect((await documentRow(ctx.pool, id))?.error_reason).toBe('LLM_QUOTA_EXHAUSTED');
  });

  // Q52, decision C (08.12.2026; replaces "a document with no concepts is ready all the same")
  it('a document with no concept left ends in "error" with NO_CONCEPTS_EXTRACTED, can be reprocessed, and then is "ready" (Q52, C)', async () => {
    fake = new FakeLLMClient();
    for (let i = 0; i < 10; i++) fake.enqueue('extract_concepts', { output: { concepts: [] } });
    const id = await upload(ctx.app, user, subjectId);
    startRealWorker();
    await waitFor(async () => (await status(id)) === 'error', 8000, 'error');
    expect((await documentRow(ctx.pool, id))?.error_reason).toBe('NO_CONCEPTS_EXTRACTED');
    expect(await conceptsOf()).toEqual([]);

    fake.reset(); // the model now answers normally
    await ctx.app.documents.reprocessDocument(actorOf(user), id);
    await waitFor(async () => (await status(id)) === 'ready', 8000, 'ready after reprocessing');
    expect((await conceptsOf()).length).toBeGreaterThan(0);
  });

  it('time spent waiting for the rate limiter does not count against the 60 s limit (Q53, Q56)', async () => {
    // limit of 4 s for the analysis; the second batch waits about 5 s in the limiter
    const slow = await buildDocumentsTestApp({ DOCUMENT_PROCESSING_TIMEOUT_SECONDS: '4' });
    try {
      fake = new FakeLLMClient();
      const slowUser = await registerStudent(slow.app);
      const slowSubject = await createSubject(slow.app, slowUser);
      const id = await upload(slow.app, slowUser, slowSubject);
      startRealWorker({
        env: slow,
        limits: { rpm: 12, rateWaitMaxMs: 60_000 },
        batchMaxChars: 4500,
      });
      await waitFor(
        async () => (await documentRow(slow.pool, id))?.status === 'ready',
        40_000,
        'ready although the wait was longer than the limit',
      );
      expect(fake.calls.length).toBeGreaterThan(1);
    } finally {
      await worker?.stop();
      worker = undefined;
      await slow.close();
    }
  }, 60_000);

  it('a wait over its own cap ends in "error" with LLM_QUOTA_EXHAUSTED (Q56)', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    startRealWorker({ limits: { rpm: 1, rateWaitMaxMs: 500 }, batchMaxChars: 1500 });
    await waitFor(async () => (await status(id)) === 'error', 10_000, 'error');
    expect((await documentRow(ctx.pool, id))?.error_reason).toBe('LLM_QUOTA_EXHAUSTED');
    expect(await conceptsOf()).toEqual([]);
  });

  it('a document that is already deleted is not analysed and gets no concepts (C-08)', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    await ctx.pool.query(
      `UPDATE documents SET status = 'deleted', deleted_at = now() WHERE id = $1`,
      [id],
    );
    startRealWorker();
    await wait(600);
    expect(await status(id)).toBe('deleted');
    expect(await conceptsOf()).toEqual([]);
  });
});
