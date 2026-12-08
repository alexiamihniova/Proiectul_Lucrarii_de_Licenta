import type { WorkClock } from './types.js';

/**
 * The time limit of the analysis of one document (T2, 60 s by default) as a timer that can be
 * paused: the analysis calls `pause()` while it waits for a place in the rate limiter and
 * `resume()` when its request leaves, so only real work is counted (Q53, Q56; llm.md §1).
 * `onExpire` runs once, when the work time used up the limit.
 */
export interface WorkTimer {
  clock: WorkClock;
  /** Cancels the timer (the work is over). */
  stop(): void;
}

export function createWorkTimer(limitMs: number, onExpire: () => void): WorkTimer {
  let remainingMs = limitMs;
  let startedAt = Date.now();
  let paused = false;
  let finished = false;
  let handle: NodeJS.Timeout | undefined;

  const arm = () => {
    startedAt = Date.now();
    handle = setTimeout(
      () => {
        finished = true;
        onExpire();
      },
      Math.max(0, remainingMs),
    );
  };
  arm();

  return {
    clock: {
      pause() {
        if (paused || finished) return;
        paused = true;
        clearTimeout(handle);
        remainingMs -= Date.now() - startedAt;
      },
      resume() {
        if (!paused || finished) return;
        paused = false;
        arm();
      },
    },
    stop() {
      finished = true;
      clearTimeout(handle);
    },
  };
}
