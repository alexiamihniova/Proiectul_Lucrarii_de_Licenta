import type { ExtractConceptsOutput } from '../llm/service.js';
import { normalizeForMatch } from './normalize.js';
import { decideConcept } from './rules.js';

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

/** Same concept = same normalised name, ignoring quotes around it. Diacritics count. */
export function conceptKey(name: string): string {
  return normalizeForMatch(name)
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function addUnique(target: number[], ids: readonly number[]): void {
  for (const id of ids) if (!target.includes(id)) target.push(id);
}

export function selectConcepts(input: ConceptSelectionInput): ConceptSelection {
  const limit = input.limit ?? MAX_CONCEPTS_PER_DOCUMENT;
  const create: ConceptSelection['create'] = [];
  const link = new Map<number, number[]>();
  const existing = new Map<string, number>();
  for (const concept of input.existingConcepts) existing.set(conceptKey(concept.name), concept.id);
  const created = new Map<string, ConceptSelection['create'][number]>();
  let received = 0;
  let accepted = 0;

  for (const reply of input.replies) {
    for (const concept of reply.concepts) {
      received += 1;
      const validIds: number[] = [];
      addUnique(
        validIds,
        concept.passage_ids.filter((id) => input.documentPassageIds.has(id)),
      );
      const key = conceptKey(concept.name);
      const existingId = existing.get(key);
      const earlier = created.get(key);
      const { rule } = decideConcept({
        c1: true, // the reply already passed the schema (K1 is the caller's retry)
        c4: existingId === undefined && earlier === undefined,
        c2: validIds.length > 0,
      });
      if (rule === 'K3' || validIds.length === 0) continue;
      if (rule === 'K2') {
        accepted += 1;
        if (existingId !== undefined) {
          const ids = link.get(existingId) ?? [];
          addUnique(ids, validIds);
          link.set(existingId, ids);
        } else if (earlier) {
          addUnique(earlier.passageIds, validIds);
        }
        continue;
      }
      // K4: a new concept, as long as the limit allows
      if (create.length >= limit) continue;
      accepted += 1;
      const fresh = { name: concept.name, definition: concept.definition, passageIds: validIds };
      create.push(fresh);
      created.set(key, fresh);
    }
  }
  return {
    create,
    link: [...link].map(([conceptId, passageIds]) => ({ conceptId, passageIds })),
    received,
    accepted,
  };
}
