import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDocumentsService } from '../../src/modules/documents/service.js';
import type { WorkClock } from '../../src/modules/documents/service.js';
import { createAnalysisService } from '../../src/modules/analysis/service.js';
import type { AnalysisService } from '../../src/modules/analysis/service.js';
import { factories } from '../helpers/db.js';
import { DATABASE_COURSE, llmTestEnv, seedDocument } from './helpers.js';
import type { LlmTestEnv, SeededDocument } from './helpers.js';

/**
 * Concept extraction for a stored document (RF7, RF9; UC-05, UC-17; docs/design/llm.md §1, §4, §7).
 * The model is `FakeLLMClient`; the database is real.
 */
const never = new AbortController().signal;
const INVALID = { output: { concepts: 'nu este o listă' } };

describe('analyseDocument', () => {
  let env: LlmTestEnv;
  let doc: SeededDocument;

  function analysis(
    options: {
      batchMaxChars?: number;
      promptVersion?: string;
      llm?: Parameters<LlmTestEnv['service']>;
    } = {},
  ): AnalysisService {
    const documents = createDocumentsService({ config: env.config, db: env.db, log: env.log });
    return createAnalysisService({
      db: env.db,
      log: env.log,
      llm: env.service(options.llm?.[0], options.promptVersion ?? 'extract-test'),
      documents: {
        getStructureForAnalysis: documents.getStructureForAnalysis,
        // the stub of `documents` is written by 3B; the test reads the same two columns itself
        getDocumentForAnalysis: async (id) => {
          const { rows } = await env.pool.query(
            'SELECT s.user_id, d.subject_id FROM documents d JOIN subjects s ON s.id = d.subject_id WHERE d.id = $1',
            [id],
          );
          return rows[0]
            ? { userId: Number(rows[0].user_id), subjectId: Number(rows[0].subject_id) }
            : null;
        },
      },
      batchMaxChars: options.batchMaxChars ?? 40_000,
      promptVersion: options.promptVersion ?? 'extract-test',
    });
  }
  const run = (service = analysis(), clock?: WorkClock) =>
    service.analyseDocument({ documentId: doc.documentId }, never, clock);
  const savedConcepts = async () =>
    (
      await env.pool.query('SELECT * FROM concepts WHERE subject_id = $1 ORDER BY id', [
        doc.subjectId,
      ])
    ).rows;
  const links = async () =>
    (
      await env.pool.query(
        `SELECT c.name, cp.passage_id FROM concept_passages cp JOIN concepts c ON c.id = cp.concept_id
         WHERE c.subject_id = $1 ORDER BY cp.concept_id, cp.passage_id`,
        [doc.subjectId],
      )
    ).rows as { name: string; passage_id: number }[];
  /** What the model was shown, call by call: the local ids of the passages. */
  const localIds = () =>
    env.fake.calls.map((c) =>
      (c.input as { passages: { id: number }[] }).passages.map((p) => p.id),
    );

  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(async () => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, concepts, documents, subjects, users CASCADE');
    env.fake.reset();
    env.clock.set(new Date('2026-12-01T10:00:00Z'));
    // a filler document first, so that real passage ids never equal the local ids 1..n
    await seedDocument(
      env.pool,
      Array.from({ length: 7 }, (_, i) => [`Pasaj de umplutură numărul ${i}.`]),
    );
    doc = await seedDocument(env.pool, DATABASE_COURSE);
  });

  it('saves the concepts of the model, each linked to REAL passages of the document, in one run (RF7, RB1)', async () => {
    await run();
    const concepts = await savedConcepts();
    expect(concepts.length).toBeGreaterThan(0);
    for (const row of concepts) {
      expect(row.origin).toBe('model');
      expect(Number(row.subject_id)).toBe(doc.subjectId);
    }
    const realIds = new Set(doc.passages.map((p) => p.id));
    const saved = await links();
    expect(saved.length).toBeGreaterThan(0);
    for (const link of saved) expect(realIds.has(Number(link.passage_id))).toBe(true);
  });

  it('shows the model local ids (1, 2, 3…), never the real ids of the database', async () => {
    await run();
    expect(localIds()).toEqual([[1, 2, 3]]);
    const real = doc.passages.map((p) => p.id);
    expect(real.some((id) => [1, 2, 3].includes(id))).toBe(false);
  });

  it('a concept that points to an id the model invented is rejected; the others are kept', async () => {
    env.fake.enqueue('extract_concepts', {
      output: {
        concepts: [
          { name: 'Cheie primară', definition: 'Identifică unic un rând.', passage_ids: [1] },
          { name: 'Concept fantomă', definition: 'Nu există în document.', passage_ids: [99] },
          { name: 'JOIN', definition: 'Combină rânduri.', passage_ids: [2, 77] },
        ],
      },
    });
    await run();
    expect((await savedConcepts()).map((r) => r.name)).toEqual(['Cheie primară', 'JOIN']);
    const join = (await links()).filter((l) => l.name === 'JOIN');
    expect(join.map((l) => Number(l.passage_id))).toEqual([doc.passages[1]!.id]);
    const [row] = await env.journal();
    expect(row).toMatchObject({ items_received: 3, items_accepted: 2 });
  });

  // Q52, decision C (08.12.2026; replaces "a document with no concepts is still a success"):
  // "Gata" means at least one concept, so an analysis that leaves none is an error.
  it('no concept left after the analysis: NO_CONCEPTS_EXTRACTED, nothing saved (Q52, C)', async () => {
    env.fake.enqueue('extract_concepts', { output: { concepts: [] } });
    await expect(run()).rejects.toMatchObject({ code: 'NO_CONCEPTS_EXTRACTED' });
    expect(await savedConcepts()).toEqual([]);
  });

  it('concepts that all fail the check of their passages leave none: the same error, and the journal says why (Q52, C)', async () => {
    env.fake.enqueue('extract_concepts', {
      output: { concepts: [{ name: 'Fantomă', definition: 'x', passage_ids: [99] }] },
    });
    await expect(run()).rejects.toMatchObject({ code: 'NO_CONCEPTS_EXTRACTED' });
    const [row] = await env.journal();
    expect(row).toMatchObject({ items_received: 1, items_accepted: 0 });
  });

  it('a reprocessing that finds nothing new is fine when the document already has concepts (Q47, Q52)', async () => {
    await run();
    env.fake.enqueue('extract_concepts', { output: { concepts: [] } });
    await expect(run(analysis({ promptVersion: 'extract-test-2' }))).resolves.toBeUndefined();
  });

  it('keeps at most 100 concepts per document (RF7), over several batches', async () => {
    const named = (from: number, count: number) => ({
      output: {
        concepts: Array.from({ length: count }, (_, i) => ({
          name: `Concept ${from + i}`,
          definition: 'definiție',
          passage_ids: [1],
        })),
      },
    });
    for (let i = 0; i < 3; i++) env.fake.enqueue('extract_concepts', named(i * 50, 50)); // 150 in total
    await run(analysis({ batchMaxChars: 150 }));
    expect(env.fake.calls).toHaveLength(3);
    expect(await savedConcepts()).toHaveLength(100);
  });

  describe('batches (docs/design/llm.md §4)', () => {
    it('a small document goes in ONE call', async () => {
      await run();
      expect(env.fake.calls).toHaveLength(1);
    });

    it('a document over the limit is split in order, a passage never in two, and every batch fits', async () => {
      const limit = 200;
      await run(analysis({ batchMaxChars: limit }));
      const batches = env.fake.calls.map(
        (c) => (c.input as { passages: { id: number; text: string }[] }).passages,
      );
      expect(batches.length).toBeGreaterThan(1);
      expect(batches.flat().map((p) => p.text)).toEqual(doc.passages.map((p) => p.text));
      for (const batch of batches) {
        // a single passage longer than the limit travels alone; otherwise the batch fits
        if (batch.length > 1)
          expect(batch.reduce((n, p) => n + p.text.length, 0)).toBeLessThanOrEqual(limit);
      }
    });

    it('the same concept found in two batches is saved once, with the passages of both', async () => {
      env.fake
        .enqueue('extract_concepts', {
          output: { concepts: [{ name: 'Cheie primară', definition: 'a', passage_ids: [1] }] },
        })
        .enqueue('extract_concepts', {
          output: { concepts: [{ name: 'cheie primară', definition: 'b', passage_ids: [1] }] },
        })
        .enqueue('extract_concepts', { output: { concepts: [] } });
      await run(analysis({ batchMaxChars: 150 }));
      const [only] = await savedConcepts();
      expect(await savedConcepts()).toHaveLength(1);
      expect(only!.name).toBe('Cheie primară');
      expect((await links()).length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('failures leave the data as it was (C-14)', () => {
    it('three invalid replies: LLM_UNAVAILABLE (M07), nothing saved, existing concepts untouched', async () => {
      const existing = await factories(env.pool).concept(doc.subjectId, { name: 'Concept vechi' });
      for (let i = 0; i < 3; i++) env.fake.enqueue('extract_concepts', INVALID);
      await expect(run()).rejects.toMatchObject({ code: 'LLM_UNAVAILABLE' });
      expect((await savedConcepts()).map((r) => Number(r.id))).toEqual([existing]);
    });

    it('a failure in the SECOND batch saves nothing from the first (all or nothing)', async () => {
      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'Primul', definition: 'a', passage_ids: [1] }] },
      });
      for (let i = 0; i < 3; i++) env.fake.enqueue('extract_concepts', INVALID);
      await expect(run(analysis({ batchMaxChars: 150 }))).rejects.toMatchObject({
        code: 'LLM_UNAVAILABLE',
      });
      expect(await savedConcepts()).toEqual([]);
    });

    it('an exhausted quota: LLM_QUOTA_EXHAUSTED with the fallback offer, nothing saved', async () => {
      env.fake.enqueue('extract_concepts', { error: 'quota_exhausted' });
      const error = (await run().catch((e: unknown) => e)) as { code: string; details: unknown };
      expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
      expect(error.details).toMatchObject({ fallback_available: true });
      expect(await savedConcepts()).toEqual([]);
    });

    it('a document that does not exist, or is deleted, is not analysed and no model call is made', async () => {
      await expect(analysis().analyseDocument({ documentId: 9_999_999 }, never)).rejects.toThrow();
      expect(env.fake.calls).toHaveLength(0);
    });

    it('an aborted signal stops the analysis before the model is called', async () => {
      const controller = new AbortController();
      controller.abort(new Error('stop'));
      await expect(
        analysis().analyseDocument({ documentId: doc.documentId }, controller.signal),
      ).rejects.toThrow();
      expect(env.fake.calls).toHaveLength(0);
    });
  });

  describe('reprocessing (Q47) and the cache of an extraction', () => {
    it('a second run on a finished document does not call the model and creates nothing', async () => {
      await run();
      const callsAfterFirst = env.fake.calls.length;
      const first = await savedConcepts();
      await run();
      expect(env.fake.calls).toHaveLength(callsAfterFirst);
      expect(await savedConcepts()).toEqual(first);
    });

    it('with a new version of the prompt it calls the model again, creates no duplicate and keeps what exists', async () => {
      await run(analysis({ promptVersion: 'extract-test' }));
      const first = await savedConcepts();
      await run(analysis({ promptVersion: 'extract-test-2' }));
      expect(env.fake.calls.length).toBeGreaterThan(1);
      const names = (await savedConcepts()).map((r) => String(r.name).toLowerCase());
      expect(new Set(names).size).toBe(names.length);
      expect((await savedConcepts()).slice(0, first.length)).toEqual(first);
    });

    it('a concept of the subject found again is not created twice and gets the new passages linked (K2)', async () => {
      const existing = await factories(env.pool).concept(doc.subjectId, { name: 'Cheie primară' });
      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'cheie primară', definition: 'x', passage_ids: [2] }] },
      });
      await run();
      expect((await savedConcepts()).map((r) => Number(r.id))).toEqual([existing]);
      expect((await links()).map((l) => Number(l.passage_id))).toEqual([doc.passages[1]!.id]);
    });

    it('a concept of ANOTHER subject with the same name is not touched (C4 is per subject)', async () => {
      const other = await seedDocument(env.pool, DATABASE_COURSE);
      await factories(env.pool).concept(other.subjectId, { name: 'Cheie primară' });
      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'Cheie primară', definition: 'x', passage_ids: [1] }] },
      });
      await run();
      expect(await savedConcepts()).toHaveLength(1);
    });
  });

  describe('the 60 s clock (Q53, Q56)', () => {
    it('hands the work clock to the limiter: it is paused while the analysis waits for the rate limit', async () => {
      const events: string[] = [];
      const work: WorkClock = {
        pause: () => void events.push('pause'),
        resume: () => void events.push('resume'),
      };
      await run(analysis({ batchMaxChars: 150, llm: [{ rpm: 12 }] }), work);
      expect(env.fake.calls.length).toBeGreaterThan(1);
      expect(events.filter((e) => e === 'pause').length).toBeGreaterThan(0);
      expect(events.filter((e) => e === 'pause').length).toBe(
        events.filter((e) => e === 'resume').length,
      );
    });

    it('a wait over the cap ends with LLM_QUOTA_EXHAUSTED and nothing saved', async () => {
      await expect(
        run(analysis({ batchMaxChars: 150, llm: [{ rpm: 1, rateWaitMaxMs: 1000 }] })),
      ).rejects.toMatchObject({ code: 'LLM_QUOTA_EXHAUSTED' });
      expect(await savedConcepts()).toEqual([]);
    });
  });

  it('the quota of the OWNER of the document is the one that is used', async () => {
    const service = analysis({ llm: [{ userCallsPerDay: 1 }] });
    await run(service);
    const other = await seedDocument(env.pool, DATABASE_COURSE);
    // a different owner is not blocked by the first one's quota
    await expect(
      service.analyseDocument({ documentId: other.documentId }, never),
    ).resolves.toBeUndefined();
    // the first owner is
    env.fake.reset();
    const more = await seedDocument(env.pool, DATABASE_COURSE, {
      userId: doc.userId,
      subjectId: doc.subjectId,
    });
    await expect(
      service.analyseDocument({ documentId: more.documentId }, never),
    ).rejects.toMatchObject({
      code: 'LLM_QUOTA_EXHAUSTED',
    });
  });
});
