import { describe, expect, it } from 'vitest';
import {
  MAX_PROBE_REQUESTS,
  describePlan,
  isConfirmed,
  runProbe,
} from '../../src/scripts/llm-probe-lib.js';

/**
 * The probe of the real API, tested with a FAKE fetch: nothing reaches the network. It must
 * make at most two requests, print only the facts asked for, and never the key, a value of the
 * body or a message of the provider.
 */
const KEY = 'AIzaSyFAKE-PROBE-KEY-0123456789abcd';
interface Sent {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}
function fakeFetch(
  ...replies: { status?: number; headers?: Record<string, string>; json: unknown }[]
) {
  const sent: Sent[] = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: String(url),
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    const reply = replies[Math.min(sent.length, replies.length) - 1]!;
    return new Response(JSON.stringify(reply.json), {
      status: reply.status ?? 200,
      headers: { 'content-type': 'application/json', ...(reply.headers ?? {}) },
    });
  }) as typeof fetch;
  return { impl, sent };
}
const good = {
  candidates: [{ content: { parts: [{ text: '{"ok": true}' }] }, finishReason: 'STOP' }],
  usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 5, totalTokenCount: 14 },
};
const probe = (impl: typeof fetch) =>
  runProbe({ apiKey: KEY, model: 'some-model', fetch: impl, clock: tick() });
function tick() {
  let t = 0;
  return () => (t += 120);
}

describe('llm:probe', () => {
  it('only an explicit --yes confirms; without it the plan is shown and nothing is sent', () => {
    expect(isConfirmed([])).toBe(false);
    expect(isConfirmed(['--dry'])).toBe(false);
    expect(isConfirmed(['--yes'])).toBe(true);
    const plan = describePlan('some-model').join('\n');
    expect(plan).toContain(`at most ${MAX_PROBE_REQUESTS} REAL requests`);
    expect(plan).toContain('Nothing was sent');
    expect(plan).not.toContain(KEY);
  });

  it('a good answer: one request, and the facts: header, fields, usageMetadata, finishReason, duration', async () => {
    const { impl, sent } = fakeFetch({ json: good });
    const report = (await probe(impl)).join('\n');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.headers['x-goog-api-key']).toBe(KEY);
    expect(sent[0]!.url).not.toContain(KEY);
    expect(sent[0]!.body).toHaveProperty('systemInstruction');
    expect(sent[0]!.body).toMatchObject({
      generationConfig: { responseMimeType: 'application/json' },
    });
    expect(report).toContain('HTTP 200');
    expect(report).toMatch(/\d+ ms/);
    expect(report).toContain('x-goog-api-key: accepted');
    expect(report).toContain('systemInstruction (camelCase) in the request: accepted');
    expect(report).toContain('responseMimeType application/json: accepted; the reply is JSON: yes');
    expect(report).toContain(
      'usageMetadata: present, fields: promptTokenCount, candidatesTokenCount, totalTokenCount',
    );
    expect(report).toContain('finishReason: STOP');
    expect(report).not.toContain(KEY);
  });

  it('usageMetadata missing or a reply that is not JSON is said plainly', async () => {
    const { impl } = fakeFetch({
      json: { candidates: [{ content: { parts: [{ text: 'nu este JSON' }] } }] },
    });
    const report = (await probe(impl)).join('\n');
    expect(report).toContain('usageMetadata: ABSENT');
    expect(report).toContain('the reply is JSON: NO');
    expect(report).toContain('finishReason: absent');
  });

  it('a 400 earns exactly one more request, with the contents alone, and says which part was rejected', async () => {
    const { impl, sent } = fakeFetch(
      {
        status: 400,
        json: {
          error: {
            code: 400,
            message: 'Unknown name "systemInstruction"',
            status: 'INVALID_ARGUMENT',
          },
        },
      },
      { json: good },
    );
    const report = (await probe(impl)).join('\n');
    expect(sent).toHaveLength(2);
    expect(Object.keys(sent[1]!.body)).toEqual(['contents']);
    expect(report).toContain('HTTP 400');
    expect(report).toContain(
      'body fields (names only): error, error.code, error.message, error.status',
    );
    expect(report).toContain('systemInstruction or generationConfig was REJECTED');
    expect(report).not.toContain('Unknown name'); // a message of the provider is never printed
  });

  it('never more than two requests, even if both fail', async () => {
    const { impl, sent } = fakeFetch({ status: 400, json: { error: { code: 400 } } });
    await probe(impl);
    expect(sent.length).toBeLessThanOrEqual(MAX_PROBE_REQUESTS);
    expect(sent).toHaveLength(2);
  });

  it('a 429 gets no second request; only field names and the presence of Retry-After are printed', async () => {
    const { impl, sent } = fakeFetch({
      status: 429,
      headers: { 'retry-after': '31' },
      json: {
        error: {
          code: 429,
          message: 'SECRET-MESSAGE with the key AIzaSyFAKE',
          details: [{ violations: [{ quotaId: 'SECRET-QUOTA-ID' }] }],
        },
      },
    });
    const report = (await probe(impl)).join('\n');
    expect(sent).toHaveLength(1);
    expect(report).toContain('HTTP 429');
    expect(report).toContain('error.details[].violations[].quotaId');
    expect(report).toContain('Retry-After header: present');
    expect(report).not.toContain('SECRET');
    expect(report).not.toContain('31');
  });

  it('a 401 says that the key or its header was not accepted, and does not retry', async () => {
    const { impl, sent } = fakeFetch({ status: 401, json: { error: { code: 401 } } });
    const report = (await probe(impl)).join('\n');
    expect(sent).toHaveLength(1);
    expect(report).toContain('the key or its header was not accepted');
  });

  it('a network failure is reported by its class, not by its message (which could hold a URL or a key)', async () => {
    const impl = (async () => {
      throw new TypeError(`fetch failed for https://x/?key=${KEY}`);
    }) as typeof fetch;
    const report = (await probe(impl)).join('\n');
    expect(report).toContain('no answer (TypeError)');
    expect(report).not.toContain(KEY);
    expect(report).not.toContain('fetch failed');
  });
});
