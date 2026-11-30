import { describe, expect, it } from 'vitest';
import { MAX_CONCEPTS_PER_DOCUMENT, selectConcepts } from '../../src/modules/analysis/service.js';
import type { ExtractConceptsOutput } from '../../src/modules/llm/service.js';

/**
 * RF7 (at most 100 concepts, no duplicates), RF9/RB1 (a concept without a verified passage is
 * never saved), Q47; docs/design/llm.md §7.
 */
const document = new Set([11, 12, 13]);
const concept = (name: string, passage_ids: number[], definition = 'o definiție') => ({
  name,
  definition,
  passage_ids,
});
const reply = (...concepts: ExtractConceptsOutput['concepts']): ExtractConceptsOutput => ({
  concepts,
});

describe('selectConcepts', () => {
  it('creates a concept with its valid passages (K4)', () => {
    const result = selectConcepts({
      replies: [reply(concept('Cheie primară', [11, 12]))],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create).toEqual([
      { name: 'Cheie primară', definition: 'o definiție', passageIds: [11, 12] },
    ]);
    expect(result.link).toEqual([]);
    expect(result).toMatchObject({ received: 1, accepted: 1 });
  });

  it('drops invented passage ids and keeps the valid ones of the same concept', () => {
    const result = selectConcepts({
      replies: [reply(concept('JOIN', [12, 9999, 13]))],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create[0]!.passageIds).toEqual([12, 13]);
  });

  it('rejects a concept whose every passage id is invented or from another document (K3), and counts it as received', () => {
    const result = selectConcepts({
      replies: [reply(concept('Fantomă', [9999, 8888]), concept('Reală', [11]))],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create.map((c) => c.name)).toEqual(['Reală']);
    expect(result).toMatchObject({ received: 2, accepted: 1 });
  });

  it('removes repeated passage ids of one concept', () => {
    const result = selectConcepts({
      replies: [reply(concept('Index', [11, 11, 12, 11]))],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create[0]!.passageIds).toEqual([11, 12]);
  });

  it('merges duplicates in one reply by normalised name (case, spaces, quotes at the ends), keeping the passages of all', () => {
    const result = selectConcepts({
      replies: [
        reply(
          concept('Cheie  primară', [11]),
          concept('CHEIE PRIMARĂ', [12]),
          concept('„cheie primară”', [13]),
        ),
      ],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create).toHaveLength(1);
    expect(result.create[0]!.name).toBe('Cheie  primară'); // the first one wins
    expect(result.create[0]!.passageIds).toEqual([11, 12, 13]);
  });

  it('merges duplicates between batches', () => {
    const result = selectConcepts({
      replies: [
        reply(concept('Normalizare', [11])),
        reply(concept('normalizare', [12]), concept('Index', [13])),
      ],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create.map((c) => c.name)).toEqual(['Normalizare', 'Index']);
    expect(result.create[0]!.passageIds).toEqual([11, 12]);
  });

  it('does not treat names that differ by a diacritic as equal', () => {
    const result = selectConcepts({
      replies: [reply(concept('Țară', [11]), concept('Tara', [12]))],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result.create).toHaveLength(2);
  });

  it('an existing concept of the subject is not created again: the passages are linked to it (K2, Q47)', () => {
    const result = selectConcepts({
      replies: [reply(concept('cheie primară', [12, 13]), concept('Index', [11]))],
      documentPassageIds: document,
      existingConcepts: [{ id: 77, name: 'Cheie primară' }],
    });
    expect(result.create.map((c) => c.name)).toEqual(['Index']);
    expect(result.link).toEqual([{ conceptId: 77, passageIds: [12, 13] }]);
  });

  it('a duplicate of an existing concept with no valid passage links nothing', () => {
    const result = selectConcepts({
      replies: [reply(concept('Cheie primară', [9999]))],
      documentPassageIds: document,
      existingConcepts: [{ id: 77, name: 'Cheie primară' }],
    });
    expect(result.create).toEqual([]);
    expect(result.link).toEqual([]);
  });

  it('keeps at most 100 new concepts, the first ones in the order of the model (RF7)', () => {
    const many = Array.from({ length: 130 }, (_, i) => concept(`Concept ${i + 1}`, [11]));
    const result = selectConcepts({
      replies: [reply(...many.slice(0, 100)), reply(...many.slice(100))],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(MAX_CONCEPTS_PER_DOCUMENT).toBe(100);
    expect(result.create).toHaveLength(100);
    expect(result.create[0]!.name).toBe('Concept 1');
    expect(result.create[99]!.name).toBe('Concept 100');
  });

  it('duplicates do not use up the limit', () => {
    const replies = [
      reply(...Array.from({ length: 100 }, () => concept('Același', [11]))),
      reply(concept('Altul', [12])),
    ];
    const result = selectConcepts({ replies, documentPassageIds: document, existingConcepts: [] });
    expect(result.create.map((c) => c.name)).toEqual(['Același', 'Altul']);
  });

  it('an empty reply gives nothing and is not an error (Q52: a document may have no concepts)', () => {
    const result = selectConcepts({
      replies: [reply()],
      documentPassageIds: document,
      existingConcepts: [],
    });
    expect(result).toEqual({ create: [], link: [], received: 0, accepted: 0 });
  });
});
