import { AppError } from '../../core/errors.js';
import type { LLMClient } from './client.js';

/**
 * The Gemini implementation of `LLMClient` (ADR-0012; docs/design/llm.md §2, §9). A stub in
 * Segment 3A: 3B writes it, `tests/llm/gemini-client.test.ts` defines it.
 */
export interface GeminiClientOptions {
  apiKey: string;
  model: string;
  /** Defaults to the public endpoint of the API. */
  baseUrl?: string;
  /** Defaults to the global `fetch`. Tests pass a fake: nothing here ever reaches the network. */
  fetch?: typeof fetch;
  /** Random token of the delimiters, one per request. Tests pass a fixed one. */
  randomToken?: () => string;
}

export class GeminiClient implements LLMClient {
  readonly model: string;

  constructor(options: GeminiClientOptions) {
    // STUB (Segment 3A): implemented by 3B.
    this.model = options.model;
    throw new AppError('NOT_IMPLEMENTED');
  }

  extractConcepts: LLMClient['extractConcepts'] = () => {
    throw new AppError('NOT_IMPLEMENTED');
  };
  generateMaterials: LLMClient['generateMaterials'] = () => {
    throw new AppError('NOT_IMPLEMENTED');
  };
  evaluateAnswer: LLMClient['evaluateAnswer'] = () => {
    throw new AppError('NOT_IMPLEMENTED');
  };
}
