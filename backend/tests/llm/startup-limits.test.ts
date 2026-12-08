import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VALID_ENV } from '../helpers/env.js';

/**
 * A real provider without the limits of its project (RPM, RPD) must stop the server AND the
 * worker before they open anything: the limits are never defaults of the code (ADR-0012,
 * docs/design/llm.md §13). The real entry points are started as processes, as in
 * tests/worker-startup.test.ts; nothing reaches a provider.
 */
const KEY = 'AIzaSy-startup-test-key-0123456789';
const REAL = {
  ...VALID_ENV,
  LLM_PROVIDER: 'gemini',
  LLM_MODEL: 'some-model',
  LLM_API_KEY: KEY,
};

function start(entry: string, env: NodeJS.ProcessEnv) {
  const result = spawnSync(resolve('node_modules/.bin/tsx'), [entry], {
    env: { ...env, PATH: process.env.PATH ?? '' },
    encoding: 'utf8',
    timeout: 30_000,
  });
  const lastLine = result.stderr.trim().split('\n').pop() ?? '{}';
  return {
    status: result.status,
    stderr: result.stderr,
    failure: JSON.parse(lastLine) as { error: string; config_error: boolean },
  };
}

describe.each(['src/worker.ts', 'src/server.ts'])(
  '%s with a real provider and no limits',
  (entry) => {
    it.each(['LLM_RPM', 'LLM_MODEL_RPD'])(
      'refuses to start without %s, naming it, and never prints the key',
      (name) => {
        const env: NodeJS.ProcessEnv = { ...REAL, LLM_RPM: '10', LLM_MODEL_RPD: '250' };
        delete env[name];
        const { status, failure, stderr } = start(entry, env);
        expect(status).toBe(1);
        expect(failure.config_error).toBe(true);
        expect(failure.error).toContain(name);
        expect(stderr).not.toContain(KEY);
      },
    );
  },
);
