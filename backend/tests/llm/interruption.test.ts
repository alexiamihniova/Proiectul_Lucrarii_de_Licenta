import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createAnalysisService } from '../../src/modules/analysis/service.js';
import { createDocumentsService } from '../../src/modules/documents/service.js';
import type { Clock } from '../../src/modules/llm/service.js';
import { FakeLLMClient, createLlmService } from '../../src/modules/llm/service.js';
import {
  buildDocumentsTestApp,
  createSubject,
  documentRow,
  upload,
} from '../helpers/documents-app.js';
import type { DocumentsTestApp } from '../helpers/documents-app.js';
import { truncateAll } from '../helpers/db.js';
import { VALID_ENV, testDatabaseUrl } from '../helpers/env.js';
import { registerStudent } from '../helpers/session.js';
import type { TestUser } from '../helpers/session.js';
import { testLimits } from './helpers.js';

/**
 * The worker stops while a document waits for the rate limiter (docs/design/llm.md §14, Q56):
 * the wait is cut, the document goes back to "În coadă" (event IR, processing → queued) and the
 * next worker takes it. The wait is longer than the grace period of the container (75 s), so it
 * cannot be left to finish. No fixed sleeps: every step waits for its condition with a deadline.
 */
async function until(condition: () => Promise<boolean>, timeoutMs: number, what: string) {
  const started = Date.now();
  while (!(await condition())) {
    if (Date.now() - started > timeoutMs) throw new Error(`timed out waiting for: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** A clock whose waits last until they are cut: nothing is slept, nothing times out by itself. */
function waitUntilCut(): Clock & { waiting: boolean } {
  const clock = {
    waiting: false,
    now: () => new Date(),
    random: () => 0.5,
    sleep: (_ms: number, signal?: AbortSignal) =>
      new Promise<void>((_resolve, reject) => {
        clock.waiting = true;
        signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
      }),
  };
  return clock;
}

describe('in the process: processNextDocument with the stop of the worker', () => {
  let ctx: DocumentsTestApp;
  let user: TestUser;
  let subjectId: number;
  let fake: FakeLLMClient;

  function wire(clock: Clock, limits = {}) {
    fake = fake ?? new FakeLLMClient();
    const llm = createLlmService({
      db: ctx.db,
      client: fake,
      limits: testLimits({ rpm: 1, rateWaitMaxMs: 300_000, ...limits }),
      clock,
      log: ctx.app.log,
      promptVersion: 'extract-test',
    });
    const holder: { analyse?: ReturnType<typeof createAnalysisService>['analyseDocument'] } = {};
    const documents = createDocumentsService({
      config: ctx.config,
      db: ctx.db,
      log: ctx.app.log,
      analyseDocument: (input, signal, work) => holder.analyse!(input, signal, work),
    });
    holder.analyse = createAnalysisService({
      db: ctx.db,
      log: ctx.app.log,
      llm,
      documents,
      batchMaxChars: 1500,
    }).analyseDocument;
    return documents;
  }
  const callsInJournal = async () =>
    Number((await ctx.pool.query('SELECT count(*) AS n FROM llm_calls')).rows[0].n);

  beforeAll(async () => {
    ctx = await buildDocumentsTestApp();
    // earlier files leave documents and journal rows behind; a worker process would pick them up
    await truncateAll(ctx.pool);
    user = await registerStudent(ctx.app);
    subjectId = await createSubject(ctx.app, user);
  });
  // other files of the suite leave rows behind in the shared database: start from an empty journal
  beforeEach(async () => {
    await ctx.pool.query(`DELETE FROM documents WHERE status IN ('queued', 'processing')`);
    await ctx.pool.query('TRUNCATE llm_calls, concepts CASCADE');
    fake = new FakeLLMClient();
  });
  afterEach(async () => {
    await ctx.pool.query(`DELETE FROM documents WHERE status IN ('queued', 'processing')`);
    await ctx.pool.query('TRUNCATE llm_calls, concepts CASCADE');
  });
  afterAll(() => ctx.close());

  it('cuts the wait, puts the document back in the queue without a start time, makes no second call, and does not count it as an error', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    const clock = waitUntilCut();
    const documents = wire(clock);
    const stop = new AbortController();

    const processing = documents.processNextDocument(undefined, { interrupt: stop.signal });
    await until(async () => clock.waiting, 20_000, 'the second batch waits for the limiter');
    expect((await documentRow(ctx.pool, id))?.status).toBe('processing');
    expect(await callsInJournal()).toBe(1);

    stop.abort();
    expect(await processing).toBe(true);

    expect(await documentRow(ctx.pool, id)).toMatchObject({
      status: 'queued',
      processing_started_at: null,
      error_reason: null,
    });
    expect(await callsInJournal()).toBe(1);
    expect((await ctx.pool.query('SELECT 1 FROM concepts')).rowCount).toBe(0);
  });

  it('the next worker takes the document again and finishes it', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    const clock = waitUntilCut();
    const stop = new AbortController();
    const first = wire(clock).processNextDocument(undefined, { interrupt: stop.signal });
    await until(async () => clock.waiting, 20_000, 'the wait');
    stop.abort();
    await first;
    expect((await documentRow(ctx.pool, id))?.status).toBe('queued');

    const next = wire({ ...waitUntilCut(), sleep: async () => undefined }, { rpm: 600 });
    expect(await next.processNextDocument()).toBe(true);
    expect((await documentRow(ctx.pool, id))?.status).toBe('ready');
    expect((await ctx.pool.query('SELECT 1 FROM concepts')).rowCount).toBeGreaterThan(0);
  });

  it('a stop that arrives before the first request leaves nothing sent: the document is queued again', async () => {
    fake = new FakeLLMClient();
    const id = await upload(ctx.app, user, subjectId);
    const stop = new AbortController();
    stop.abort();
    expect(
      await wire(waitUntilCut()).processNextDocument(undefined, { interrupt: stop.signal }),
    ).toBe(true);
    expect((await documentRow(ctx.pool, id))?.status).toBe('queued');
    expect(await callsInJournal()).toBe(0);
  });

  it('without a stop, a real failure is still an error (the new event does not hide errors)', async () => {
    fake = new FakeLLMClient();
    for (let i = 0; i < 3; i++) {
      fake.enqueue('extract_concepts', { output: { concepts: 'nu este o listă' } });
    }
    const id = await upload(ctx.app, user, subjectId);
    const documents = wire({ ...waitUntilCut(), sleep: async () => undefined }, { rpm: 600 });
    await documents.processNextDocument(undefined, { interrupt: new AbortController().signal });
    expect((await documentRow(ctx.pool, id))?.error_reason).toBe('LLM_UNAVAILABLE');
  });
});

/** The same, with the real worker process and a real SIGTERM. */
describe('the worker process receives SIGTERM while a document waits for the limiter', () => {
  let ctx: DocumentsTestApp;
  let user: TestUser;
  const children: ChildProcess[] = [];

  beforeAll(async () => {
    ctx = await buildDocumentsTestApp();
    // earlier files leave documents and journal rows behind; a worker process would pick them up
    await truncateAll(ctx.pool);
    user = await registerStudent(ctx.app);
  });
  function stopChildren() {
    for (const child of children.splice(0)) if (child.exitCode === null) child.kill('SIGKILL');
  }
  afterEach(stopChildren);
  afterAll(() => ctx.close());

  function startWorker(rpm: string): { child: ChildProcess; exited: Promise<number | null> } {
    // node itself, not the `tsx` wrapper: a signal to the wrapper must not leave a worker behind
    const child = spawn(process.execPath, ['--import', 'tsx', resolve('src/worker.ts')], {
      env: {
        ...VALID_ENV,
        PATH: process.env.PATH ?? '',
        // the database user of the local PostgreSQL comes from the session, as for the test pool
        ...(process.env.USER ? { USER: process.env.USER } : {}),
        ...(process.env.PGUSER ? { PGUSER: process.env.PGUSER } : {}),
        HOME: process.env.HOME ?? '',
        DATABASE_URL: testDatabaseUrl(),
        UPLOAD_DIR: ctx.uploadDir,
        WORKER_POLL_INTERVAL_MS: '200',
        LLM_RPM: rpm,
        LLM_BATCH_MAX_CHARS: '1000',
        LOG_LEVEL: 'warn',
      },
      stdio: ['ignore', 'ignore', 'ignore'],
    });
    children.push(child);
    const exited = new Promise<number | null>((done) => child.once('exit', (code) => done(code)));
    return { child, exited };
  }

  it('hands the document back to the queue, exits cleanly, and the next worker finishes it', async () => {
    try {
      const subjectId = await createSubject(ctx.app, user);
      const id = await upload(ctx.app, user, subjectId);
      const status = async () => (await documentRow(ctx.pool, id))?.status;
      const calls = async () =>
        Number((await ctx.pool.query('SELECT count(*) AS n FROM llm_calls')).rows[0].n);

      // one request per minute: the second batch would wait about a minute
      const first = startWorker('1');
      await until(
        async () => (await calls()) >= 1,
        60_000,
        'the first request of the first worker',
      );
      first.child.kill('SIGTERM');
      const code = await Promise.race([
        first.exited,
        new Promise<'late'>((late) => setTimeout(() => late('late'), 30_000)),
      ]);
      expect(code).toBe(0); // it stopped by itself, well before the wait of a minute was over

      expect(await status()).toBe('queued');
      expect((await documentRow(ctx.pool, id))?.processing_started_at).toBeNull();
      expect(await calls()).toBe(1);

      startWorker('600');
      await until(
        async () => (await status()) === 'ready',
        60_000,
        'the second worker finishes it',
      );
    } finally {
      // whatever happened above, no worker of this test outlives it
      stopChildren();
    }
  }, 150_000);
});
