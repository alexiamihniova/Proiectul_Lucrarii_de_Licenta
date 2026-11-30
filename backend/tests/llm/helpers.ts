import type { FastifyBaseLogger } from 'fastify';
import type pg from 'pg';
import { pino } from 'pino';
import type { Config } from '../../src/core/config.js';
import { createDatabase } from '../../src/db/client.js';
import type { Database } from '../../src/db/client.js';
import { createLlmService, FakeLLMClient } from '../../src/modules/llm/service.js';
import type { Clock, LlmLimits, LlmService } from '../../src/modules/llm/service.js';
import { createTestPool, factories, truncateAll } from '../helpers/db.js';
import { testConfig } from '../helpers/env.js';

/**
 * A clock with VIRTUAL time: it only moves when the code sleeps (the earliest sleeper wakes up
 * first, on the next turn of the event loop, after every caller that is running at the same
 * moment has registered its own sleep) or when the test says so. No real waiting.
 */
export interface TestClock extends Clock {
  /** Every sleep the code asked for, in milliseconds, in order of the calls. */
  sleeps: number[];
  advance(ms: number): void;
  set(date: Date): void;
}

export function testClock(start = new Date('2026-12-01T10:00:00Z')): TestClock {
  let current = start.getTime();
  const timers: { at: number; wake: () => void }[] = [];
  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    setImmediate(() => {
      scheduled = false;
      timers.sort((a, b) => a.at - b.at);
      const next = timers.shift();
      if (!next) return;
      current = Math.max(current, next.at);
      next.wake();
      if (timers.length > 0) schedule();
    });
  };
  const clock: TestClock = {
    sleeps: [],
    now: () => new Date(current),
    sleep: (ms, signal) =>
      new Promise<void>((resolve, reject) => {
        if (signal?.aborted) return reject(signal.reason);
        clock.sleeps.push(ms);
        const timer = { at: current + ms, wake: resolve };
        timers.push(timer);
        signal?.addEventListener(
          'abort',
          () => {
            const index = timers.indexOf(timer);
            if (index >= 0) timers.splice(index, 1);
            reject(signal.reason);
          },
          { once: true },
        );
        schedule();
      }),
    random: () => 0.5, // jitter factor 0.5 + 0.5 = 1: the backoff is exactly base · 2^n
    advance: (ms) => void (current += ms),
    set: (date) => void (current = date.getTime()),
  };
  return clock;
}

/** Numbers chosen for tests; they are NOT Gemini limits (those come from configuration). */
export function testLimits(overrides: Partial<LlmLimits> = {}): LlmLimits {
  return {
    rpm: 600,
    modelRpd: 1000,
    projectBudgetPercent: 80,
    userCallsPerDay: 60,
    quotaDayTimezone: 'America/Los_Angeles',
    rateWaitMaxMs: 300_000,
    rateLimitRetries: 3,
    backoffBaseMs: 1000,
    backoffMaxMs: 30_000,
    maxAttemptsTotal: 6,
    ...overrides,
  };
}

export interface LlmTestEnv {
  pool: pg.Pool;
  db: Database;
  config: Config;
  fake: FakeLLMClient;
  clock: TestClock;
  log: FastifyBaseLogger;
  /** A fresh service over the shared fake client, clock and database. */
  service(limits?: Partial<LlmLimits>, promptVersion?: string): LlmService;
  /** Rows of the journal, oldest first. */
  journal(): Promise<Record<string, unknown>[]>;
  close(): Promise<void>;
}

export async function llmTestEnv(): Promise<LlmTestEnv> {
  const config = testConfig();
  const pool = createTestPool();
  const db = createDatabase({ url: config.database.url, poolMax: 6 });
  const fake = new FakeLLMClient();
  const clock = testClock();
  const log = pino({ level: 'silent' }) as unknown as FastifyBaseLogger;
  await truncateAll(pool);
  return {
    pool,
    db,
    config,
    fake,
    clock,
    log,
    service: (limits = {}, promptVersion = 'test-v1') =>
      createLlmService({
        db,
        client: fake,
        limits: testLimits(limits),
        clock,
        log,
        promptVersion,
      }),
    journal: async () => (await pool.query('SELECT * FROM llm_calls ORDER BY id')).rows,
    close: async () => {
      await db.close();
      await pool.end();
    },
  };
}

export interface SeededDocument {
  userId: number;
  subjectId: number;
  documentId: number;
  /** In reading order. `sentences` are exactly the texts the passage is made of. */
  passages: { id: number; text: string; sentences: string[] }[];
}

/**
 * A ready document with the given passages, each a list of sentences (the passage text is the
 * sentences joined by one space; the same text is stored in `sentences`).
 */
export async function seedDocument(
  pool: pg.Pool,
  passageSentences: string[][],
  options: { userId?: number; subjectId?: number; email?: string; subjectName?: string } = {},
): Promise<SeededDocument> {
  const f = factories(pool);
  const userId = options.userId ?? (await f.user(options.email ? { email: options.email } : {}));
  const subjectId =
    options.subjectId ??
    (await f.subject(userId, options.subjectName ? { name: options.subjectName } : {}));
  const documentId = await f.document(subjectId);
  // the state trigger only allows the real path: queued → processing → ready (ADR-0008)
  await pool.query(
    `UPDATE documents SET status = 'processing', processing_started_at = now() WHERE id = $1`,
    [documentId],
  );
  await pool.query(`UPDATE documents SET status = 'ready' WHERE id = $1`, [documentId]);
  const passages: SeededDocument['passages'] = [];
  let offset = 0;
  let position = 0;
  let sentencePosition = 0;
  for (const sentences of passageSentences) {
    const text = sentences.join(' ');
    const passageId = await f.passage(documentId, {
      position: position++,
      page: 1,
      start_offset: offset,
      end_offset: offset + text.length,
      text,
    });
    let at = offset;
    for (const sentence of sentences) {
      await f.sentence(documentId, passageId, {
        position: sentencePosition++,
        paragraph: 0,
        page: 1,
        start_offset: at,
        end_offset: at + sentence.length,
        text: sentence,
      });
      at += sentence.length + 1;
    }
    offset += text.length + 1;
    passages.push({ id: passageId, text, sentences });
  }
  return { userId, subjectId, documentId, passages };
}

/** A small course in Romanian, with definition sentences ("X este …"), as 3 passages. */
export const DATABASE_COURSE: string[][] = [
  [
    'Cheia primară este un atribut care identifică în mod unic fiecare rând dintr-un tabel relațional.',
    'Cheia primară nu poate avea valori nule.',
  ],
  [
    'Cheia străină este o coloană care face trimitere la cheia primară a altui tabel.',
    'Operația JOIN combină rânduri din două tabele pe baza unei condiții comune.',
    'Indexul este o structură de date care accelerează căutarea în tabel.',
  ],
  [
    'Normalizarea reprezintă procesul de organizare a datelor pentru a reduce redundanța.',
    'Normalizarea elimină anomaliile de actualizare și de ștergere.',
    'Tranzacția reprezintă o secvență de operații tratată ca o unitate.',
  ],
];
