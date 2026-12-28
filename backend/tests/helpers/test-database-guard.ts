/**
 * Whatever empties or rebuilds the shared database (the global setup and the cleaning after each
 * file) first asks this question: is it a database made to be destroyed? The name must end in
 * `_test`. A wrong TEST_DATABASE_URL (for example the development database) stops the run with a
 * message that names the database, before a single row is touched.
 */
export function assertDisposableDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!/_test$/.test(name)) {
    throw new Error(
      `Refusing to empty the database "${name}": the tests destroy everything in it, so its name must end in "_test" ` +
        '(set TEST_DATABASE_URL to a database made for the tests, for example recap_test).',
    );
  }
}
