import type { Config } from '../../core/config.js';
import type { LLMClient } from './client.js';
import { FakeLLMClient } from './fake.js';
import { GeminiClient } from './gemini.js';

/**
 * Public surface of the llm module. Other modules import ONLY from this file.
 *
 * Foundation (Segment 0) provides: the LLMClient interface, the operation schemas, the fake
 * client and the factory below.
 *
 * Segment 3 adds here:
 *  - the real client for the configured provider (one more `case` in `createLlmClient`);
 *  - an `LlmService` wrapping the client: retries (≤ LLM_MAX_ATTEMPTS), one `llm_calls` row per
 *    attempt through ./repository.ts (C-06), mapping of exhausted retries to
 *    `AppError('LLM_UNAVAILABLE')` (M07).
 */
export * from './client.js';
export * from './schemas.js';
export { FakeLLMClient } from './fake.js';
export { GeminiClient } from './gemini.js';
export { EXTRACT_CONCEPTS_PROMPT_VERSION } from './prompts/index.js';
export type { GeminiClientOptions } from './gemini.js';
export * from './limits.js';
export * from './quota.js';
export * from './call-service.js';
export type { FakeLLMCall } from './fake.js';

export function createLlmClient(
  config: Config,
  log?: { warn(object: Record<string, unknown>, message: string): void },
): LLMClient {
  switch (config.llm.provider) {
    case 'fake':
      return new FakeLLMClient();
    case 'gemini':
      return new GeminiClient({
        // config.ts refuses to start without these when the provider is not `fake`
        apiKey: config.llm.apiKey ?? '',
        model: config.llm.model ?? '',
        baseUrl: config.llm.baseUrl,
        maxOutputTokens: config.llm.maxOutputTokens,
        maxConcurrency: config.llm.maxConcurrency,
        onUnrecognized429: (shape) =>
          log?.warn(
            {
              status: shape.status,
              body_fields: shape.bodyFields,
              retry_after_header: shape.retryAfterHeader,
            },
            'unrecognised 429 from the model: field names only',
          ),
      });
    default:
      throw new Error(
        `LLM_PROVIDER="${config.llm.provider}" is not implemented yet (Segment 3). Use LLM_PROVIDER=fake.`,
      );
  }
}
