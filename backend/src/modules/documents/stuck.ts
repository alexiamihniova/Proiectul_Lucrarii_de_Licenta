import type { Config } from '../../core/config.js';

/** Margin added to the longest rate-limiter wait before a processing document counts as stuck. */
export const STUCK_MARGIN_SECONDS = 15;

/**
 * After how many seconds a document still in "processing" is declared stuck: the ONE place where
 * the threshold is computed (docs/design/llm.md §1).
 *
 * A document may legitimately wait for the rate limiter, and the work timer does not count that
 * wait (Q53, Q56): it is stuck only after the work limit, the longest wait and a margin. With the
 * fake provider there is no such wait, so the work limit alone applies.
 */
export function stuckAfterSeconds(config: Pick<Config, 'documents' | 'llm'>): number {
  const wait =
    config.llm.provider === 'fake' ? 0 : config.llm.rateWaitMaxSeconds + STUCK_MARGIN_SECONDS;
  return config.documents.processingTimeoutSeconds + wait;
}
