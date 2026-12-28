import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createAnalysisService } from '../../src/modules/analysis/service.js';
import { createDocumentsService } from '../../src/modules/documents/service.js';
import { FakeLLMClient, createLlmService, systemClock } from '../../src/modules/llm/service.js';
import {
  buildDocumentsTestApp,
  createSubject,
  documentRow,
  upload,
} from '../helpers/documents-app.js';
import type { DocumentsTestApp } from '../helpers/documents-app.js';
import { truncateAll } from '../helpers/db.js';
import { txt } from '../helpers/fixtures.js';
import { registerStudent } from '../helpers/session.js';
import type { TestUser } from '../helpers/session.js';
import { testLimits } from './helpers.js';

/**
 * The classic method through the whole pipeline (docs/design/llm.md §8, Q59): chosen at the
 * reprocessing with `method`, recorded on the document, read by the worker, no model, no quota.
 */
const COURSE = Array.from(
  { length: 14 },
  (_, i) =>
    `Cheia primară ${i} este un atribut care identifică în mod unic fiecare rând dintr-un tabel relațional. ` +
    `Normalizarea ${i} reprezintă procesul de organizare a datelor pentru a reduce redundanța în tabele. ` +
    `Indexul ${i} este o structură de date care accelerează căutarea în tabel și în coloanele alese. ` +
    `Tranzacția ${i} reprezintă o secvență de operații tratată ca o unitate de lucru atomică și sigură.`,
).join('\n\n');
// only function words: nothing to extract, but long enough to be accepted at upload
const NOTHING = Array.from(
  { length: 40 },
  () => 'Și noi am fost la el și ea sau tu pe la noi cu el și ea la fel ca și noi.',
).join(' ');

describe('the classic method, from the route to the concepts', () => {
  let ctx: DocumentsTestApp;
  let user: TestUser;
  let subjectId: number;
  let fake: FakeLLMClient;

  const reprocess = (id: number, body?: unknown) =>
    ctx.app.inject({
      method: 'POST',
      url: `/api/v1/documents/${id}/reprocess`,
      headers: user.headers,
      ...(body === undefined ? {} : { payload: body as object }),
    });
  const methodOf = async (id: number) =>
    (await ctx.pool.query('SELECT analysis_method FROM documents WHERE id = $1', [id])).rows[0]
      .analysis_method as string;

  /** The worker step with the real analysis and a scripted model that must not be used. */
  function worker() {
    const llm = createLlmService({
      db: ctx.db,
      client: fake,
      limits: testLimits({ userCallsPerDay: 1 }),
      clock: systemClock,
      log: ctx.app.log,
      promptVersion: 'extract-test',
    });
    const holder: { analyse?: ReturnType<typeof createAnalysisService>['analyseDocument'] } = {};
    const documents = createDocumentsService({
      config: ctx.config,
      db: ctx.db,
      log: ctx.app.log,
      analyseDocument: (input, signal, clock) => holder.analyse!(input, signal, clock),
    });
    holder.analyse = createAnalysisService({
      db: ctx.db,
      log: ctx.app.log,
      llm,
      documents,
      batchMaxChars: 40_000,
    }).analyseDocument;
    return documents;
  }

  beforeAll(async () => {
    ctx = await buildDocumentsTestApp();
    await truncateAll(ctx.pool);
    user = await registerStudent(ctx.app);
    subjectId = await createSubject(ctx.app, user);
  });
  beforeEach(async () => {
    await ctx.pool.query(`DELETE FROM documents WHERE status IN ('queued', 'processing')`);
    await ctx.pool.query('TRUNCATE llm_calls, concepts CASCADE');
    fake = new FakeLLMClient();
  });
  afterAll(() => ctx.close());

  it('reprocess takes an optional method: llm by default, classic when asked, anything else is refused', async () => {
    const id = await upload(ctx.app, user, subjectId);
    await ctx.pool.query(
      `UPDATE documents SET status = 'processing', processing_started_at = now() WHERE id = $1`,
      [id],
    );
    await ctx.pool.query(
      `UPDATE documents SET status = 'error', error_reason = 'LLM_UNAVAILABLE' WHERE id = $1`,
      [id],
    );

    expect((await reprocess(id, { method: 'bogus' })).statusCode).toBe(400);
    expect(await methodOf(id)).toBe('llm');

    expect((await reprocess(id, { method: 'classic' })).statusCode).toBe(202);
    expect(await methodOf(id)).toBe('classic');

    await ctx.pool.query(
      `UPDATE documents SET status = 'processing', processing_started_at = now() WHERE id = $1`,
      [id],
    );
    await ctx.pool.query(`UPDATE documents SET status = 'ready' WHERE id = $1`, [id]);
    expect((await reprocess(id)).statusCode).toBe(202); // no body: back to the model
    expect(await methodOf(id)).toBe('llm');
  });

  it('a document reprocessed with the classic method becomes "ready" with classic concepts, without the model, a quota or a journal row; the method stays recorded', async () => {
    const id = await upload(ctx.app, user, subjectId, {
      fileName: 'baze.txt',
      content: txt(COURSE),
    });
    await ctx.pool.query(
      `UPDATE documents SET status = 'processing', processing_started_at = now() WHERE id = $1`,
      [id],
    );
    await ctx.pool.query(
      `UPDATE documents SET status = 'error', error_reason = 'LLM_QUOTA_EXHAUSTED' WHERE id = $1`,
      [id],
    );
    expect((await reprocess(id, { method: 'classic' })).statusCode).toBe(202);

    expect(await worker().processNextDocument()).toBe(true);
    expect((await documentRow(ctx.pool, id))?.status).toBe('ready');
    expect(await methodOf(id)).toBe('classic');
    const concepts = (
      await ctx.pool.query('SELECT origin FROM concepts WHERE subject_id = $1', [subjectId])
    ).rows;
    expect(concepts.length).toBeGreaterThan(0);
    for (const row of concepts) expect(row.origin).toBe('classic');
    expect(fake.calls).toHaveLength(0);
    expect((await ctx.pool.query('SELECT 1 FROM llm_calls')).rowCount).toBe(0);
  });

  it('zero concepts with the classic method is NO_CONCEPTS_EXTRACTED, like with the model (Q52, C)', async () => {
    const id = await upload(ctx.app, user, subjectId, {
      fileName: 'nimic.txt',
      content: txt(NOTHING),
    });
    await ctx.pool.query(
      `UPDATE documents SET status = 'processing', processing_started_at = now() WHERE id = $1`,
      [id],
    );
    await ctx.pool.query(
      `UPDATE documents SET status = 'error', error_reason = 'LLM_QUOTA_EXHAUSTED' WHERE id = $1`,
      [id],
    );
    await reprocess(id, { method: 'classic' });
    await worker().processNextDocument();
    expect(await documentRow(ctx.pool, id)).toMatchObject({
      status: 'error',
      error_reason: 'NO_CONCEPTS_EXTRACTED',
    });
    expect(await methodOf(id)).toBe('classic');
    expect((await ctx.pool.query('SELECT 1 FROM concepts')).rowCount).toBe(0);
  });

  it('classic materials have exactly one source passage, and its quote is one sentence of the document', async () => {
    const {
      classicCloze,
      classicExtractConcepts,
      classicFlashcards,
      classicSummary,
      verifySource,
    } = await import('../../src/modules/analysis/service.js');
    const sentences = COURSE.split(/(?<=\.)\s+/).map((text, i) => ({
      id: i + 1,
      passageId: 1000 + Math.floor(i / 4),
      text,
    }));
    const passages = [...new Set(sentences.map((s) => s.passageId))].map((id) => ({
      id,
      text: sentences
        .filter((s) => s.passageId === id)
        .map((s) => s.text)
        .join(' '),
    }));
    const all = [
      ...classicFlashcards(sentences),
      ...classicCloze(sentences, classicExtractConcepts(sentences)),
      ...classicSummary(sentences, 4),
    ];
    expect(all.length).toBeGreaterThan(0);
    for (const material of all) {
      expect(Number.isInteger(material.passageId)).toBe(true);
      expect(sentences.filter((s) => s.text === material.quote)).not.toHaveLength(0);
      expect(
        verifySource({ passages, passageId: material.passageId, quote: material.quote }),
      ).toEqual({ c2: true, c3: true });
    }
  });
});
