import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { llmTestEnv } from './helpers.js';
import type { LlmTestEnv } from './helpers.js';

/**
 * RF23, docs/design/llm.md §10: a journal row holds metadata only. The structure of the table
 * is the guarantee: there is no column that could hold a prompt, a passage or a reply.
 */
describe('the llm_calls journal', () => {
  let env: LlmTestEnv;
  beforeAll(async () => {
    env = await llmTestEnv();
  });
  afterAll(() => env.close());

  it('has only the columns of the design: identifiers, codes, counters, version and time', async () => {
    const { rows } = await env.pool.query(
      `SELECT column_name, data_type, character_maximum_length FROM information_schema.columns
        WHERE table_name = 'llm_calls' ORDER BY column_name`,
    );
    expect(rows.map((r) => r.column_name)).toEqual([
      'attempt',
      'created_at',
      'document_id',
      'duration_ms',
      'error_code',
      'estimated_cost',
      'id',
      'input_tokens',
      'items_accepted',
      'items_received',
      'operation',
      'output_tokens',
      'prompt_version',
      'status',
      'user_id',
    ]);
    // no unbounded text column, and no string column long enough for a passage
    for (const row of rows) {
      expect(row.data_type).not.toBe('text');
      expect(row.data_type).not.toBe('jsonb');
      if (row.data_type === 'character varying') {
        expect(Number(row.character_maximum_length)).toBeLessThanOrEqual(50);
      }
    }
  });
});
