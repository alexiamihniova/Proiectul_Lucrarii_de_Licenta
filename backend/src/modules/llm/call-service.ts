import { AppError } from '../../core/errors.js';
import { InterruptedError } from '../../core/interrupted.js';
import type { LlmCallStatus } from '../../core/domain.js';
import type { Database } from '../../db/client.js';
import type { FastifyBaseLogger } from 'fastify';
import { LLMError, LLM_MAX_ATTEMPTS, LLM_TIMEOUTS_MS } from './client.js';
import type { LLMClient, LLMResult } from './client.js';
import { createRateLimiter } from './limits.js';
import type { Clock, LlmLimits, RateLimiter } from './limits.js';
import { createQuotaGuard } from './quota.js';
import { createLlmRepository } from './repository.js';
import type { ExtractConceptsInput, ExtractConceptsOutput } from './schemas.js';
import type { WorkClock } from '../documents/types.js';

/**
 * The service above the client (docs/design/llm.md §2–§4, §10): limiter, daily quotas,
 * retries (≤ 2 for an invalid reply, C-14; a few more for a 429), one `llm_calls` row per
 * attempt, mapping of failures to `AppError`.
 */
export interface LlmCallContext {
  /** For the quota and the journal only. NEVER put it in a prompt. */
  userId: number | null;
  documentId: number | null;
  signal?: AbortSignal;
  /** Paused while the call waits in the limiter (Q56). */
  work?: WorkClock;
  /**
   * The worker is stopping. It cuts only the wait for the limiter and the start of a new attempt
   * (nothing sent yet): then the call throws `InterruptedError`. A request already sent finishes.
   */
  interrupt?: AbortSignal;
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

  /**
   * RF23: records how many concepts of the last reply were received and how many were accepted
   * after verification, on the journal row of that call.
   */
  recordItems(
    context: Pick<LlmCallContext, 'documentId'>,
    items: { received: number; accepted: number },
  ): Promise<void>;

  /** For the extraction cache (llm.md §4): did the extraction of this document succeed with this prompt version? */
  hasExtracted(documentId: number, promptVersion: string): Promise<boolean>;
}

export interface LlmServiceDeps {
  db: Database;
  client: LLMClient;
  limits: LlmLimits;
  clock: Clock;
  log: FastifyBaseLogger;
  /** Version of the prompts, written in every journal row. */
  promptVersion: string;
  /** Shared by all services of the process; created from `limits` when missing. */
  rateLimiter?: RateLimiter;
}

/** What cuts the wait for the limiter: the abort of the work, or the stop of the worker. */
function waitSignal(context: LlmCallContext): AbortSignal | undefined {
  const signals = [context.signal, context.interrupt].filter((s): s is AbortSignal => !!s);
  return signals.length > 1 ? AbortSignal.any(signals) : signals[0];
}

const STATUS_OF_KIND: Record<LLMError['kind'], LlmCallStatus> = {
  timeout: 'timeout',
  invalid_response: 'invalid_response',
  rate_limited: 'error',
  quota_exhausted: 'error',
  unavailable: 'error',
};

export function createLlmService(deps: LlmServiceDeps): LlmService {
  const { client, limits, clock, log } = deps;
  const repository = createLlmRepository(deps.db);
  const quota = createQuotaGuard({ db: deps.db, limits, clock });
  const limiter =
    deps.rateLimiter ??
    createRateLimiter({ rpm: limits.rpm, maxWaitMs: limits.rateWaitMaxMs, clock });

  /** exponential, capped, with jitter; never shorter than the pause the provider asked for */
  function backoffMs(retry: number, retryAfterMs?: number): number {
    const exponential = Math.min(limits.backoffMaxMs, limits.backoffBaseMs * 2 ** retry);
    const jittered = exponential * (0.5 + clock.random());
    return Math.max(jittered, retryAfterMs ?? 0);
  }

  async function run(
    context: LlmCallContext,
    call: () => Promise<LLMResult<ExtractConceptsOutput>>,
  ): Promise<ExtractConceptsOutput> {
    let attempt = 1; // C-06: 1–3, counts replies that were wrong or missing
    let rateRetries = 0;
    let total = 0;

    for (;;) {
      if (context.signal?.aborted) throw context.signal.reason;
      if (context.interrupt?.aborted) throw new InterruptedError();
      // a quick refusal that takes no place in the limiter; `reserve` below is the authority
      await quota.check({ userId: context.userId });
      try {
        await limiter.acquire(waitSignal(context), context.work);
      } catch (error) {
        // the wait was cut by the stop of the worker: nothing was sent, nothing was reserved
        if (context.interrupt?.aborted && !context.signal?.aborted) throw new InterruptedError();
        throw error;
      }
      const { callId } = await quota.reserve({
        userId: context.userId,
        documentId: context.documentId,
        operation: 'extract_concepts',
        attempt,
        promptVersion: deps.promptVersion,
      });
      total += 1;
      const startedAt = clock.now().getTime();

      try {
        const result = await call();
        await repository.completeCall(callId, {
          status: 'success',
          errorCode: null,
          durationMs: result.usage.duration_ms,
          inputTokens: result.usage.input_tokens,
          outputTokens: result.usage.output_tokens,
          estimatedCost: result.usage.estimated_cost,
        });
        return result.output;
      } catch (caught) {
        const error = caught instanceof LLMError ? caught : null;
        await repository.completeCall(callId, {
          status: error ? STATUS_OF_KIND[error.kind] : 'error',
          errorCode: error
            ? (error.providerCode ?? error.kind)
            : context.signal?.aborted
              ? 'ABORTED'
              : 'UNEXPECTED',
          durationMs: error?.usage?.duration_ms ?? clock.now().getTime() - startedAt,
          inputTokens: error?.usage?.input_tokens ?? 0,
          outputTokens: error?.usage?.output_tokens ?? 0,
          estimatedCost: error?.usage?.estimated_cost ?? 0,
        });
        if (!error) throw caught; // an abort or a bug: not ours to map, and never retried

        if (error.kind === 'quota_exhausted') {
          // the provider's daily quota: the same day will not help
          throw new AppError('LLM_QUOTA_EXHAUSTED', { scope: 'project', fallback_available: true });
        }
        if (error.kind === 'rate_limited') {
          if (rateRetries >= limits.rateLimitRetries || total >= limits.maxAttemptsTotal) {
            throw new AppError('LLM_QUOTA_EXHAUSTED', { scope: 'rate', fallback_available: true });
          }
          // a pause longer than the ceiling is not worth waiting for inside one analysis
          if ((error.retryAfterMs ?? 0) > limits.backoffMaxMs) {
            throw new AppError('LLM_QUOTA_EXHAUSTED', {
              scope: 'rate',
              resets_at: new Date(clock.now().getTime() + error.retryAfterMs!).toISOString(),
              fallback_available: true,
            });
          }
          try {
            await clock.sleep(backoffMs(rateRetries, error.retryAfterMs), waitSignal(context));
          } catch (cut) {
            // the stop of the worker cut the pause between two attempts: nothing is in flight
            if (context.interrupt?.aborted && !context.signal?.aborted)
              throw new InterruptedError();
            throw cut;
          }
          rateRetries += 1; // a resend after a 429 keeps its attempt number
          continue;
        }
        // invalid reply, timeout or provider error (C-14): at most two more tries, then M07
        if (attempt >= LLM_MAX_ATTEMPTS || total >= limits.maxAttemptsTotal) {
          log.warn(
            { operation: error.operation, kind: error.kind, attempts: total },
            'the model is unavailable after the last attempt',
          );
          throw new AppError('LLM_UNAVAILABLE');
        }
        attempt += 1;
      }
    }
  }

  return {
    extractConcepts(context, input) {
      return run(context, () =>
        client.extractConcepts(input, {
          signal: context.signal,
          timeoutMs: LLM_TIMEOUTS_MS.extract_concepts,
        }),
      );
    },
    hasExtracted: (documentId, promptVersion) =>
      repository.hasSuccessfulCall({
        documentId,
        operation: 'extract_concepts',
        promptVersion,
      }),
    async recordItems(context, items) {
      if (context.documentId === null) return;
      await repository.recordItems(
        { documentId: context.documentId, operation: 'extract_concepts' },
        items,
      );
    },
  };
}
