import type { ZodType } from 'zod';
import type { LlmOperation } from '../../core/domain.js';
import { LLMError, LLM_TIMEOUTS_MS } from './client.js';
import type { LLMCallOptions, LLMClient, LLMErrorKind, LLMResult } from './client.js';
import {
  evaluateAnswerPrompt,
  extractConceptsPrompt,
  generateMaterialsPrompt,
  newToken,
} from './prompts/index.js';
import { EvaluateAnswerOutput, ExtractConceptsOutput, GenerateMaterialsOutput } from './schemas.js';
import type {
  EvaluateAnswerInput,
  ExtractConceptsInput,
  GenerateMaterialsInput,
} from './schemas.js';

/**
 * The Gemini implementation of `LLMClient` (ADR-0012; docs/design/llm.md §2, §9). Plain `fetch`,
 * no SDK. One method call = one request: no retries, no database, no journal.
 *
 *  - the key travels in a header, never in the URL or the body, and never reaches an error;
 *  - the request has no tools, asks for JSON, and fences every text of a document or a student
 *    between delimiters with a token of this request (prompts/delimit.ts);
 *  - what comes back is parsed and checked with the Zod schema; extra keys are dropped;
 *  - a failure is an `LLMError` whose message and code never carry the prompt, the passages or
 *    the text the provider sent back.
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
  /** Output cap of a call, in tokens. */
  maxOutputTokens?: number;
  /** Requests in flight at the same time; the others wait their turn. */
  maxConcurrency?: number;
  /**
   * Called with the SHAPE of a 429 whose form is not recognised (no quota id to tell a per-minute
   * from a per-day limit): only the names of the fields of the body, never a value, so that the
   * exact form can be learned from the log without logging any content.
   */
  onUnrecognized429?: (shape: UnrecognizedErrorShape) => void;
}

export interface UnrecognizedErrorShape {
  status: number;
  /** Paths of the fields of the JSON body, e.g. `error.code`, `error.details[].violations[].quotaId`. */
  bodyFields: string[];
  /** Whether a Retry-After header was present (the header's value is not reported). */
  retryAfterHeader: boolean;
}

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com';
/** A Retry-After above this is ignored as absurd; the caller decides what a long wait is worth. */
const MAX_RETRY_AFTER_MS = 3_600_000;

interface PromptParts {
  system: string;
  user: string;
}

export class GeminiClient implements LLMClient {
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly token: () => string;
  private readonly maxOutputTokens: number;
  private readonly slots: Semaphore;
  private readonly onUnrecognized429?: (shape: UnrecognizedErrorShape) => void;

  constructor(options: GeminiClientOptions) {
    if (!options.apiKey) throw new Error('GeminiClient needs an API key');
    if (!options.model) throw new Error('GeminiClient needs a model');
    this.model = options.model;
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.fetchImpl = options.fetch ?? fetch;
    this.token = options.randomToken ?? newToken;
    this.maxOutputTokens = options.maxOutputTokens ?? 8192;
    this.slots = new Semaphore(options.maxConcurrency ?? 2);
    this.onUnrecognized429 = options.onUnrecognized429;
  }

  extractConcepts(input: ExtractConceptsInput, options?: LLMCallOptions) {
    return this.call(
      'extract_concepts',
      ExtractConceptsOutput,
      extractConceptsPrompt(input, this.token()),
      options,
    );
  }

  generateMaterials(input: GenerateMaterialsInput, options?: LLMCallOptions) {
    return this.call(
      'generate_materials',
      GenerateMaterialsOutput,
      generateMaterialsPrompt(input, this.token()),
      options,
    );
  }

  evaluateAnswer(input: EvaluateAnswerInput, options?: LLMCallOptions) {
    return this.call(
      'evaluate_answer',
      EvaluateAnswerOutput,
      evaluateAnswerPrompt(input, this.token()),
      options,
    );
  }

  private async call<T>(
    operation: LlmOperation,
    schema: ZodType<T>,
    prompt: PromptParts,
    options: LLMCallOptions = {},
  ): Promise<LLMResult<T>> {
    const fail = (kind: LLMErrorKind, code: string, message: string, retryAfterMs?: number) =>
      new LLMError(kind, operation, message, code, undefined, retryAfterMs);

    const timeoutMs = options.timeoutMs ?? LLM_TIMEOUTS_MS[operation];
    const timeout = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      timeout.abort(new Error('timeout'));
    }, timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeout.signal])
      : timeout.signal;

    const startedAt = performance.now();
    let response: Response;
    try {
      await this.slots.acquire(signal);
      try {
        response = await this.fetchImpl(
          `${this.baseUrl}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: prompt.system }] },
              contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                maxOutputTokens: this.maxOutputTokens,
              },
            }),
            signal,
          },
        );
      } finally {
        this.slots.release();
      }
    } catch (caught) {
      // the caller gave up: not a failure of the model, so not an LLMError
      if (options.signal?.aborted) throw options.signal.reason ?? caught;
      if (timedOut) throw fail('timeout', 'TIMEOUT', 'The model did not answer in time.');
      throw fail('unavailable', 'NETWORK', 'The model could not be reached.');
    } finally {
      clearTimeout(timer);
    }
    const durationMs = Math.round(performance.now() - startedAt);

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }

    if (!response.ok) throw this.httpError(operation, response, body);

    const text = replyText(body);
    if (text === undefined) {
      throw fail('invalid_response', 'EMPTY_REPLY', 'The model returned no usable answer.');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw fail('invalid_response', 'NOT_JSON', 'The model answer is not JSON.');
    }
    const checked = schema.safeParse(parsed);
    if (!checked.success) {
      throw fail(
        'invalid_response',
        'SCHEMA',
        'The model answer does not have the required format.',
      );
    }
    const usage = (body as { usageMetadata?: Record<string, unknown> }).usageMetadata ?? {};
    return {
      output: checked.data,
      usage: {
        input_tokens: toCount(usage.promptTokenCount),
        output_tokens: toCount(usage.candidatesTokenCount),
        duration_ms: durationMs,
        estimated_cost: 0, // free plan (ADR-0012)
      },
    };
  }

  /** Maps an HTTP error to a kind. Nothing of the provider's message is copied. */
  private httpError(operation: LlmOperation, response: Response, body: unknown): LLMError {
    const code = `HTTP_${response.status}`;
    if (response.status === 429) {
      const retryAfterMs = parseRetryAfter(response.headers.get('retry-after'));
      const ids = quotaIds(body);
      const perDay = ids.some((id) => /perday/i.test(id));
      if (ids.length === 0) {
        // the form is not the one we know: report its shape (names only), never its content
        this.onUnrecognized429?.({
          status: 429,
          bodyFields: fieldNames(body),
          retryAfterHeader: retryAfterMs !== undefined || response.headers.has('retry-after'),
        });
      }
      return new LLMError(
        perDay ? 'quota_exhausted' : 'rate_limited',
        operation,
        perDay ? 'The daily quota of the model is used up.' : 'The model asks for a pause.',
        code,
        undefined,
        retryAfterMs,
      );
    }
    return new LLMError(
      'unavailable',
      operation,
      `The model answered with an error (${code}).`,
      code,
    );
  }
}

/** The text of the first candidate, or undefined when there is none (empty, blocked, no parts). */
function replyText(body: unknown): string | undefined {
  const candidates = (body as { candidates?: unknown })?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return undefined;
  const parts = (candidates[0] as { content?: { parts?: { text?: unknown }[] } }).content?.parts;
  if (!Array.isArray(parts)) return undefined;
  const text = parts.map((part) => (typeof part.text === 'string' ? part.text : '')).join('');
  return text.length > 0 ? text : undefined;
}

function quotaIds(body: unknown): string[] {
  const details = (body as { error?: { details?: unknown } })?.error?.details;
  if (!Array.isArray(details)) return [];
  const ids: string[] = [];
  for (const detail of details) {
    const violations = (detail as { violations?: unknown })?.violations;
    if (!Array.isArray(violations)) continue;
    for (const violation of violations) {
      const id = (violation as { quotaId?: unknown })?.quotaId;
      if (typeof id === 'string') ids.push(id);
    }
  }
  return ids;
}

/** `Retry-After` as seconds or as an HTTP date; undefined when absent or unreadable. */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  if (!Number.isFinite(ms) || ms < 0) return undefined;
  return Math.min(Math.round(ms), MAX_RETRY_AFTER_MS);
}

/**
 * The names of the fields of a JSON value as paths, without any value: `a.b`, `a[].c`. A key that
 * does not look like a field name is reported as `?`, so that a key cannot carry content. At most
 * 80 paths and 6 levels.
 */
export function fieldNames(value: unknown): string[] {
  const paths = new Set<string>();
  const visit = (node: unknown, path: string, depth: number) => {
    if (paths.size >= 80) return;
    if (Array.isArray(node)) {
      for (const item of node.slice(0, 3)) visit(item, `${path}[]`, depth + 1);
      return;
    }
    if (node === null || typeof node !== 'object' || depth >= 6) return;
    for (const [key, child] of Object.entries(node)) {
      const name = /^[A-Za-z0-9_@.$-]{1,40}$/.test(key) ? key : '?';
      const next = path ? `${path}.${name}` : name;
      paths.add(next);
      visit(child, next, depth + 1);
    }
  };
  visit(value, '', 0);
  return [...paths];
}

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
}

/** At most `size` holders at once; the others wait in order and give up when the signal aborts. */
class Semaphore {
  private free: number;
  private readonly waiting: (() => void)[] = [];

  constructor(size: number) {
    this.free = Math.max(1, size);
  }

  acquire(signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (this.free > 0) {
      this.free -= 1;
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const turn = () => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      };
      const onAbort = () => {
        const index = this.waiting.indexOf(turn);
        if (index >= 0) this.waiting.splice(index, 1);
        reject(signal.reason);
      };
      this.waiting.push(turn);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.free += 1;
  }
}
