/**
 * Thrown by work that was asked to stop at a SAFE point (nothing half done, nothing sent): a
 * worker that is shutting down while a document waits for the rate limiter (llm.md §14). The
 * owner of the work puts the job back in its queue instead of treating this as a failure.
 */
export class InterruptedError extends Error {
  constructor() {
    super('The work was interrupted at a safe point.');
    this.name = 'InterruptedError';
  }
}
