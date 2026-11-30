import { AppError } from '../../core/errors.js';
import type { ExtractConceptsOutput } from '../llm/service.js';

/** RF7: at most this many concepts per document. */
export const MAX_CONCEPTS_PER_DOCUMENT = 100;

/**
 * Pure part of concept extraction (docs/design/llm.md §7): from the replies of the model
 * (one per batch) it decides what is saved. No database, no model.
 *
 *  - C2 per id: ids that are not passages of THIS document are dropped; a concept left with
 *    no valid id is rejected (K3);
 *  - C4: a name (normalised) that already exists in the subject, or earlier in this run, does
 *    not create a concept; its valid passages are linked to the existing one (K2);
 *  - at most `limit` new concepts, in the order of the model, after deduplication.
 */
export interface ConceptSelectionInput {
  replies: ExtractConceptsOutput[];
  /** Ids of the passages of the document being analysed. */
  documentPassageIds: ReadonlySet<number>;
  /** Names already in the subject (not normalised), with their ids. */
  existingConcepts: ReadonlyArray<{ id: number; name: string }>;
  limit?: number;
}

export interface ConceptSelection {
  /** New concepts to create (K4), with their valid passage ids, without repeats. */
  create: { name: string; definition: string; passageIds: number[] }[];
  /** Existing concepts that get more passages (K2). */
  link: { conceptId: number; passageIds: number[] }[];
  /** Counters for `llm_calls.items_received` / `items_accepted`. */
  received: number;
  accepted: number;
}

export function selectConcepts(_input: ConceptSelectionInput): ConceptSelection {
  // STUB (Segment 3A): implemented by 3B.
  throw new AppError('NOT_IMPLEMENTED');
}
