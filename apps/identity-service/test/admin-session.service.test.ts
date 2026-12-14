import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { Permission } from '@sipfas/shared-types';
import {
  createInMemoryIdentityRuntime,
  createPostgreSqlIdentityRuntime,
} from '../src/index.js';

afterEach(() => vi.unstubAllEnvs());

describe('AdminSessionService', () => {
  it('issues an opaque session and resolves an admin actor', async () => {
    const runtime = createInMemoryIdentityRuntime({
      email: 'admin@example.local',
      password: 'development-password',
      sessionSecret: 'test-session-secret',
    });
    const login = await runtime.service.login(
      'admin@example.local',
      'development-password',
      'req-001',
    );
    const actor = runtime.service.authenticate(
      login.token,
      'req-002',
    );

    expect(login.token).not.toContain('admin@example.local');
    expect(actor).toMatchObject({
      authenticated: true,
      role: 'ADMIN',
      subject: 'admin-development',
    });
  });

  it('rejects an expired or logged-out session', async () => {
    const runtime = createInMemoryIdentityRuntime({
      email: 'admin@example.local',
      password: 'development-password',
      sessionSecret: 'test-session-secret',
    });
    const login = await runtime.service.login(
      'admin@example.local',
      'development-password',
      'req-001',
    );
    await runtime.service.logout(login.token);

    expect(
      () => runtime.service.authenticate(login.token, 'req-002'),
    ).toThrowError(
      /Sesi tidak valid/,
    );
  });

  it(
    'supports supervisor and field officer sessions in the internal portal',
    async () => {
      const runtime = createInMemoryIdentityRuntime({
        sessionSecret: 'test-session-secret',
        users: [
          {
            id: 'supervisor-001',
            email: 'supervisor@example.local',
            password: 'development-password',
            role: 'SUPERVISOR',
            scope: 'GLOBAL',
          },
          {
            id: 'officer-001',
            email: 'officer@example.local',
            password: 'development-password',
            role: 'OFFICER',
            scope: 'GLOBAL',
          },
        ],
      });

      const supervisorLogin = await runtime.service.login(
        'supervisor@example.local',
        'development-password',
        'req-supervisor',
      );
      const officerLogin = await runtime.service.login(
        'officer@example.local',
        'development-password',
        'req-officer',
      );

      expect(
        runtime.service.authenticate(
          supervisorLogin.token,
          'req-supervisor-2',
        ).role,
      ).toBe('SUPERVISOR');
      expect(
        runtime.service.authenticate(
          officerLogin.token,
          'req-officer-2',
        ).role,
      ).toBe('OFFICER');
    },
  );

  it((
    "grants feedback access to the environment-configured development " +
    "admin"
  ), async () => {
    vi.stubEnv('ADMIN_EMAIL', 'admin@example.local');
    vi.stubEnv('ADMIN_PASSWORD', 'development-password');
    const runtime = createInMemoryIdentityRuntime();
    const login = await runtime.service.login(
      'admin@example.local',
      'development-password',
      'req-admin',
    );
    const actor = runtime.service.authenticate(
      login.token,
      'req-admin-2',
    );

    expect(actor.permissions).toContain(
      Permission.PUBLIC_FEEDBACK_READ,
    );
    expect(actor.permissions).toContain(
      Permission.PUBLIC_FEEDBACK_MODERATE,
    );
  });

  it((
    "does not treat a missing scope as global for internal directory " +
    "results"
  ), () => {
    const runtime = createInMemoryIdentityRuntime({
      users: [
        {
          id: 'admin-no-scope',
          email: 'admin-no-scope@example.local',
          password: 'development-password',
          role: 'ADMIN',
          scope: null,
        },
        {
          id: 'officer-no-scope',
          email: 'officer-no-scope@example.local',
          password: 'development-password',
          role: 'OFFICER',
          scope: null,
        },
        {
          id: 'officer-pupr',
          email: 'officer-pupr@example.local',
          password: 'development-password',
          role: 'OFFICER',
          scope: 'pupr',
        },
      ],
    });

    expect(
      runtime.service.adminNotificationRecipients('pupr'),
    ).toEqual([]);
    expect(
      runtime.service.supervisorNotificationRecipients('pupr'),
    ).toEqual([]);
    expect(runtime.service.listActiveOfficers('pupr')).toEqual([
      { id: 'officer-pupr', label: 'officer-pupr' },
    ]);
  });

  it('restores hashed sessions after a runtime restart', async () => {
    const database = new FakeIdentityDatabase();
    const config = {
      email: 'admin@example.local',
      password: 'development-password',
      sessionSecret: 'test-session-secret',
    };
    const firstRuntime = await createPostgreSqlIdentityRuntime(
      config,
      database,
    );
    const login = await firstRuntime.service.login(
      'admin@example.local',
      'development-password',
      'req-001',
    );

    const restartedRuntime = await createPostgreSqlIdentityRuntime(
      config,
      database,
    );
    expect(
      restartedRuntime.service.authenticate(login.token, 'req-002'),
    ).toMatchObject({
      authenticated: true,
      role: 'ADMIN',
      subject: 'admin-development',
    });
    expect(JSON.stringify(database)).not.toContain(login.token);
  });

  it(
    'rejects a persisted session when the account is no longer configured',
    async () => {
      const database = new FakeIdentityDatabase();
      const firstRuntime = await createPostgreSqlIdentityRuntime(
        {
          email: 'admin@example.local',
          password: 'development-password',
          sessionSecret: 'test-session-secret',
        },
        database,
      );
      const login = await firstRuntime.service.login(
        'admin@example.local',
        'development-password',
        'req-001',
      );
      const restartedRuntime = await createPostgreSqlIdentityRuntime(
        {
          sessionSecret: 'test-session-secret',
          users: [],
        },
        database,
      );

      expect(() =>
        restartedRuntime.service.authenticate(login.token, 'req-002'),
      ).toThrowError(/Sesi tidak valid/);
    },
  );
  it(
    'invalidates persisted sessions after changing a password even ' +
      'when role and scope stay the same',
    async () => {
      const database = new FakeIdentityDatabase();
      const config = {
        email: 'admin@example.local',
        password: 'development-password',
        sessionSecret: 'test-session-secret',
      };
      const first = await createPostgreSqlIdentityRuntime(
        config,
        database,
      );
      const login = await first.service.login(
        config.email,
        config.password,
        'credential-rotation',
      );
      const changed = await createPostgreSqlIdentityRuntime(
        {
          ...config,
          password: 'different-development-password',
        },
        database,
      );
      expect(() =>
        changed.service.authenticate(login.token, 'old-session'),
      ).toThrow();
      const fresh = await changed.service.login(
        config.email,
        'different-development-password',
        'fresh-session',
      );
      expect(
        changed.service.authenticate(
          fresh.token,
          'fresh-request',
        ).role,
      ).toBe(
        'ADMIN',
      );
      expect(
        changed.service.authenticate(fresh.token, 'fresh-request'),
      ).not.toHaveProperty('credentialVersion');
    },
  );
});

class FakeIdentityDatabase {
  private readonly sessions = new Map<string, Record<string, unknown>>();

  /** Validates query input used by fake identity database. */
  async query(
    sql: string,
    parameters: readonly unknown[] = [],
  ): Promise<unknown> {
    if (sql.includes('INSERT INTO admin_sessions')) {
      const [sessionHash, actorJson, expiresAt] = parameters;
      this.sessions.set(String(sessionHash), {
        session_hash: sessionHash,
        actor_json: actorJson,
        expires_at: expiresAt,
      });
      return { affectedRows: 1 };
    }
    if (sql.includes('FROM admin_sessions')) {
      const now = Date.parse(String(parameters[0]));
      return [...this.sessions.values()].filter(
        (session) => Date.parse(String(session.expires_at)) > now,
      );
    }
    if (sql.includes(
      'DELETE FROM admin_sessions WHERE expires_at',
    )) {
      const now = Date.parse(String(parameters[0]));
      for (const [sessionHash, session] of this.sessions) {
        if (Date.parse(String(session.expires_at)) <= now)
          this.sessions.delete(sessionHash);
      }
      return { affectedRows: 1 };
    }
    if (
      sql.includes('DELETE FROM admin_sessions WHERE session_hash')
    ) {
      this.sessions.delete(String(parameters[0]));
      return { affectedRows: 1 };
    }
    throw new Error(`Unexpected SQL in fake database: ${sql}`);
  }
}
