import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorFromUser } from '../../src/core/actor.js';
import { analysisWorkerTasks, createAnalysisService } from '../../src/modules/analysis/service.js';
import { createDocumentsService } from '../../src/modules/documents/service.js';
import { countSubjectConcepts } from '../../src/modules/shared-queries/service.js';
import { factories } from '../helpers/db.js';
import { DATABASE_COURSE, llmTestEnv, seedDocument } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * Q57: a concept that has no passage left is made INACTIVE, not deleted (the progress of the
 * student stays), is not counted any more, and is active again when an analysis links a passage.
 */
describe('concepts left without passages (Q57)', () => {
  let env: LlmTestEnv;
  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(() => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, concepts, documents, subjects, users CASCADE');
    env.fake.reset();
  });

  const service = () => {
    const documents = createDocumentsService({ config: env.config, db: env.db, log: env.log });
    return createAnalysisService({
      db: env.db,
      log: env.log,
      llm: env.service(),
      documents,
      batchMaxChars: 40_000,
    });
  };
  const activeOf = async (id: number) =>
    (await env.pool.query('SELECT active FROM concepts WHERE id = $1', [id])).rows[0]
      .active as boolean;
  const link = (concept: number, passage: number) =>
    env.pool.query('INSERT INTO concept_passages (concept_id, passage_id) VALUES ($1, $2)', [
      concept,
      passage,
    ]);

  it('inactivates a concept without passages, keeps one with passages and one added by hand', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const f = factories(env.pool);
    const orphan = await f.concept(doc.subjectId, { name: 'Orfan' });
    const linked = await f.concept(doc.subjectId, { name: 'Legat' });
    const manual = await f.concept(doc.subjectId, { name: 'De mână', origin: 'manual' });
    await link(linked, doc.passages[0]!.id);

    expect(await service().deactivateConceptsWithoutPassages()).toBe(1);
    expect(await activeOf(orphan)).toBe(false);
    expect(await activeOf(linked)).toBe(true);
    expect(await activeOf(manual)).toBe(true);
    // a second run has nothing more to do
    expect(await service().deactivateConceptsWithoutPassages()).toBe(0);
  });

  it('the purge of a deleted document leaves its concepts inactive, with their progress', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const f = factories(env.pool);
    const concept = await f.concept(doc.subjectId, { name: 'Normalizare' });
    await link(concept, doc.passages[2]!.id);
    await env.pool.query(
      `INSERT INTO concept_progress (user_id, concept_id, mastery, status) VALUES ($1, $2, 70, 'in_progress')`,
      [doc.userId, concept],
    );
    await env.pool.query(`DELETE FROM passages WHERE document_id = $1`, [doc.documentId]); // what the purge cascades to

    expect(await service().deactivateConceptsWithoutPassages()).toBe(1);
    const { rows } = await env.pool.query('SELECT active FROM concepts WHERE id = $1', [concept]);
    expect(rows).toHaveLength(1); // not deleted
    expect(rows[0].active).toBe(false);
    const progress = await env.pool.query(
      'SELECT mastery FROM concept_progress WHERE concept_id = $1',
      [concept],
    );
    expect(progress.rows[0].mastery).toBe(70); // the history of the student is kept
  });

  it('an inactive concept is not counted for the subject (UC-04)', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const f = factories(env.pool);
    await f.concept(doc.subjectId, { name: 'Activ' });
    const gone = await f.concept(doc.subjectId, { name: 'Inactiv' });
    await env.pool.query('UPDATE concepts SET active = false WHERE id = $1', [gone]);
    const counts = await countSubjectConcepts(
      actorFromUser({ id: doc.userId, role: 'student' }),
      env.db,
      [doc.subjectId],
      'Europe/Chisinau',
    );
    expect(counts.get(doc.subjectId)?.concepts).toBe(1);
  });

  it('an analysis that finds the concept again links a passage and makes it active again', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const f = factories(env.pool);
    const concept = await f.concept(doc.subjectId, { name: 'Cheie primară' });
    await env.pool.query('UPDATE concepts SET active = false WHERE id = $1', [concept]);
    env.fake.enqueue('extract_concepts', {
      output: { concepts: [{ name: 'cheie primară', definition: 'x', passage_ids: [1] }] },
    });
    await service().analyseDocument({ documentId: doc.documentId }, new AbortController().signal);
    expect(await activeOf(concept)).toBe(true);
    expect((await env.pool.query('SELECT 1 FROM concepts')).rowCount).toBe(1); // no duplicate
  });

  it('is a task of the worker', () => {
    const tasks = analysisWorkerTasks(service());
    expect(tasks.map((t) => t.name)).toEqual(['analysis:deactivate-orphan-concepts']);
    expect(tasks[0]!.intervalMs).toBeGreaterThanOrEqual(60_000);
  });
});
