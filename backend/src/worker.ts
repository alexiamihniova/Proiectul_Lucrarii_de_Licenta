import { pino } from 'pino';
import type { Logger } from 'pino';
import { ConfigError, loadConfig, loadEnvFile } from './core/config.js';
import type { Config } from './core/config.js';
import type { WorkerTask } from './core/worker.js';
import { assertPollInterval, startWorker } from './core/worker.js';
import { createDatabase } from './db/client.js';
import type { Database } from './db/client.js';
import { authWorkerTasks, createAuthService } from './modules/auth/service.js';
import { createDocumentsService, documentsWorkerTasks } from './modules/documents/service.js';
import { analysisWorkerTasks, createAnalysisService } from './modules/analysis/service.js';
import {
  EXTRACT_CONCEPTS_PROMPT_VERSION,
  createLlmClient,
  createLlmService,
  llmLimitsFromConfig,
  systemClock,
} from './modules/llm/service.js';
import type { LlmLimits } from './modules/llm/service.js';
import { createPasswordResetSender } from './modules/reminders/service.js';

/**
 * Background worker entry point: `npm run dev:worker` / `npm run start:worker`.
 * Segments register their tasks in `collectTasks()` by calling a function exported from
 * their module's `service.ts`.
 */
function collectTasks(deps: {
  config: Config;
  db: Database;
  log: Logger;
  llmLimits: LlmLimits;
}): WorkerTask[] {
  const { llmLimits, ...base } = deps;
  // ONE documents service for the whole process: auth needs its file store, and the queue its tasks.
  // The analysis needs the documents service (it reads the structure) and the documents service
  // needs the analysis (the queue calls it): the function is handed over after both exist.
  const llm = createLlmService({
    db: deps.db,
    client: createLlmClient(deps.config, deps.log),
    limits: llmLimits,
    clock: systemClock,
    log: deps.log,
    promptVersion: EXTRACT_CONCEPTS_PROMPT_VERSION,
  });
  const wiring: { analyse?: ReturnType<typeof createAnalysisService>['analyseDocument'] } = {};
  const documents = createDocumentsService({
    ...base,
    analyseDocument: (input, signal, clock) => wiring.analyse!(input, signal, clock),
  });
  const analysis = createAnalysisService({
    db: deps.db,
    log: deps.log,
    llm,
    documents,
    batchMaxChars: deps.config.llm.batchMaxChars,
  });
  wiring.analyse = analysis.analyseDocument;
  const auth = createAuthService({
    ...base,
    sendPasswordResetEmail: createPasswordResetSender(base),
    userFiles: documents.userFiles,
  });
  return [
    ...authWorkerTasks(auth),
    ...documentsWorkerTasks(documents, { pollIntervalMs: deps.config.worker.pollIntervalMs }),
    ...analysisWorkerTasks(analysis),
    // Segment 7:   ...adminWorkerTasks(deps)
    // Segment 8:   ...remindersWorkerTasks(deps)
  ];
}

async function main(): Promise<void> {
  loadEnvFile();
  const config = loadConfig();
  assertPollInterval(config.worker.pollIntervalMs); // before anything is opened
  const llmLimits = llmLimitsFromConfig(config); // a real provider without its limits does not start
  const log = pino({ level: config.logLevel, base: { service: 'recap-worker' } });
  const db = createDatabase({ url: config.database.url, poolMax: config.database.poolMax });
  await db.pool.query('SELECT 1');

  const worker = startWorker(collectTasks({ config, db, log, llmLimits }), log);

  const shutdown = async (signal: string) => {
    log.info({ signal }, 'shutting down');
    await worker.stop();
    await db.close();
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(
    `${JSON.stringify({ level: 'fatal', msg: 'worker startup failed', error: message, config_error: error instanceof ConfigError })}\n`,
  );
  process.exit(1);
});
