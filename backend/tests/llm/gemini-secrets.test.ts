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

describe('GeminiClient: a 429 of an unknown form is reported by its field names only', () => {
  const respond = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    (async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...headers },
      })) as typeof fetch;

  it('reports the names of the fields, never a value, and whether Retry-After was present', async () => {
    const shapes: unknown[] = [];
    const client = new GeminiClient({
      apiKey: API_KEY,
      model: 'm',
      fetch: respond(
        429,
        {
          error: {
            code: 429,
            message: 'SECRET-TEXT-OF-THE-PROMPT and the key AIzaSyFAKE',
            status: 'RESOURCE_EXHAUSTED',
            metadata: { 'user-supplied key with spaces': 'x', quota: 'SECRET-VALUE' },
            details: [
              { '@type': 'type.googleapis.com/google.rpc.Help', links: [{ url: 'SECRET' }] },
            ],
          },
        },
        { 'retry-after': '7' },
      ),
      onUnrecognized429: (shape) => void shapes.push(shape),
    });
    const error = (await client.extractConcepts(input).catch((e: unknown) => e)) as LLMError;
    expect(error.kind).toBe('rate_limited'); // unknown form: treated as a per-minute limit
    expect(shapes).toHaveLength(1);
    const shape = shapes[0] as { bodyFields: string[]; retryAfterHeader: boolean; status: number };
    expect(shape.status).toBe(429);
    expect(shape.retryAfterHeader).toBe(true);
    expect(shape.bodyFields).toEqual(
      expect.arrayContaining([
        'error',
        'error.code',
        'error.message',
        'error.status',
        'error.metadata.quota',
        'error.metadata.?', // a key that does not look like a field name is not repeated
        'error.details[].@type',
        'error.details[].links[].url',
      ]),
    );
    const dump = JSON.stringify(shape);
    expect(dump).not.toContain('SECRET');
    expect(dump).not.toContain('AIzaSy');
    expect(dump).not.toContain('spaces');
  });

  it('a 429 with a quota id is recognised: nothing is reported', async () => {
    const shapes: unknown[] = [];
    const client = new GeminiClient({
      apiKey: API_KEY,
      model: 'm',
      fetch: respond(429, {
        error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProject' }] }] },
      }),
      onUnrecognized429: (shape) => void shapes.push(shape),
    });
    await client.extractConcepts(input).catch(() => undefined);
    expect(shapes).toEqual([]);
  });

  it('a body that is not JSON is reported with no fields at all', async () => {
    const shapes: { bodyFields: string[] }[] = [];
    const impl = (async () =>
      new Response('<html>too many</html>', { status: 429 })) as typeof fetch;
    const client = new GeminiClient({
      apiKey: API_KEY,
      model: 'm',
      fetch: impl,
      onUnrecognized429: (shape) => void shapes.push(shape),
    });
    await client.extractConcepts(input).catch(() => undefined);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.bodyFields).toEqual([]);
  });
});
