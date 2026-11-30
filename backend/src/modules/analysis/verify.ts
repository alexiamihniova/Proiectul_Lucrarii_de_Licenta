import { AppError } from '../../core/errors.js';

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

export function verifySource(_input: SourceCheckInput): SourceCheck {
  // STUB (Segment 3A): implemented by 3B.
  throw new AppError('NOT_IMPLEMENTED');
}
