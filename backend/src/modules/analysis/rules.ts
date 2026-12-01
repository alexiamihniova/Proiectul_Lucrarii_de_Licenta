/**
 * Decision rules of the Dosar (Tabele 4.1–4.3, Figura 4.1), as pure functions.
 * docs/design/llm.md §6 (materials) and §7 (concepts).
 */

/** A1 save as verified · A2 reject (M09, counted for RF23) · A3 retry (≤ 2, then M07) · A4 ignore duplicate. */
export type MaterialAction = 'A1' | 'A2' | 'A3' | 'A4';
export type MaterialRule = 'R1' | 'R2' | 'R3' | 'R4' | 'R5';

export interface MaterialConditions {
  /** C1: the reply has the required JSON format. */
  c1: boolean;
  /** C4: the material is new (none exists for the same concept and type). */
  c4: boolean;
  /** C2: the passage exists in the student's document. */
  c2: boolean;
  /** C3: the quote is found in the passage. */
  c3: boolean;
}

/** Tabelul 4.2. The tests walk all 16 combinations. Order of testing: C1, C4, C2, C3. */
export function decideMaterial(conditions: MaterialConditions): {
  rule: MaterialRule;
  action: MaterialAction;
} {
  if (!conditions.c1) return { rule: 'R1', action: 'A3' };
  if (!conditions.c4) return { rule: 'R2', action: 'A4' };
  if (!conditions.c2) return { rule: 'R3', action: 'A2' };
  if (!conditions.c3) return { rule: 'R4', action: 'A2' };
  return { rule: 'R5', action: 'A1' };
}

export type ConceptRule = 'K1' | 'K2' | 'K3' | 'K4';

/**
 * The adapted rule for concepts (no quote, so no C3). K1 C1=no → A3; K2 C4=no → A4 (no new
 * concept, links are added to the existing one); K3 no valid passage → A2; K4 → A1.
 */
export function decideConcept(conditions: Omit<MaterialConditions, 'c3'>): {
  rule: ConceptRule;
  action: MaterialAction;
} {
  if (!conditions.c1) return { rule: 'K1', action: 'A3' };
  if (!conditions.c4) return { rule: 'K2', action: 'A4' };
  if (!conditions.c2) return { rule: 'K3', action: 'A2' };
  return { rule: 'K4', action: 'A1' };
}
