import { migrateDown, migrateUp } from '../../src/db/migrate.js';
import { testDatabaseUrl } from './env.js';
import { findStaleWorkers } from './stale-workers.js';
import { assertDisposableDatabase } from './test-database-guard.js';

/** Before the suite: rebuild the test database from scratch with the real migrations. */
export default async function setup(): Promise<void> {
  const url = testDatabaseUrl();
  assertDisposableDatabase(url);
  const stale = findStaleWorkers(url);
  if (stale.length > 0) {
    throw new Error(
      `A worker process from an earlier run is still using the test database and would take the ` +
        `documents of the tests. Stop it first (kill ${stale.map((s) => s.pid).join(' ')}):\n` +
        stale.map((s) => `  ${s.pid}  ${s.command}`).join('\n'),
    );
  }
  await migrateDown(url, Number.MAX_SAFE_INTEGER);
  await migrateUp(url);
}
