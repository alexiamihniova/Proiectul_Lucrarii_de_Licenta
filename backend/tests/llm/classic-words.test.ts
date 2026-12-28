import { describe, expect, it } from 'vitest';
import {
  classicExtractConcepts,
  classicFlashcards,
  normalizeForMatch,
} from '../../src/modules/analysis/service.js';
import type { ClassicSentence } from '../../src/modules/analysis/service.js';

/**
 * Function words are never a concept (docs/design/llm.md §8): "fel" from "la fel", or a name made
 * only of articles, pronouns and prepositions, says nothing about the course.
 */
const sentences = (...texts: string[]): ClassicSentence[] =>
  texts.map((text, i) => ({ id: i + 1, passageId: 10 + Math.floor(i / 2), text }));
const namesOf = (list: ClassicSentence[]) =>
  classicExtractConcepts(list).map((c) => normalizeForMatch(c.name));

describe('classic method: function words', () => {
  it('"fel" from "la fel" is not a concept, however often it occurs', () => {
    const list = sentences(
      'Indexul accelerează căutarea la fel ca un cuprins.',
      'Cheia primară funcționează la fel pentru fiecare tabel.',
      'Joncțiunea combină tabele la fel de rapid ca indexul.',
      'La fel se întâmplă cu normalizarea datelor.',
    );
    expect(namesOf(list)).not.toContain('fel');
    for (const name of namesOf(list)) expect(name.split(' ')).not.toEqual(['la', 'fel']);
  });

  it('a name made only of function words is refused, also as the term of a definition', () => {
    const list = sentences(
      'Ea este la fel ca și el.',
      'Acesta este un lucru care se știe.',
      'Cu toate acestea ea este la fel.',
    );
    expect(classicExtractConcepts(list)).toEqual([]);
    expect(classicFlashcards(list)).toEqual([]);
  });

  it('real terms are kept next to the function words', () => {
    const list = sentences(
      'Cheia primară este un atribut care identifică un rând.',
      'Cheia primară nu poate avea valori nule.',
    );
    expect(namesOf(list).some((name) => name.includes('primar'))).toBe(true);
  });
});
