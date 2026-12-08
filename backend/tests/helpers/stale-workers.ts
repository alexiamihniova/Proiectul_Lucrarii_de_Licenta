import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/**
 * A worker process left behind by an earlier run (for example by a test that was killed) still
 * polls the test database and takes the documents the tests upload. It is better to stop the
 * suite with a clear message than to let it fail in confusing ways.
 *
 * Only workers whose environment names THIS test database count: a development worker on
 * another database is none of our business. Where the environment of a process cannot be read,
 * the process is not reported (this is a safety net, not a gate).
 */
export function findStaleWorkers(databaseUrl: string): { pid: number; command: string }[] {
  let pids: number[];
  try {
    const out = execFileSync('pgrep', ['-f', 'src/worker\\.ts|dist/worker\\.js'], {
      encoding: 'utf8',
    });
    pids = out
      .split('\n')
      .map(Number)
      .filter((pid) => pid > 0 && pid !== process.pid);
  } catch {
    return []; // pgrep exits with 1 when nothing matches, and may be missing altogether
  }
  const stale: { pid: number; command: string }[] = [];
  for (const pid of pids) {
    const environment = environmentOf(pid);
    if (environment?.includes(`DATABASE_URL=${databaseUrl}`)) {
      stale.push({ pid, command: commandOf(pid) });
    }
  }
  return stale;
}

function environmentOf(pid: number): string | undefined {
  try {
    // Linux: NUL-separated; macOS has no /proc, `ps eww` prints the environment after the command
    return readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').join(' ');
  } catch {
    try {
      return execFileSync('ps', ['eww', '-p', String(pid)], { encoding: 'utf8' });
    } catch {
      return undefined;
    }
  }
}

function commandOf(pid: number): string {
  try {
    return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' })
      .trim()
      .slice(0, 100);
  } catch {
    return '(unknown)';
  }
}
