import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VALID_ENV } from './helpers/env.js';
import { assertDisposableDatabase } from './helpers/test-database-guard.js';

/** What may be emptied: only a database whose name ends in `_test`. */
describe('the guard of the shared test database', () => {
  it.each([
    'postgres://localhost:5432/recap_test',
    'postgres://u:p@db.example:5432/another_test',
    'postgres://localhost/x_test?sslmode=disable',
  ])('accepts %s', (url) => {
    expect(() => assertDisposableDatabase(url)).not.toThrow();
  });

  it.each([
    'postgres://localhost:5432/recap_dev',
    'postgres://localhost:5432/recap',
    'postgres://localhost:5432/test_data', // contains "test" but does not end in _test
    'postgres://localhost:5432/recap_test_backup',
    'postgres://localhost:5432/',
  ])('refuses %s, naming the database', (url) => {
    expect(() => assertDisposableDatabase(url)).toThrow(/must end in "_test"/);
  });

  it('the message names the database and never prints a password', () => {
    expect(() => assertDisposableDatabase('postgres://user:secret-pass@h:5432/recap_dev')).toThrow(
      /"recap_dev"/,
    );
    try {
      assertDisposableDatabase('postgres://user:secret-pass@h:5432/recap_dev');
    } catch (error) {
      expect((error as Error).message).not.toContain('secret-pass');
    }
  });

  it('the whole suite refuses to start on a database that does not end in _test, before any change', () => {
    const result = spawnSync(resolve('node_modules/.bin/vitest'), ['run', 'tests/config.test.ts'], {
      env: {
        ...VALID_ENV,
        PATH: process.env.PATH ?? '',
        HOME: process.env.HOME ?? '',
        ...(process.env.USER ? { USER: process.env.USER } : {}),
        TEST_DATABASE_URL: 'postgres://localhost:5432/test_data',
      },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain('must end in "_test"');
  });
});
