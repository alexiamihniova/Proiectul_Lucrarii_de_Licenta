import { AppError } from '../../core/errors.js';

/**
 * The classic fallback (docs/design/llm.md §8): no model, no quota. Pure functions over the
 * sentences of a document. EVERY result cites an exact sentence of the document: `quote` is
 * the text of one sentence, so source verification holds by construction (and still goes
 * through `verifySource`).
 *
 * Content (Segment 4) calls these through the analysis service and saves the results with
 * `origin = 'classic'`.
 */
export interface ClassicSentence {
  id: number;
  passageId: number;
  text: string;
}

export interface ClassicConcept {
  name: string;
  definition: string;
  /** The sentence that serves as the definition. */
  quote: string;
  passageIds: number[];
}

export interface ClassicMaterial {
  type: 'summary' | 'flashcard' | 'multiple_choice';
  statement: string;
  answer: string | null;
  options: string[] | null;
  passageId: number;
  /** A sentence of the document, character for character. */
  quote: string;
}

/** Term score (TF-IDF over sentences) and frequent noun phrases. At most `limit` concepts (≤ 100). */
export function classicExtractConcepts(
  _sentences: ReadonlyArray<ClassicSentence>,
  _options?: { limit?: number },
): ClassicConcept[] {
  // STUB (Segment 3A): implemented by 3B.
  throw new AppError('NOT_IMPLEMENTED');
}

/** Definition sentences "X este …" / "X reprezintă …" → flashcards (statement: "Ce este X?"). */
export function classicFlashcards(_sentences: ReadonlyArray<ClassicSentence>): ClassicMaterial[] {
  // STUB (Segment 3A): implemented by Segment 4 / 3B.
  throw new AppError('NOT_IMPLEMENTED');
}

/**
 * "Complete" questions: the term is removed from a sentence; the 3 distractors are terms of
 * OTHER concepts of the same document.
 */
export function classicCloze(
  _sentences: ReadonlyArray<ClassicSentence>,
  _concepts: ReadonlyArray<ClassicConcept>,
): ClassicMaterial[] {
  // STUB (Segment 3A): implemented by Segment 4 / 3B.
  throw new AppError('NOT_IMPLEMENTED');
}

/** The `count` sentences with the highest score, in the order of the document. */
export function classicSummary(
  _sentences: ReadonlyArray<ClassicSentence>,
  _count: number,
): ClassicMaterial[] {
  // STUB (Segment 3A): implemented by Segment 4 / 3B.
  throw new AppError('NOT_IMPLEMENTED');
}
