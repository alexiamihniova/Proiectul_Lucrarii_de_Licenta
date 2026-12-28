import { and, eq, inArray, ne, notExists, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { conceptPassages, concepts } from '../../db/schema/index.js';

/**
 * Queries on `concepts` and `concept_passages` — the only code that touches these tables.
 * Passages and sentences are read through the `documents` service, never from here.
 */
export interface NewConcept {
  name: string;
  definition: string;
  passageIds: number[];
  origin: 'model' | 'classic';
}

export function createAnalysisRepository(db: Database) {
  const orm = db.orm;
  return {
    /** Every concept of a subject, inactive ones included (Q57: a match reactivates it). */
    async conceptsOfSubject(subjectId: number): Promise<{ id: number; name: string }[]> {
      return orm
        .select({ id: concepts.id, name: concepts.name })
        .from(concepts)
        .where(eq(concepts.subjectId, subjectId));
    },

    /**
     * Q57: a concept that has no passage left (its document was purged) is made inactive, not
     * deleted: the progress of the student stays. A concept added by hand is left alone (its rules
     * are those of the concept routes, Segment 3C). Returns how many were made inactive.
     *
     * Safe with an analysis running at the same time and with several instances: one statement,
     * and a row that another transaction holds (an analysis that is linking a passage to it) is
     * SKIPPED, not waited for. Without that, the task would not see the uncommitted link, would
     * wait for the lock, and would inactivate a concept that has a passage a moment later. A
     * concept created by an analysis that has not committed is not visible at all. What is skipped
     * is looked at again by the next run.
     */
    async deactivateWithoutPassages(): Promise<number> {
      const candidates = orm
        .select({ id: concepts.id })
        .from(concepts)
        .where(
          and(
            eq(concepts.active, true),
            ne(concepts.origin, 'manual'),
            notExists(
              orm
                .select({ one: sql`1` })
                .from(conceptPassages)
                .where(eq(conceptPassages.conceptId, concepts.id)),
            ),
          ),
        )
        .for('update', { skipLocked: true });
      const changed = await orm
        .update(concepts)
        .set({ active: false })
        .where(inArray(concepts.id, candidates))
        .returning({ id: concepts.id });
      return changed.length;
    },

    /** How many of these passages have at least one concept (the extraction cache, llm.md §4). */
    async countLinkedPassages(passageIds: number[]): Promise<number> {
      if (passageIds.length === 0) return 0;
      const rows = await orm
        .selectDistinct({ passageId: conceptPassages.passageId })
        .from(conceptPassages)
        .where(inArray(conceptPassages.passageId, passageIds));
      return rows.length;
    },

    /**
     * Saves everything in one transaction: new concepts with their passages, and the new passages
     * of existing concepts (which become active again, Q57). A pair already linked is left as it is.
     * Returns the ids of the created concepts.
     */
    async saveExtraction(input: {
      subjectId: number;
      create: NewConcept[];
      link: { conceptId: number; passageIds: number[] }[];
    }): Promise<number[]> {
      return orm.transaction(async (tx) => {
        const createdIds: number[] = [];
        for (const concept of input.create) {
          const [row] = await tx
            .insert(concepts)
            .values({
              subjectId: input.subjectId,
              name: concept.name,
              definition: concept.definition,
              origin: concept.origin,
            })
            .returning({ id: concepts.id });
          createdIds.push(row!.id);
          if (concept.passageIds.length > 0) {
            await tx
              .insert(conceptPassages)
              .values(concept.passageIds.map((passageId) => ({ conceptId: row!.id, passageId })))
              .onConflictDoNothing();
          }
        }
        for (const link of input.link) {
          if (link.passageIds.length === 0) continue;
          await tx
            .insert(conceptPassages)
            .values(link.passageIds.map((passageId) => ({ conceptId: link.conceptId, passageId })))
            .onConflictDoNothing();
          await tx.update(concepts).set({ active: true }).where(eq(concepts.id, link.conceptId));
        }
        return createdIds;
      });
    },
  };
}

export type AnalysisRepository = ReturnType<typeof createAnalysisRepository>;
