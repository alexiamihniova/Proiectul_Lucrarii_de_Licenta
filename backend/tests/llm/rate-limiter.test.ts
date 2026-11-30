import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/core/errors.js';
import { createRateLimiter } from '../../src/modules/llm/service.js';
import type { WorkClock } from '../../src/modules/documents/service.js';
import { testClock } from './helpers.js';

/**
 * The global rate limiter: a token bucket that respects the configured RPM (ADR-0012;
 * docs/design/llm.md §3). Capacity 1 (no burst: the provider may count in a sliding window),
 * so with rpm = 12 a call may leave every 5 s. The clock is simulated.
 */
function spyClock(): WorkClock & { events: string[] } {
  const events: string[] = [];
  return {
    events,
    pause: () => void events.push('pause'),
    resume: () => void events.push('resume'),
  };
}

describe('the rate limiter', () => {
  it('lets the first call through at once', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 12, maxWaitMs: 60_000, clock });
    expect(await limiter.acquire()).toEqual({ waitedMs: 0 });
    expect(clock.sleeps).toEqual([]);
  });

  it('spaces calls by 60 000 / rpm milliseconds', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 12, maxWaitMs: 60_000, clock });
    await limiter.acquire();
    expect((await limiter.acquire()).waitedMs).toBe(5000);
    expect((await limiter.acquire()).waitedMs).toBe(5000);
    expect(clock.sleeps).toEqual([5000, 5000]);
  });

  it('does not wait when enough time has passed on its own', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 12, maxWaitMs: 60_000, clock });
    await limiter.acquire();
    clock.advance(5000);
    expect((await limiter.acquire()).waitedMs).toBe(0);
  });

  it('never lets more than rpm calls leave in one minute, however many ask at once', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 15, maxWaitMs: 600_000, clock });
    const start = clock.now().getTime();
    const departures: number[] = [];
    await Promise.all(
      Array.from({ length: 20 }, async () => {
        await limiter.acquire();
        departures.push(clock.now().getTime() - start);
      }),
    );
    const inFirstMinute = departures.filter((t) => t < 60_000).length;
    expect(inFirstMinute).toBeLessThanOrEqual(15);
    expect(Math.max(...departures)).toBeGreaterThanOrEqual(19 * 4000 - 1);
  });

  it('gives the places in the order of the requests', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 6, maxWaitMs: 600_000, clock });
    const order: number[] = [];
    await Promise.all(
      [0, 1, 2, 3].map(async (n) => {
        await limiter.acquire();
        order.push(n);
      }),
    );
    expect(order).toEqual([0, 1, 2, 3]);
  });

  it('past the wait cap it throws LLM_QUOTA_EXHAUSTED with scope "rate" and the fallback offer (Q56)', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 12, maxWaitMs: 7000, clock });
    const results = await Promise.allSettled([
      limiter.acquire(),
      limiter.acquire(),
      limiter.acquire(),
    ]);
    // waits of 0, 5000 and 10 000 ms: the third is over the cap of 7000
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled', 'rejected']);
    const error = (results[2] as PromiseRejectedResult).reason as AppError;
    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe('LLM_QUOTA_EXHAUSTED');
    expect(error.details).toMatchObject({ scope: 'rate', fallback_available: true });
  });

  it('a call refused for the cap does not take a place: the next one is not delayed by it', async () => {
    const clock = testClock();
    const limiter = createRateLimiter({ rpm: 12, maxWaitMs: 7000, clock });
    await Promise.allSettled([limiter.acquire(), limiter.acquire(), limiter.acquire()]);
    clock.advance(20_000);
    expect((await limiter.acquire()).waitedMs).toBe(0);
  });

  it('pauses the analysis clock while it waits, and only then (Q56)', async () => {
    const clock = testClock();
    const work = spyClock();
    const limiter = createRateLimiter({ rpm: 12, maxWaitMs: 60_000, clock });
    await limiter.acquire(undefined, work);
    expect(work.events).toEqual([]); // no wait, no pause
    await limiter.acquire(undefined, work);
    expect(work.events).toEqual(['pause', 'resume']);
  });

  it('resumes the clock even when the wait is refused or aborted', async () => {
    const clock = testClock();
    const work = spyClock();
    const limiter = createRateLimiter({ rpm: 1, maxWaitMs: 1000, clock });
    await limiter.acquire();
    await expect(limiter.acquire(undefined, work)).rejects.toMatchObject({
      code: 'LLM_QUOTA_EXHAUSTED',
    });
    const aborted = new AbortController();
    aborted.abort(new Error('stop'));
    await expect(limiter.acquire(aborted.signal, work)).rejects.toThrow();
    expect(work.events.filter((e) => e === 'pause').length).toBe(
      work.events.filter((e) => e === 'resume').length,
    );
  });
});
