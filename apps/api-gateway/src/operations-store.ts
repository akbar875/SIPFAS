import { randomUUID } from 'node:crypto';
import {
  DomainError,
  type ActorContext,
} from '@sipfas/shared-types';

export interface OperationsSql {
  query(
    sql: string,
    parameters?: readonly unknown[],
  ): Promise<unknown>;
}
export interface Versioned<T> {
  value: T;
  version: number;
}
export interface OperationAudit {
  eventId: string;
  createdAt: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId: string;
  result: string;
}

/**
 * Writes and their audit event commit in one SQL statement. CAS prevents
 * lost updates.
 */
export class OperationsStore {
  private records = new Map<string, Versioned<unknown>>();
  private events: OperationAudit[] = [];
  /**
   * Initializes the dependencies and starting state for operations store.
   */
  constructor(private readonly sql?: OperationsSql) {}

  /** Returns operations store data for the caller. */
  async get<T>(
    key: string,
    initial: T,
  ): Promise<Versioned<T>> {
    if (!this.sql)
      return structuredClone(
        (this.records.get(key) as Versioned<T> | undefined) ?? {
          value: initial,
          version: 0,
        },
      );
    const rows = (await this.sql.query(
      'SELECT value, version FROM operations_records WHERE key = ?',
      [key],
    )) as Array<{ value: T; version: number }>;
    return rows[0] ?? {
      value: structuredClone(initial),
      version: 0,
    };
  }

  /** Validates put input used by operations store. */
  async put<T>(
    key: string,
    value: T,
    expectedVersion: number,
    actor: ActorContext,
    action: string,
  ): Promise<Versioned<T>> {
    const event: OperationAudit = {
      eventId: randomUUID(),
      createdAt: new Date().toISOString(),
      actorId: actor.subject,
      actorRole: actor.role,
      action,
      resourceType: key.split(':')[0]!,
      resourceId: key,
      requestId: actor.requestId,
      result: 'BERHASIL',
    };
    if (this.sql) {
      const change =
        expectedVersion === 0
          ? `
            INSERT INTO operations_records (key, value, version) VALUES (?,
              ?::jsonb, 1) ON
              CONFLICT (key) DO NOTHING RETURNING version
          `
          : `
            UPDATE operations_records SET value = ?::jsonb,
              version = version + 1 WHERE key =
              ? AND version = ? RETURNING version
          `;
      const parameters =
        expectedVersion === 0
          ? [key, JSON.stringify(value)]
          : [JSON.stringify(value), key, expectedVersion];
      const rows = (await this.sql.query(
        `
          WITH changed AS (
        ` +
          `${change}` +
          '), audited AS (\n' +
          '          INSERT INTO operations_audit (event_id, entry) SELECT ' +
          '?, ?::jsonb FROM changed RETURNING event_id\n' +
          '        ) SELECT version FROM changed WHERE EXISTS (SELECT 1 ' +
          'FROM audited)\n' +
          '      ',
        [...parameters, event.eventId, JSON.stringify(event)],
      )) as Array<{ version: number }>;
      if (!rows[0])
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Data telah berubah. Muat ulang sebelum menyimpan.',
        );
      return { value, version: rows[0].version };
    }
    if ((this.records.get(key)?.version ?? 0) !== expectedVersion)
      throw new DomainError(
        'STATE_TRANSITION_CONFLICT',
        'Data telah berubah. Muat ulang sebelum menyimpan.',
      );
    const saved = {
      value: structuredClone(value),
      version: expectedVersion + 1,
    };
    this.records.set(key, saved);
    this.events.push(event);
    return structuredClone(saved);
  }

  /** Resolves audit for operations store. */
  async audit(): Promise<OperationAudit[]> {
    if (!this.sql) return structuredClone(this.events);
    return (
      (await this.sql.query(
        (
          "SELECT entry FROM operations_audit ORDER BY entry->>'createdAt' " +
          "DESC LIMIT 1000"
        ),
      )) as Array<{ entry: OperationAudit }>
    ).map((row) => row.entry);
  }
}
