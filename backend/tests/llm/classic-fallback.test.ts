import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  classicCloze,
  classicExtractConcepts,
  classicFlashcards,
  classicSummary,
  normalizeForMatch,
  verifySource,
} from '../../src/modules/analysis/service.js';
import type { ClassicSentence } from '../../src/modules/analysis/service.js';
import { createDocumentsService } from '../../src/modules/documents/service.js';
import { createAnalysisService } from '../../src/modules/analysis/service.js';
import { DATABASE_COURSE, llmTestEnv, seedDocument } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * The classic fallback (docs/design/llm.md §8; ADR-0012): no model, no quota. Whatever it
 * produces cites an exact sentence of the document, so RB1 holds by construction.
 */
function sentencesOf(passages: string[][]): ClassicSentence[] {
  let id = 0;
  return passages.flatMap((sentences, passage) =>
    sentences.map((text) => ({ id: ++id, passageId: 100 + passage, text })),
  );
}
const SENTENCES = sentencesOf(DATABASE_COURSE);
const textOfPassage = (passageId: number) => DATABASE_COURSE[passageId - 100]!.join(' ');

function expectExactSentence(quote: string) {
  expect(
    SENTENCES.some((s) => s.text === quote),
    `"${quote}" is not a sentence of the document`,
  ).toBe(true);
}

describe('classic extraction of concepts', () => {
  const found = () => classicExtractConcepts(SENTENCES);

  it('finds concepts in a small course, and all of them are on the course', () => {
    const concepts = found();
    expect(concepts.length).toBeGreaterThan(0);
    const names = concepts.map((c) => normalizeForMatch(c.name));
    expect(names.some((n) => n.includes('primar'))).toBe(true);
  });

  it('every definition quote is an EXACT sentence of the document and contains the name of the concept', () => {
    for (const concept of found()) {
      expectExactSentence(concept.quote);
      expect(normalizeForMatch(concept.quote)).toContain(normalizeForMatch(concept.name));
    }
  });

  it('every concept points to passages where its sentence really is, and passes the source verification', () => {
    for (const concept of found()) {
      expect(concept.passageIds.length).toBeGreaterThan(0);
      const passages = DATABASE_COURSE.map((_, i) => ({
        id: 100 + i,
        text: textOfPassage(100 + i),
      }));
      const home = SENTENCES.find((s) => s.text === concept.quote)!.passageId;
      expect(concept.passageIds).toContain(home);
      expect(verifySource({ passages, passageId: home, quote: concept.quote })).toEqual({
        c2: true,
        c3: true,
      });
    }
  });

  it('names fit the schema (1–80 characters), definitions at most 300, no duplicates', () => {
    const seen = new Set<string>();
    for (const concept of found()) {
      expect(concept.name.length).toBeGreaterThanOrEqual(1);
      expect(concept.name.length).toBeLessThanOrEqual(80);
      expect(concept.definition.length).toBeLessThanOrEqual(300);
      const key = normalizeForMatch(concept.name);
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it('never returns more than 100 concepts, and respects a lower limit', () => {
    const big = sentencesOf(
      Array.from({ length: 40 }, (_, p) =>
        Array.from(
          { length: 10 },
          (_, s) => `Termenul unic${p}x${s} este o noțiune distinctă numărul ${p * 10 + s}.`,
        ),
      ),
    );
    expect(classicExtractConcepts(big).length).toBeLessThanOrEqual(100);
    expect(classicExtractConcepts(big, { limit: 7 }).length).toBeLessThanOrEqual(7);
  });

  it('is deterministic', () => {
    expect(classicExtractConcepts(SENTENCES)).toEqual(classicExtractConcepts(SENTENCES));
  });

  it('gives nothing, and does not fail, on an empty document', () => {
    expect(classicExtractConcepts([])).toEqual([]);
  });
});

describe('classic materials', () => {
  it('flashcards come from definition sentences "X este …" / "X reprezintă …"', () => {
    const cards = classicFlashcards(SENTENCES);
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.type).toBe('flashcard');
      expectExactSentence(card.quote);
      expect(card.statement).toMatch(/^Ce este .+\?$/);
      expect(card.answer).not.toBeNull();
    }
    const terms = cards.map((c) => normalizeForMatch(c.statement));
    expect(terms.some((t) => t.includes('primar'))).toBe(true);
    expect(terms.some((t) => t.includes('normaliz'))).toBe(true);
  });

  it('cloze questions are multiple choice with 4 options, the right one among them, distractors from other concepts', () => {
    const concepts = classicExtractConcepts(SENTENCES);
    const questions = classicCloze(SENTENCES, concepts);
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(q.type).toBe('multiple_choice');
      expectExactSentence(q.quote);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
      // the answer is the term removed from the sentence: put back, it gives the quote
      expect(normalizeForMatch(q.quote)).toContain(normalizeForMatch(q.answer!));
      expect(normalizeForMatch(q.statement)).not.toContain(normalizeForMatch(q.answer!));
    }
  });

  it('a summary has the highest scoring sentences, in the order of the document, all exact', () => {
    const summary = classicSummary(SENTENCES, 3);
    expect(summary).toHaveLength(3);
    const positions = summary.map((m) => SENTENCES.findIndex((s) => s.text === m.quote));
    for (const m of summary) {
      expect(m.type).toBe('summary');
      expectExactSentence(m.quote);
      expect(m.answer).toBeNull();
    }
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(new Set(positions).size).toBe(3);
  });

  it('a summary never asks for more sentences than the document has', () => {
    expect(classicSummary(SENTENCES, 1000)).toHaveLength(SENTENCES.length);
  });

  it('every classic material passes the SAME source verification as a model material (RB1)', () => {
    const passages = DATABASE_COURSE.map((_, i) => ({ id: 100 + i, text: textOfPassage(100 + i) }));
    const all = [
      ...classicFlashcards(SENTENCES),
      ...classicCloze(SENTENCES, classicExtractConcepts(SENTENCES)),
      ...classicSummary(SENTENCES, 3),
    ];
    expect(all.length).toBeGreaterThan(0);
    for (const m of all) {
      expect(verifySource({ passages, passageId: m.passageId, quote: m.quote })).toEqual({
        c2: true,
        c3: true,
      });
    }
  });
});

describe('when the fallback is used (docs/design/llm.md §8)', () => {
  let env: LlmTestEnv;
  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(async () => env.close());
  beforeEach(async () => {
    await env.pool.query('TRUNCATE llm_calls, concepts, documents, subjects, users CASCADE');
    env.fake.reset();
  });

  function analysis(limits = {}) {
    const documents = createDocumentsService({ config: env.config, db: env.db, log: env.log });
    return createAnalysisService({
      db: env.db,
      log: env.log,
      llm: env.service(limits),
      documents: {
        getStructureForAnalysis: documents.getStructureForAnalysis,
        getDocumentForAnalysis: async (id) => {
          const { rows } = await env.pool.query(
            'SELECT s.user_id, d.subject_id FROM documents d JOIN subjects s ON s.id = d.subject_id WHERE d.id = $1',
            [id],
          );
          return { userId: Number(rows[0].user_id), subjectId: Number(rows[0].subject_id) };
        },
      },
      batchMaxChars: 40_000,
    });
  }

  it('with the quota used up the model path fails, and the classic path then works without the model', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const service = analysis({ userCallsPerDay: 1 });
    await env.service({ userCallsPerDay: 1 }).extractConcepts(
      { userId: doc.userId, documentId: null },
      {
        passages: [{ id: 1, page: 1, text: 'consumă cota' }],
      },
    );
    env.fake.reset();
    const signal = new AbortController().signal;
    await expect(
      service.analyseDocument({ documentId: doc.documentId }, signal),
    ).rejects.toMatchObject({
      code: 'LLM_QUOTA_EXHAUSTED',
    });
    expect(env.fake.calls).toHaveLength(0);

    const { created } = await service.analyseDocumentClassic({ documentId: doc.documentId });
    expect(created).toBeGreaterThan(0);
    expect(env.fake.calls).toHaveLength(0); // the model was not touched
    const { rows } = await env.pool.query('SELECT origin FROM concepts WHERE subject_id = $1', [
      doc.subjectId,
    ]);
    expect(rows).toHaveLength(created);
    for (const row of rows) expect(row.origin).toBe('classic');
    // and it used no quota and wrote no journal row
    expect((await env.journal()).filter((r) => r.document_id === doc.documentId)).toEqual([]);
  });

  it('on request, with plenty of quota, it also works (explicit request)', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const { created } = await analysis().analyseDocumentClassic({ documentId: doc.documentId });
    expect(created).toBeGreaterThan(0);
    expect(env.fake.calls).toHaveLength(0);
  });

  it('each classic concept is linked to passages of THIS document only', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const stranger = await seedDocument(env.pool, DATABASE_COURSE);
    await analysis().analyseDocumentClassic({ documentId: doc.documentId });
    const { rows } = await env.pool.query(
      `SELECT cp.passage_id FROM concept_passages cp JOIN concepts c ON c.id = cp.concept_id WHERE c.subject_id = $1`,
      [doc.subjectId],
    );
    const own = new Set(doc.passages.map((p) => p.id));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(own.has(Number(row.passage_id))).toBe(true);
    const strangers = await env.pool.query(
      'SELECT count(*)::int AS n FROM concepts WHERE subject_id = $1',
      [stranger.subjectId],
    );
    expect(strangers.rows[0].n).toBe(0);
  });

  it('running it twice creates no duplicate (C4)', async () => {
    const doc = await seedDocument(env.pool, DATABASE_COURSE);
    const service = analysis();
    const first = await service.analyseDocumentClassic({ documentId: doc.documentId });
    const second = await service.analyseDocumentClassic({ documentId: doc.documentId });
    expect(second.created).toBe(0);
    const { rows } = await env.pool.query(
      'SELECT count(*)::int AS n FROM concepts WHERE subject_id = $1',
      [doc.subjectId],
    );
    expect(rows[0].n).toBe(first.created);
  });
});
