import { AppError } from '../../core/errors.js';
import type { Database } from '../../db/client.js';
import type { FastifyBaseLogger } from 'fastify';
import type { LLMClient } from './client.js';
import type { Clock, LlmLimits } from './limits.js';
import type { ExtractConceptsInput, ExtractConceptsOutput } from './schemas.js';
import type { WorkClock } from '../documents/types.js';

/**
 * The service above the client (docs/design/llm.md §2–§4, §10): limiter, daily quotas,
 * retries (≤ 2 for an invalid reply, C-14; a few more for a 429), one `llm_calls` row per
 * attempt, mapping of failures to `AppError`. Types and a stub only (Segment 3A).
 */
export interface LlmCallContext {
  /** For the quota and the journal only. NEVER put it in a prompt. */
  userId: number | null;
  documentId: number | null;
  signal?: AbortSignal;
  /** Paused while the call waits in the limiter (Q56). */
  work?: WorkClock;
}

export interface LlmService {
  /**
   * One logical request: waits for the limiter, reserves the quota, calls the client, retries.
   * Resolves with a reply that has the right FORMAT (C1). Throws `LLM_QUOTA_EXHAUSTED` when a
   * limit is reached and `LLM_UNAVAILABLE` after the last failed attempt (M07). It never saves
   * anything but `llm_calls` rows.
   */
  extractConcepts(
    context: LlmCallContext,
    input: ExtractConceptsInput,
  ): Promise<ExtractConceptsOutput>;
}

export interface LlmServiceDeps {
  db: Database;
  client: LLMClient;
  limits: LlmLimits;
  clock: Clock;
  log: FastifyBaseLogger;
  /** Version of the prompts, written in every journal row. */
  promptVersion: string;
}

export function createLlmService(_deps: LlmServiceDeps): LlmService {
  // STUB (Segment 3A): implemented by 3B.
  throw new AppError('NOT_IMPLEMENTED');
}
