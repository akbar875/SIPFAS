import type { QueryRunner } from 'typeorm';

/**
 * Converts the repository's portable `?` placeholders to PostgreSQL's
 * numbered parameters.
 */
export function postgresSql(sql: string): string {
  let parameter = 0;
  return sql.replace(/\?/g, () => `$${++parameter}`);
}

/** Executes SQL against the configured PostgreSQL connection. */
export function postgresQuery(
  runner: QueryRunner,
  sql: string,
  parameters: readonly unknown[] = [],
): Promise<unknown> {
  return runner.query(postgresSql(sql), [...parameters]);
}
