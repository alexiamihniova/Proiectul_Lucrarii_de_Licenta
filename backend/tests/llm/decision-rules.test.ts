import { describe, expect, it } from 'vitest';
import { decideConcept, decideMaterial } from '../../src/modules/analysis/service.js';

/**
 * Dosar, Tabelul 4.2 (the complete decision table, 16 combinations), transcribed row by row.
 * Order of the columns in the Dosar: C1, C4, C2, C3. Order of testing: C1, C4, C2, C3.
 * Traceability: RF9, RF10, C-13, C-14, C-15; UC-06, UC-17; docs/design/llm.md §6.
 */
type Row = [
  nr: number,
  c1: boolean,
  c4: boolean,
  c2: boolean,
  c3: boolean,
  action: string,
  rule: string,
];
const T = true;
const F = false;
const TABLE_4_2: Row[] = [
  [1, T, T, T, T, 'A1', 'R5'],
  [2, T, T, T, F, 'A2', 'R4'],
  [3, T, T, F, T, 'A2', 'R3'],
  [4, T, T, F, F, 'A2', 'R3'],
  [5, T, F, T, T, 'A4', 'R2'],
  [6, T, F, T, F, 'A4', 'R2'],
  [7, T, F, F, T, 'A4', 'R2'],
  [8, T, F, F, F, 'A4', 'R2'],
  [9, F, T, T, T, 'A3', 'R1'],
  [10, F, T, T, F, 'A3', 'R1'],
  [11, F, T, F, T, 'A3', 'R1'],
  [12, F, T, F, F, 'A3', 'R1'],
  [13, F, F, T, T, 'A3', 'R1'],
  [14, F, F, T, F, 'A3', 'R1'],
  [15, F, F, F, T, 'A3', 'R1'],
  [16, F, F, F, F, 'A3', 'R1'],
];

describe('the decision rule for a generated material (Dosar, Tabelul 4.2)', () => {
  it('the table has all 16 combinations, each exactly once', () => {
    const keys = new Set(TABLE_4_2.map(([, c1, c4, c2, c3]) => `${c1}${c4}${c2}${c3}`));
    expect(TABLE_4_2).toHaveLength(16);
    expect(keys.size).toBe(16);
  });

  it.each(TABLE_4_2)(
    'combination %i (C1=%s, C4=%s, C2=%s, C3=%s) → %s, %s',
    (_nr, c1, c4, c2, c3, action, rule) => {
      expect(decideMaterial({ c1, c4, c2, c3 })).toEqual({ rule, action });
    },
  );

  it('the compressed table 4.3 covers 8 + 4 + 2 + 1 + 1 combinations', () => {
    const count = (rule: string) => TABLE_4_2.filter((row) => row[6] === rule).length;
    expect([count('R1'), count('R2'), count('R3'), count('R4'), count('R5')]).toEqual([
      8, 4, 2, 1, 1,
    ]);
  });

  it('a material is saved (A1) only when every condition holds: nothing unverified is kept (RB1, C-15)', () => {
    for (const [, c1, c4, c2, c3] of TABLE_4_2) {
      const { action } = decideMaterial({ c1, c4, c2, c3 });
      expect(action === 'A1').toBe(c1 && c4 && c2 && c3);
    }
  });
});

/**
 * The adapted rule for concepts (docs/design/llm.md §7, decided with Q55): a concept has no
 * quote, so there is no C3. This is SEPARATE from the 16 combinations above.
 */
describe('the adapted decision rule for a concept (K1–K4)', () => {
  const cases: [string, { c1: boolean; c4: boolean; c2: boolean }, string, string][] = [
    ['invalid format, nothing else matters (K1)', { c1: false, c4: true, c2: true }, 'K1', 'A3'],
    ['invalid format and a duplicate (K1)', { c1: false, c4: false, c2: false }, 'K1', 'A3'],
    [
      'valid format, name already exists (K2): no new concept',
      { c1: true, c4: false, c2: true },
      'K2',
      'A4',
    ],
    [
      'valid format, name exists, passages invalid (K2)',
      { c1: true, c4: false, c2: false },
      'K2',
      'A4',
    ],
    ['new name, no valid passage (K3): rejected', { c1: true, c4: true, c2: false }, 'K3', 'A2'],
    ['new name, valid passage (K4): saved', { c1: true, c4: true, c2: true }, 'K4', 'A1'],
  ];
  it.each(cases)('%s', (_label, conditions, rule, action) => {
    expect(decideConcept(conditions)).toEqual({ rule, action });
  });
});
