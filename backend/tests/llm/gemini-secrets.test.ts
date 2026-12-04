import { describe, expect, it } from 'vitest';
import { GeminiClient, LLMError } from '../../src/modules/llm/service.js';

/**
 * Where the key and the text must NOT end up (ADR-0012, llm.md §9): in the error, in the logs
 * of the client, in the URL. HTTP is simulated; nothing reaches the network.
 */
const API_KEY = 'AIzaSyFAKE-KEY-FOR-TESTS-0123456789abcd';
const input = { passages: [{ id: 1, page: 1, text: 'Text confidențial al cursului.' }] };

describe('GeminiClient: secrets', () => {
  it('a failing request leaves the key and the text out of the error, whatever the provider echoes', async () => {
    const impl = (async (url: string | URL | Request, init?: RequestInit) =>
      new Response(
        JSON.stringify({
          error: { message: `bad key ${API_KEY} for ${String(url)} body ${String(init?.body)}` },
        }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    const client = new GeminiClient({ apiKey: API_KEY, model: 'm', fetch: impl });
    const error = (await client.extractConcepts(input).catch((e: unknown) => e)) as LLMError;
    const everything = [error.message, error.providerCode, error.stack, JSON.stringify(error)].join(
      ' ',
    );
    expect(everything).not.toContain(API_KEY);
    expect(everything).not.toContain('Text confidențial');
  });

  it('a network error that mentions the key is not copied either', async () => {
    const impl = (async () => {
      throw new TypeError(`fetch failed for https://x/?key=${API_KEY}`);
    }) as typeof fetch;
    const client = new GeminiClient({ apiKey: API_KEY, model: 'm', fetch: impl });
    const error = (await client.extractConcepts(input).catch((e: unknown) => e)) as LLMError;
    expect(`${error.message} ${error.providerCode} ${error.stack}`).not.toContain(API_KEY);
    expect(error.cause).toBeUndefined();
  });

  it('refuses to be built without a key or a model', () => {
    expect(() => new GeminiClient({ apiKey: '', model: 'm' })).toThrow();
    expect(() => new GeminiClient({ apiKey: API_KEY, model: '' })).toThrow();
  });

  it('a Retry-After that is absurd is capped by the client', async () => {
    const impl = (async () =>
      new Response('{}', { status: 429, headers: { 'retry-after': '99999999' } })) as typeof fetch;
    const client = new GeminiClient({ apiKey: API_KEY, model: 'm', fetch: impl });
    const error = (await client.extractConcepts(input).catch((e: unknown) => e)) as LLMError;
    expect(error.retryAfterMs).toBe(3_600_000);
  });

  it('a call aborted by the caller is not an LLMError and sends no further request', async () => {
    const controller = new AbortController();
    controller.abort(new Error('stop'));
    let called = 0;
    const impl = (async () => {
      called += 1;
      return new Response('{}');
    }) as typeof fetch;
    const client = new GeminiClient({ apiKey: API_KEY, model: 'm', fetch: impl });
    const error = await client
      .extractConcepts(input, { signal: controller.signal })
      .catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(LLMError);
    expect(called).toBe(0);
  });
});
