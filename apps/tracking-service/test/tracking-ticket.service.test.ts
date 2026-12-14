import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  createInMemoryTrackingRuntime,
  createPostgreSqlTrackingRuntime,
} from '../src/index.js';

describe('tracking ticket services', () => {
  it('returns a scoped session and never stores the raw ticket', async () => {
    const runtime = createInMemoryTrackingRuntime(
      'test-only-secret',
    );
    const issued = await runtime.issue.execute('report-001');
    const session = await runtime.verify.execute(
      issued.trackingTicket,
    );
    const state = runtime.repository.state();

    expect(session.reportId).toBe('report-001');
    expect(JSON.stringify(state)).not.toContain(
      issued.trackingTicket,
    );
  });

  it('rejects malformed and unknown tickets', async () => {
    const runtime = createInMemoryTrackingRuntime(
      'test-only-secret',
    );
    await expect(
      runtime.verify.execute('SPF-NOT-A-TICKET'),
    ).rejects.toMatchObject({
      code: 'INVALID_TRACKING_TICKET',
    });
  });

  it((
    "keeps hashed credentials and sessions available across runtime " +
    "restarts"
  ), async () => {
    const database = new FakeTrackingDatabase();
    const firstRuntime = createPostgreSqlTrackingRuntime(
      'test-only-secret',
      database,
    );
    const issued = await firstRuntime.issue.execute('report-001');

    const restartedRuntime = createPostgreSqlTrackingRuntime(
      'test-only-secret',
      database,
    );
    const session = await restartedRuntime.verify.execute(
      issued.trackingTicket,
    );
    const afterSecondRestart = createPostgreSqlTrackingRuntime(
      'test-only-secret',
      database,
    );

    await expect(
      afterSecondRestart.verify.requireActiveSession(
        session.sessionId,
      ),
    ).resolves.toMatchObject({ reportId: 'report-001' });
    expect(
      JSON.stringify(database),
    ).not.toContain(issued.trackingTicket);
    expect(
      JSON.stringify(database),
    ).not.toContain(session.sessionId);
  });

  it(
    'revokes every previous session when a tracking ticket is rotated',
    async () => {
      const runtime = createInMemoryTrackingRuntime(
        'test-only-secret',
      );
      const issued = await runtime.issue.execute('report-001');
      const oldSession = await runtime.verify.execute(
        issued.trackingTicket,
      );

      const rotated = await runtime.rotate.execute('report-001');

      await expect(
        runtime.verify.requireActiveSession(oldSession.sessionId),
      ).rejects.toMatchObject({
        code: 'TRACKING_SESSION_REQUIRED',
      });
      await expect(
        runtime.verify.requireActiveSession(rotated.session.sessionId),
      ).resolves.toMatchObject({ reportId: 'report-001' });
    },
  );
});

class FakeTrackingDatabase {
  private readonly credentials = new Map<string, Record<string, unknown>>();
  private readonly sessions = new Map<string, Record<string, unknown>>();

  /** Validates query input used by fake tracking database. */
  async query(
    sql: string,
    parameters: readonly unknown[] = [],
  ): Promise<unknown> {
    if (sql.includes('INSERT INTO tracking_credentials')) {
      const [
        reportId,
        lookupHash,
        verifierHash,
        createdAt,
        lastUsedAt,
        revokedAt,
      ] = parameters;
      this.credentials.set(String(lookupHash), {
        report_id: reportId,
        lookup_hash: lookupHash,
        verifier_hash: verifierHash,
        created_at: createdAt,
        last_used_at: lastUsedAt,
        revoked_at: revokedAt,
      });
      return { affectedRows: 1 };
    }
    if (sql.includes(
      'FROM tracking_credentials WHERE lookup_hash',
    )) {
      const row = this.credentials.get(String(parameters[0]));
      return row ? [row] : [];
    }
    if (
      sql.includes(
        'FROM tracking_credentials',
      ) && sql.includes('WHERE report_id')
    ) {
      return [...this.credentials.values()]
        .filter((row) => row.report_id === parameters[0])
        .sort(
          (
            left,
            right,
          ) => Number(left.revoked_at !== null) - Number(
            right.revoked_at !== null,
          ),
        );
    }
    if (sql.includes('INSERT INTO tracking_sessions')) {
      const [
        sessionHash,
        reportId,
        createdAt,
        expiresAt,
      ] = parameters;
      this.sessions.set(String(sessionHash), {
        session_hash: sessionHash,
        report_id: reportId,
        created_at: createdAt,
        expires_at: expiresAt,
      });
      return { affectedRows: 1 };
    }
    if (
      sql.includes('DELETE FROM tracking_sessions WHERE expires_at')
    ) {
      const now = Date.parse(String(parameters[0]));
      for (const [sessionHash, session] of this.sessions) {
        if (
          Date.parse(String(session.expires_at)) <= now
        ) this.sessions.delete(sessionHash);
      }
      return { affectedRows: 1 };
    }
    if (
      sql.includes('DELETE FROM tracking_sessions WHERE report_id')
    ) {
      for (const [sessionHash, session] of this.sessions) {
        if (
          session.report_id === parameters[0]
        ) this.sessions.delete(sessionHash);
      }
      return { affectedRows: 1 };
    }
    if (sql.includes('FROM tracking_sessions')) {
      const row = this.sessions.get(String(parameters[0]));
      return row ? [row] : [];
    }
    throw new Error(`Unexpected SQL in fake database: ${sql}`);
  }
}
