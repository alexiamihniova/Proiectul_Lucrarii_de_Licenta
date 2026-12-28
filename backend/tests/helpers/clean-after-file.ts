import { afterAll } from 'vitest';
import { createTestPool, truncateAll } from './db.js';
import { testDatabaseUrl } from './env.js';
import { assertDisposableDatabase } from './test-database-guard.js';

/**
 * Registered for every test file (vitest.config.ts, `setupFiles`): the files share one database,
 * and a file that leaves rows behind breaks the next one in an order nobody chose (the order of
 * the files differs between machines, and `student15@example.com` is a name that two files can
 * both want). After each file the tables are emptied. A file that dropped the schema itself (the
 * migration test) leaves nothing to empty: that is not an error.
 */
afterAll(async () => {
  assertDisposableDatabase(testDatabaseUrl()); // outside the try: a wrong database must be loud
  const pool = createTestPool();
  try {
    await truncateAll(pool);
  } catch {
    // the tables may not exist at this moment; nothing to clean
  } finally {
    await pool.end();
  }
});
