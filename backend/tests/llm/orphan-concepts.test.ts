import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actorFromUser } from '../../src/core/actor.js';
import { createAnalysisRepository } from '../../src/modules/analysis/repository.js';
import { analysisWorkerTasks, createAnalysisService } from '../../src/modules/analysis/service.js';
import type { Database } from '../../src/db/client.js';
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

  const progressOf = async (concept: number) =>
    (
      await env.pool.query('SELECT mastery, status FROM concept_progress WHERE concept_id = $1', [
        concept,
      ])
    ).rows;
  const addProgress = (userId: number, concept: number) =>
    env.pool.query(
      `INSERT INTO concept_progress (user_id, concept_id, mastery, status) VALUES ($1, $2, 70, 'in_progress')`,
      [userId, concept],
    );

  describe('an inactive concept comes back (question 1)', () => {
    it('a NEW document of the subject that mentions it makes it active again, with its progress', async () => {
      const first = await seedDocument(env.pool, DATABASE_COURSE);
      const concept = await factories(env.pool).concept(first.subjectId, {
        name: 'Cheie primară',
      });
      await addProgress(first.userId, concept);
      await env.pool.query('UPDATE concepts SET active = false WHERE id = $1', [concept]);
      const second = await seedDocument(env.pool, DATABASE_COURSE, {
        userId: first.userId,
        subjectId: first.subjectId,
      });
      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'Cheie primară', definition: 'x', passage_ids: [1] }] },
      });
      await service().analyseDocument(
        { documentId: second.documentId },
        new AbortController().signal,
      );

      expect(await activeOf(concept)).toBe(true);
      expect((await env.pool.query('SELECT 1 FROM concepts')).rowCount).toBe(1);
      expect(await progressOf(concept)).toEqual([{ mastery: 70, status: 'in_progress' }]);
    });

    it('a REPROCESSING that gives the document new passages does the same, past the extraction cache', async () => {
      const doc = await seedDocument(env.pool, DATABASE_COURSE);
      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'Cheie primară', definition: 'x', passage_ids: [1] }] },
      });
      await service().analyseDocument({ documentId: doc.documentId }, new AbortController().signal);
      const { rows } = await env.pool.query('SELECT id FROM concepts');
      const concept = rows[0].id as number;
      await addProgress(doc.userId, concept);

      // the reprocessing builds the structure again: the old passages (and their links) are gone
      await env.pool.query('DELETE FROM passages WHERE document_id = $1', [doc.documentId]);
      const text = DATABASE_COURSE[0]!.join(' ');
      const f = factories(env.pool);
      const passageId = await f.passage(doc.documentId, {
        position: 0,
        page: 1,
        start_offset: 0,
        end_offset: text.length,
        text,
      });
      await f.sentence(doc.documentId, passageId, {
        position: 0,
        paragraph: 0,
        page: 1,
        start_offset: 0,
        end_offset: text.length,
        text,
      });
      expect(await service().deactivateConceptsWithoutPassages()).toBe(1);
      expect(await activeOf(concept)).toBe(false);
      expect(await progressOf(concept)).toHaveLength(1); // the history stays while it is inactive

      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'Cheie primară', definition: 'x', passage_ids: [1] }] },
      });
      await service().analyseDocument({ documentId: doc.documentId }, new AbortController().signal);

      expect(await activeOf(concept)).toBe(true);
      expect((await env.pool.query('SELECT 1 FROM concepts')).rowCount).toBe(1);
      expect(await progressOf(concept)).toEqual([{ mastery: 70, status: 'in_progress' }]);
    });
  });

  describe('the task and an analysis at the same time (questions 2 and 3)', () => {
    it('does not inactivate a concept created by an analysis that has not committed yet', async () => {
      const doc = await seedDocument(env.pool, DATABASE_COURSE);
      const tx = await env.pool.connect();
      try {
        await tx.query('BEGIN');
        const { rows } = await tx.query(
          `INSERT INTO concepts (subject_id, name, definition, origin) VALUES ($1, 'Nou', 'x', 'model') RETURNING id`,
          [doc.subjectId],
        );
        // the concept is not visible yet, the links are not written yet
        expect(await service().deactivateConceptsWithoutPassages()).toBe(0);
        await tx.query('INSERT INTO concept_passages (concept_id, passage_id) VALUES ($1, $2)', [
          rows[0].id,
          doc.passages[0]!.id,
        ]);
        await tx.query('COMMIT');
        expect(await activeOf(rows[0].id)).toBe(true);
        expect(await service().deactivateConceptsWithoutPassages()).toBe(0);
        expect(await activeOf(rows[0].id)).toBe(true);
      } finally {
        await tx.query('ROLLBACK').catch(() => undefined);
        tx.release();
      }
    });

    it('does not inactivate a concept that an analysis links at that very moment', async () => {
      const doc = await seedDocument(env.pool, DATABASE_COURSE);
      // an active concept with no passage (its old document was purged, the task has not run yet)
      const concept = await factories(env.pool).concept(doc.subjectId, { name: 'Vechi' });
      const tx = await env.pool.connect();
      try {
        await tx.query('BEGIN');
        // what `saveExtraction` does for an existing concept
        await tx.query('INSERT INTO concept_passages (concept_id, passage_id) VALUES ($1, $2)', [
          concept,
          doc.passages[0]!.id,
        ]);
        await tx.query('UPDATE concepts SET active = true WHERE id = $1', [concept]);
        // the row is held by the analysis: the task skips it and does not wait for it
        expect(await service().deactivateConceptsWithoutPassages()).toBe(0);
        await tx.query('COMMIT');
      } finally {
        await tx.query('ROLLBACK').catch(() => undefined); // never hand a client back in a transaction
        tx.release();
      }
      expect(await activeOf(concept)).toBe(true);
    });

    it('is idempotent and safe with several instances at the same time', async () => {
      const doc = await seedDocument(env.pool, DATABASE_COURSE);
      const f = factories(env.pool);
      for (let i = 0; i < 6; i += 1) await f.concept(doc.subjectId, { name: `Orfan ${i}` });
      const kept = await f.concept(doc.subjectId, { name: 'Legat' });
      await link(kept, doc.passages[0]!.id);

      // an instance skips the rows another one is working on: one round may leave some for the
      // next, but no concept is inactivated twice and none is lost
      const concurrent = await Promise.all(
        Array.from({ length: 5 }, () => service().deactivateConceptsWithoutPassages()),
      );
      let total = concurrent.reduce((a, b) => a + b, 0);
      expect(total).toBeLessThanOrEqual(6);
      total += await service().deactivateConceptsWithoutPassages();
      expect(total).toBe(6);
      expect(await service().deactivateConceptsWithoutPassages()).toBe(0);
      expect(await activeOf(kept)).toBe(true);
      expect((await env.pool.query('SELECT 1 FROM concepts WHERE active')).rowCount).toBe(1);
    });
  });

  describe('the opposite order and the invariant (question 1 of the second round)', () => {
    const waitUntilBlocked = async () => {
      // poll with a deadline, no fixed sleep: a session is waiting for a lock
      for (let i = 0; i < 300; i += 1) {
        const { rowCount } = await env.pool.query(
          `SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        );
        if (rowCount) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error('nobody waited for the lock');
    };

    it('the task holds the concept first, the analysis waits at the link: the concept ends active', async () => {
      const doc = await seedDocument(env.pool, DATABASE_COURSE);
      const concept = await factories(env.pool).concept(doc.subjectId, { name: 'Cheie primară' });
      await addProgress(doc.userId, concept);

      let taskHolds!: () => void;
      const held = new Promise<void>((resolve) => (taskHolds = resolve));
      let taskCommits!: () => void;
      const mayCommit = new Promise<void>((resolve) => (taskCommits = resolve));
      // the very statement of the task, in a transaction that stays open: the row is locked
      // and already set to inactive, not yet committed
      const task = env.db.orm.transaction(async (tx) => {
        const changed = await createAnalysisRepository({
          ...env.db,
          orm: tx,
        } as Database).deactivateWithoutPassages();
        taskHolds();
        await mayCommit;
        return changed;
      });
      await held;

      env.fake.enqueue('extract_concepts', {
        output: { concepts: [{ name: 'cheie primară', definition: 'x', passage_ids: [1] }] },
      });
      const analysis = service().analyseDocument(
        { documentId: doc.documentId },
        new AbortController().signal,
      );
      await waitUntilBlocked(); // the analysis wrote the link and waits to set `active`
      taskCommits();
      expect(await task).toBe(1);
      await analysis;

      expect(await activeOf(concept)).toBe(true);
      expect(
        (await env.pool.query('SELECT 1 FROM concept_passages WHERE concept_id = $1', [concept]))
          .rowCount,
      ).toBe(1);
      expect(await progressOf(concept)).toEqual([{ mastery: 70, status: 'in_progress' }]);
    });

    it('after the task and several analyses at the same time, no concept with passages is inactive', async () => {
      const first = await seedDocument(env.pool, DATABASE_COURSE);
      const f = factories(env.pool);
      const names = ['Alfa', 'Beta', 'Gama', 'Delta'];
      // active concepts whose old passages are gone: exactly what the task looks for
      for (const name of names) await f.concept(first.subjectId, { name });
      const documents = [first.documentId];
      for (let i = 1; i < names.length; i += 1) {
        const next = await seedDocument(env.pool, DATABASE_COURSE, {
          userId: first.userId,
          subjectId: first.subjectId,
        });
        documents.push(next.documentId);
      }
      // each reply links one of the concepts (which reply reaches which document does not matter)
      for (const name of names) {
        env.fake.enqueue('extract_concepts', {
          output: { concepts: [{ name, definition: 'x', passage_ids: [1] }] },
        });
      }

      let analysing = true;
      const spinners = Array.from({ length: 3 }, async () => {
        while (analysing) await service().deactivateConceptsWithoutPassages();
      });
      try {
        await Promise.all(
          documents.map((documentId) =>
            service().analyseDocument({ documentId }, new AbortController().signal),
          ),
        );
      } finally {
        analysing = false;
        await Promise.all(spinners);
      }

      const wrong = await env.pool.query(
        `SELECT c.name FROM concepts c WHERE NOT c.active
           AND EXISTS (SELECT 1 FROM concept_passages cp WHERE cp.concept_id = c.id)`,
      );
      expect(wrong.rows).toEqual([]); // the invariant
      expect((await env.pool.query('SELECT 1 FROM concepts WHERE active')).rowCount).toBe(
        names.length,
      );
    });
  });

  it('is a task of the worker', () => {
    const tasks = analysisWorkerTasks(service());
    expect(tasks.map((t) => t.name)).toEqual(['analysis:deactivate-orphan-concepts']);
    expect(tasks[0]!.intervalMs).toBeGreaterThanOrEqual(60_000);
  });
});
