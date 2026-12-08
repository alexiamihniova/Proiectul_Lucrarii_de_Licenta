import { ConfigError } from '../../core/config.js';
import type { Config } from '../../core/config.js';
import { AppError } from '../../core/errors.js';
import type { LlmOperation } from '../../core/domain.js';
import type { WorkClock } from '../documents/types.js';

/**
 * Quotas, rate limiter and their configuration (docs/design/llm.md §3). Types and stubs only
 * (Segment 3A): the behaviour is written by 3B and defined by `tests/llm/`.
 *
 * No Gemini limit is written in code: every number below comes from configuration.
 */

/** Everything the service needs from configuration, as plain numbers (the tests build it by hand). */
export interface LlmLimits {
  /** Requests per minute of the model (token bucket). */
  rpm: number;
  /** Requests per day of the model, as shown in AI Studio. */
  modelRpd: number;
  /** Share of `modelRpd` this application may use, in percent (Q44: 80). */
  projectBudgetPercent: number;
  /** Calls per user per day (Q44: 60). */
  userCallsPerDay: number;
  /** Time zone in which the provider's day starts; the user's day uses Europe/Chisinau. */
  quotaDayTimezone: string;
  /** How long a call may wait for a place in the limiter (Q56: 300 s by default). */
  rateWaitMaxMs: number;
  /** Retries after a per-minute 429, separate from the 2 retries of C-14. */
  rateLimitRetries: number;
  backoffBaseMs: number;
  backoffMaxMs: number;
  /** Upper bound for all attempts of one logical request (proposal: 6). */
  maxAttemptsTotal: number;
}

/**
 * The limits from configuration. With a real provider the service refuses to be built without
 * RPM and RPD (the server and the worker call this at start-up, so they do not start); the
 * numbers used for the fake provider (development and tests) are placeholders that belong to
 * no provider.
 */
export function llmLimitsFromConfig(config: Config): LlmLimits {
  const { llm } = config;
  if (llm.provider !== 'fake') {
    for (const [name, value] of [
      ['LLM_RPM', llm.rpm],
      ['LLM_MODEL_RPD', llm.modelRpd],
    ] as const) {
      if (value === undefined) {
        throw new ConfigError([
          `${name}: required unless LLM_PROVIDER=fake; read the limit of your project and model in AI Studio`,
        ]);
      }
    }
  }
  return {
    rpm: llm.rpm ?? 600,
    modelRpd: llm.modelRpd ?? 1_000_000,
    projectBudgetPercent: llm.projectBudgetPercent,
    userCallsPerDay: llm.userCallsPerDay,
    quotaDayTimezone: llm.quotaDayTimezone,
    rateWaitMaxMs: llm.rateWaitMaxSeconds * 1000,
    rateLimitRetries: llm.rateLimitRetries,
    backoffBaseMs: llm.backoffBaseMs,
    backoffMaxMs: llm.backoffMaxMs,
    maxAttemptsTotal: llm.maxAttemptsTotal,
  };
}

/** Time and chance, injected so that tests control them. */
export interface Clock {
  now(): Date;
  /** Resolves after `ms` of (possibly simulated) time; rejects with the signal's reason when aborted. */
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
  /** In [0, 1). Used for the jitter of the backoff. */
  random(): number;
}

export const systemClock: Clock = {
  now: () => new Date(),
  sleep: (ms, signal) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(signal.reason);
        },
        { once: true },
      );
    }),
  random: Math.random,
};

/** Token bucket per process. `acquire` waits for a token, at most `maxWaitMs`. */
export interface RateLimiter {
  /**
   * Resolves with the time spent waiting. Past `maxWaitMs` it throws
   * `AppError('LLM_QUOTA_EXHAUSTED', { scope: 'rate', fallback_available: true })`.
   * Calls `work.pause()` while waiting and `work.resume()` when it returns (Q56).
   */
  acquire(signal?: AbortSignal, work?: WorkClock): Promise<{ waitedMs: number }>;
}

/**
 * Capacity 1, no burst: a call leaves at most every `60 000 / rpm` ms. The places are given in
 * the order of the requests, at once (no await between reading and writing `nextFreeAt`), so
 * simultaneous callers cannot take the same place. A call refused for the cap takes no place.
 * Per process: with several workers the configured RPM must be divided between them.
 */
export function createRateLimiter(options: {
  rpm: number;
  maxWaitMs: number;
  clock: Clock;
}): RateLimiter {
  if (!(options.rpm > 0)) throw new Error('the rate limiter needs rpm > 0');
  const intervalMs = 60_000 / options.rpm;
  const { clock, maxWaitMs } = options;
  let nextFreeAt = 0;
  return {
    async acquire(signal, work) {
      if (signal?.aborted) throw signal.reason;
      const now = clock.now().getTime();
      const slot = Math.max(now, nextFreeAt);
      const waitMs = slot - now;
      if (waitMs > maxWaitMs) {
        throw new AppError('LLM_QUOTA_EXHAUSTED', { scope: 'rate', fallback_available: true });
      }
      nextFreeAt = slot + intervalMs;
      if (waitMs > 0) {
        work?.pause();
        try {
          await clock.sleep(waitMs, signal);
        } finally {
          work?.resume();
        }
      }
      return { waitedMs: waitMs };
    },
  };
}

export type QuotaScope = 'rate' | 'project' | 'user';

/** The place held for one call, from the moment it is checked until its outcome is known. */
export interface Reservation {
  /** Id of the `llm_calls` row reserved (`status = 'error'`, `error_code = 'PENDING'`). */
  callId: number;
}

/**
 * Checks and reserves the daily quotas atomically (advisory locks, project first, then user) and
 * inserts the `PENDING` row. Throws `AppError('LLM_QUOTA_EXHAUSTED', { scope, resets_at, … })`.
 */
export interface QuotaGuard {
  /**
   * Read-only look at the quotas: throws the same `LLM_QUOTA_EXHAUSTED` as `reserve` when a
   * limit is already reached, without a lock and without a row. Called BEFORE the rate limiter,
   * so that a user over the quota takes no place in the queue of the others. Only `reserve`
   * is the authority: a call may pass here and still be refused there.
   */
  check(call: { userId: number | null }): Promise<void>;
  reserve(call: {
    userId: number | null;
    documentId: number | null;
    operation: LlmOperation;
    attempt: number;
    promptVersion: string;
  }): Promise<Reservation>;
}
