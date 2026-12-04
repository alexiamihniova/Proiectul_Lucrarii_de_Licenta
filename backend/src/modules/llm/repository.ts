import { and, count, eq, gte, lt, sql } from 'drizzle-orm';
import type { LlmOperation } from '../../core/domain.js';
import type { Database } from '../../db/client.js';
import { llmCalls } from '../../db/schema/index.js';

/**
 * Persistence of `llm_calls` (one row per attempt; never store prompt or passage text). The only
 * code that touches the table. Segment 7 reads the same table for the admin journal through
 * this module's service.
 */
export interface DayWindow {
  startsAt: Date;
  resetsAt: Date;
}

export interface QuotaReservationInput {
  userId: number | null;
  documentId: number | null;
  operation: LlmOperation;
  attempt: number;
  promptVersion: string;
  now: Date;
  providerTimezone: string;
  userTimezone: string;
  /** Calls the project may make today, already computed from the budget. */
  projectDailyLimit: number;
  userDailyLimit: number;
}

export type QuotaReservationResult =
  | { kind: 'reserved'; callId: number }
  | { kind: 'refused'; scope: 'project' | 'user'; resetsAt: Date };

export function createLlmRepository(db: Database) {
  const orm = db.orm;

  /** The day containing `instant` in `timeZone`: start (inclusive) and next start (exclusive). */
  async function dayWindow(
    executor: Pick<typeof orm, 'execute'>,
    instant: Date,
    timeZone: string,
  ): Promise<DayWindow> {
    const at = sql`${instant.toISOString()}::timestamptz`;
    const result = await executor.execute<{ starts_at: Date; resets_at: Date }>(sql`
      select
        (date_trunc('day', ${at} at time zone ${timeZone}) at time zone ${timeZone}) as starts_at,
        ((date_trunc('day', ${at} at time zone ${timeZone}) + interval '1 day')
          at time zone ${timeZone}) as resets_at
    `);
    const row = result.rows[0]!;
    return { startsAt: new Date(row.starts_at), resetsAt: new Date(row.resets_at) };
  }

  return {
    /**
     * Checks the project budget and the user's quota and inserts the PENDING row, in one
     * transaction under advisory locks (project first, then user, always in that order, so two
     * requests cannot wait for each other). Rows of the day are counted whatever their status:
     * a retry, a failed call and a call left PENDING by a dead worker are all calls.
     */
    async reserveCall(input: QuotaReservationInput): Promise<QuotaReservationResult> {
      return orm.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('llm:project', 0))`);
        if (input.userId !== null) {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtextextended(${`llm:user:${input.userId}`}, 0))`,
          );
        }

        const projectDay = await dayWindow(tx, input.now, input.providerTimezone);
        const [projectRow] = await tx
          .select({ total: count() })
          .from(llmCalls)
          .where(
            and(
              gte(llmCalls.createdAt, projectDay.startsAt),
              lt(llmCalls.createdAt, projectDay.resetsAt),
            ),
          );
        if ((projectRow?.total ?? 0) >= input.projectDailyLimit) {
          return { kind: 'refused', scope: 'project', resetsAt: projectDay.resetsAt } as const;
        }

        if (input.userId !== null) {
          const userDay = await dayWindow(tx, input.now, input.userTimezone);
          const [userRow] = await tx
            .select({ total: count() })
            .from(llmCalls)
            .where(
              and(
                eq(llmCalls.userId, input.userId),
                gte(llmCalls.createdAt, userDay.startsAt),
                lt(llmCalls.createdAt, userDay.resetsAt),
              ),
            );
          if ((userRow?.total ?? 0) >= input.userDailyLimit) {
            return { kind: 'refused', scope: 'user', resetsAt: userDay.resetsAt } as const;
          }
        }

        const [row] = await tx
          .insert(llmCalls)
          .values({
            userId: input.userId,
            documentId: input.documentId,
            operation: input.operation,
            status: 'error',
            errorCode: 'PENDING',
            attempt: input.attempt,
            promptVersion: input.promptVersion,
            durationMs: 0,
            createdAt: input.now,
          })
          .returning({ id: llmCalls.id });
        return { kind: 'reserved', callId: row!.id } as const;
      });
    },
  };
}

export type LlmRepository = ReturnType<typeof createLlmRepository>;
