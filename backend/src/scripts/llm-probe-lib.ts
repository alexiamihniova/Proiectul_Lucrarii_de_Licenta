import { fieldNames } from '../modules/llm/gemini.js';

/**
 * The probe of the Gemini API (`npm run llm:probe -- --yes`): at most TWO real requests that
 * answer the questions the documentation does not (docs/design/llm.md §2): is the key header
 * accepted, are `systemInstruction` and `responseMimeType` accepted, is `usageMetadata` present,
 * what is `finishReason`, how long did it take, and, on an error, what are the NAMES of the
 * fields of the body.
 *
 * It prints nothing else: never the key, never a value from the body, never a message of the
 * provider. The text it sends is fixed and holds no data of anybody.
 */
export interface ProbeOptions {
  apiKey: string;
  model: string;
  baseUrl?: string;
  /** Defaults to the global `fetch`; tests pass a fake, so nothing reaches the network. */
  fetch?: typeof fetch;
  /** Milliseconds; defaults to `performance.now()`. */
  clock?: () => number;
}

export const MAX_PROBE_REQUESTS = 2;
const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com';

/** The run is confirmed only by an explicit `--yes`. */
export function isConfirmed(argv: readonly string[]): boolean {
  return argv.includes('--yes');
}

export function describePlan(model: string, baseUrl = DEFAULT_BASE_URL): string[] {
  return [
    `llm:probe would make at most ${MAX_PROBE_REQUESTS} REAL requests to the model "${model}" at ${new URL(baseUrl).host},`,
    'with the key of your environment. The text sent is fixed and holds no data.',
    'Nothing was sent. Run it again with --yes to go on.',
  ];
}

interface Outcome {
  status: number;
  ms: number;
  body: unknown;
  retryAfter: boolean;
}

export async function runProbe(options: ProbeOptions): Promise<string[]> {
  const doFetch = options.fetch ?? fetch;
  const now = options.clock ?? (() => performance.now());
  const base = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const url = `${base}/v1beta/models/${encodeURIComponent(options.model)}:generateContent`;
  const out: string[] = [];
  let requests = 0;

  /** One request; a failure of the network is reported by its class only, never by its message. */
  async function send(body: unknown): Promise<Outcome | { network: string }> {
    requests += 1;
    const started = now();
    try {
      const response = await doFetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': options.apiKey },
        body: JSON.stringify(body),
      });
      let parsed: unknown;
      try {
        parsed = await response.json();
      } catch {
        parsed = undefined;
      }
      return {
        status: response.status,
        ms: Math.round(now() - started),
        body: parsed,
        retryAfter: response.headers.has('retry-after'),
      };
    } catch (error) {
      return { network: error instanceof Error ? error.name : 'unknown error' };
    }
  }

  const full = {
    systemInstruction: { parts: [{ text: 'Răspunde numai cu JSON.' }] },
    contents: [{ role: 'user', parts: [{ text: 'Returnează {"ok": true}' }] }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 64 },
  };
  const minimal = { contents: full.contents };

  out.push(`model: ${options.model}   host: ${new URL(base).host}`);
  const first = await send(full);
  if ('network' in first) {
    out.push(`request 1: no answer (${first.network})`);
    return out;
  }
  out.push(
    `request 1 (key header, systemInstruction, responseMimeType): HTTP ${first.status}, ${first.ms} ms`,
  );

  if (first.status >= 200 && first.status < 300) {
    reportSuccess(out, first.body);
    return out;
  }
  reportFailure(out, first);

  // Only a 400 says that a FIELD may be the problem: one more request, with the contents alone,
  // tells it from a problem of the key or of the model. Nothing else is worth a second request.
  if (first.status === 400 && requests < MAX_PROBE_REQUESTS) {
    const second = await send(minimal);
    if ('network' in second) {
      out.push(`request 2 (contents only): no answer (${second.network})`);
    } else {
      out.push(
        `request 2 (contents only, no systemInstruction, no generationConfig): HTTP ${second.status}, ${second.ms} ms`,
      );
      if (second.status >= 200 && second.status < 300) {
        out.push(
          '=> the key header is accepted; systemInstruction or generationConfig was REJECTED by request 1',
        );
      } else {
        reportFailure(out, second);
      }
    }
  }
  return out;
}

function reportSuccess(out: string[], body: unknown): void {
  const candidate = (
    body as {
      candidates?: { finishReason?: unknown; content?: { parts?: { text?: unknown }[] } }[];
    }
  )?.candidates?.[0];
  const text = candidate?.content?.parts
    ?.map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('');
  const json = isJsonObject(text);
  const usage = (body as { usageMetadata?: Record<string, unknown> })?.usageMetadata;
  const finish = candidate?.finishReason;
  out.push('key header x-goog-api-key: accepted');
  out.push('systemInstruction (camelCase) in the request: accepted');
  out.push(
    `responseMimeType application/json: accepted; the reply is JSON: ${json ? 'yes' : 'NO'}`,
  );
  out.push(
    usage && typeof usage === 'object'
      ? `usageMetadata: present, fields: ${Object.keys(usage).join(', ')}`
      : 'usageMetadata: ABSENT',
  );
  out.push(`finishReason: ${typeof finish === 'string' ? finish : 'absent'}`);
}

function isJsonObject(text: string | undefined): boolean {
  if (text === undefined) return false;
  try {
    return typeof JSON.parse(text) === 'object';
  } catch {
    return false;
  }
}

function reportFailure(out: string[], outcome: Outcome): void {
  const fields = fieldNames(outcome.body);
  out.push(
    `  body fields (names only): ${fields.length > 0 ? fields.join(', ') : '(none, or not JSON)'}`,
  );
  out.push(`  Retry-After header: ${outcome.retryAfter ? 'present' : 'absent'}`);
  if (outcome.status === 401 || outcome.status === 403) {
    out.push('  => the key or its header was not accepted');
  }
}
