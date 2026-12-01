import { normalizeForMatch } from './normalize.js';

/**
 * Source verification (RB1) as a pure function: the ONE implementation (rule 7), used by the
 * concept extraction and by `content`. The caller loads the passages of the document; this
 * function touches no database (docs/design/llm.md §5).
 */
export interface SourceCheckInput {
  /** The passages of THE document being checked; nothing else counts as "in the document". */
  passages: ReadonlyArray<{ id: number; text: string }>;
  passageId: number;
  quote: string;
}

export interface SourceCheck {
  /** C2: the passage exists in the document. */
  c2: boolean;
  /** C3: the normalised quote is found in the normalised text of THAT passage. False when c2 is false. */
  c3: boolean;
}

export function verifySource(input: SourceCheckInput): SourceCheck {
  const passage = input.passages.find((candidate) => candidate.id === input.passageId);
  if (!passage) return { c2: false, c3: false };
  const quote = normalizeForMatch(input.quote);
  // an empty quote proves nothing: `includes('')` would be true for any passage
  const c3 = quote.length > 0 && normalizeForMatch(passage.text).includes(quote);
  return { c2: true, c3 };
}
