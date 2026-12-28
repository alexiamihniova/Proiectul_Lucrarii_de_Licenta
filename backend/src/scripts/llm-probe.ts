import { loadEnvFile } from '../core/config.js';
import { describePlan, isConfirmed, runProbe } from './llm-probe-lib.js';

/**
 * Manual check of the real API: `npm run llm:probe` shows the plan and sends nothing;
 * `npm run llm:probe -- --yes` makes at most two REAL requests with the key of the environment
 * (LLM_API_KEY, LLM_MODEL, optionally LLM_BASE_URL). Never part of `make test` or of CI.
 * The key is never printed.
 */
async function main(): Promise<void> {
  loadEnvFile();
  const { LLM_PROVIDER, LLM_API_KEY, LLM_MODEL, LLM_BASE_URL } = process.env;
  if (LLM_PROVIDER !== 'gemini' || !LLM_API_KEY || !LLM_MODEL) {
    process.stderr.write(
      'llm:probe needs LLM_PROVIDER=gemini, LLM_MODEL and LLM_API_KEY in the environment or in .env.\n',
    );
    process.exit(1);
  }
  const baseUrl = LLM_BASE_URL || undefined;
  if (!isConfirmed(process.argv.slice(2))) {
    process.stdout.write(`${describePlan(LLM_MODEL, baseUrl).join('\n')}\n`);
    return;
  }
  const lines = await runProbe({ apiKey: LLM_API_KEY, model: LLM_MODEL, baseUrl });
  process.stdout.write(`${lines.join('\n')}\n`);
}

main().catch((error: unknown) => {
  // the class of the error only: a message could contain a URL or a key
  process.stderr.write(`llm:probe failed (${error instanceof Error ? error.name : 'error'})\n`);
  process.exit(1);
});
