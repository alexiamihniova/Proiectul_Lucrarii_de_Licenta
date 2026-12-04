import { AppError } from '../../core/errors.js';
import type { Database } from '../../db/client.js';
import type { Clock, LlmLimits, QuotaGuard } from './limits.js';
import { createLlmRepository } from './repository.js';

/** The user's day is the day of the students and of the upload quota (Q44). */
export const USER_DAY_TIMEZONE = 'Europe/Chisinau';

/**
 * The daily quotas (docs/design/llm.md §3): the project budget (a share of the model's daily
 * limit) and the user's calls per day. Checking and reserving happen together in the
 * repository, so two simultaneous requests at the limit cannot both pass.
 * No Gemini limit is written here: every number comes from `limits`.
 */
export function createQuotaGuard(deps: {
  db: Database;
  limits: LlmLimits;
  clock: Clock;
}): QuotaGuard {
  const repository = createLlmRepository(deps.db);
  const { limits, clock } = deps;
  const projectDailyLimit = Math.floor((limits.modelRpd * limits.projectBudgetPercent) / 100);
  const refused = (scope: 'project' | 'user', resetsAt: Date) =>
    new AppError('LLM_QUOTA_EXHAUSTED', {
      scope,
      resets_at: resetsAt.toISOString(),
      fallback_available: true,
    });
  const common = () => ({
    now: clock.now(),
    providerTimezone: limits.quotaDayTimezone,
    userTimezone: USER_DAY_TIMEZONE,
    projectDailyLimit,
    userDailyLimit: limits.userCallsPerDay,
  });
  return {
    async check(call) {
      const result = await repository.checkQuota({ userId: call.userId, ...common() });
      if (result) throw refused(result.scope, result.resetsAt);
    },
    async reserve(call) {
      const result = await repository.reserveCall({ ...call, ...common() });
      if (result.kind === 'refused') throw refused(result.scope, result.resetsAt);
      return { callId: result.callId };
    },
  };
}
