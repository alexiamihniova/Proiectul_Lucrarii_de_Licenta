import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { findStaleWorkers } from './helpers/stale-workers.js';

describe('the check for workers left behind by an earlier run', () => {
  it('finds nothing when no worker uses the database', () => {
    expect(findStaleWorkers('postgres://localhost:5432/no_such_database_for_this_test')).toEqual(
      [],
    );
  });

  it('finds a process that looks like a worker and names this database, and only that one', async () => {
    const url = 'postgres://localhost:5432/recap_stale_check_test';
    // a stand-in: its command line contains "src/worker.ts" and its environment names the database
    const child = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 60000)', 'src/worker.ts'], {
      env: { PATH: process.env.PATH ?? '', DATABASE_URL: url },
      stdio: 'ignore',
    });
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(findStaleWorkers(url).map((s) => s.pid)).toContain(child.pid);
      expect(findStaleWorkers('postgres://localhost:5432/another_database')).toEqual([]);
    } finally {
      child.kill('SIGKILL');
    }
  });
});
