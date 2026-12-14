import {
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { totpCounter } from './totp.js';
import {
  AuthenticationError,
  DomainError,
  ForbiddenError,
  Permission,
  ValidationError,
  type ActorContext,
  type InternalRole,
} from '@sipfas/shared-types';

export const ADMIN_SESSION_COOKIE = 'sipfas_admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const SESSION_IDLE_TTL_MS = 30 * 60 * 1000;

interface AdminUser {
  totpSecret?: string;
  credentialVersion: string;
  id: string;
  email: string;
  passwordHash: string;
  role: InternalRole;
  scope: string | null;
  permissions: readonly string[];
  active: boolean;
}

export interface AdminSessionSnapshot {
  lastSeenAt?: number;
  credentialVersion?: string;
  sessionHash: string;
  actor: ActorContext;
  expiresAt: number;
}

export interface AdminSessionPersistence {
  touch(
    sessionHash: string,
    lastSeenAt: number,
  ): Promise<void>;
  consumeMfaCounter(
    userId: string,
    counter: number,
  ): Promise<boolean>;
  loadActive(now: number): Promise<AdminSessionSnapshot[]>;
  save(session: AdminSessionSnapshot): Promise<void>;
  delete(sessionHash: string): Promise<void>;
  deleteExpired(now: number): Promise<void>;
}

export interface IdentitySqlExecutor {
  query(
    sql: string,
    parameters?: readonly unknown[],
  ): Promise<unknown>;
}

export interface InternalLoginResult {
  userId: string;
  role: InternalRole;
  expiresAt: string;
}

export interface AdminIdentityConfig {
  totpSecret?: string;
  id?: string;
  email?: string;
  password?: string;
  passwordHash?: string;
  role?: InternalRole;
  scope?: string | null;
  sessionSecret?: string;
  permissions?: readonly string[];
  users?: readonly InternalIdentityUserConfig[];
}

export interface InternalIdentityUserConfig {
  totpSecret?: string;
  id: string;
  email?: string;
  role: InternalRole;
  password?: string;
  passwordHash?: string;
  scope?: string | null;
  permissions?: readonly string[];
}

const defaultPermissionsByRole: Record<InternalRole, readonly string[]> = {
  ADMIN: [
    Permission.AUDIT_OPERATIONAL_READ,
    Permission.PUBLIC_FEEDBACK_READ,
    Permission.PUBLIC_FEEDBACK_MODERATE,
  ],
  SUPERVISOR: [Permission.AUDIT_OPERATIONAL_READ],
  OFFICER: [],
};

/** Normalizes email. */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Hashes password. */
function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derivedKey = scryptSync(password, salt, 64);
  return `${salt.toString('hex')}.${derivedKey.toString('hex')}`;
}

/** Verifies password. */
async function verifyPassword(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  try {
    const [saltHex, keyHex] = encodedHash.split('.');
    if (
      !saltHex ||
      !keyHex ||
      !/^[a-f0-9]{32}$/i.test(saltHex) ||
      !/^[a-f0-9]{128}$/i.test(keyHex)
    )
      return false;
    const expected = Buffer.from(keyHex, 'hex');
    const actual = await new Promise<Buffer>((
      resolve,
      reject,
    ) =>
      scrypt(
        password,
        Buffer.from(saltHex, 'hex'),
        expected.length,
        (
          error,
          value,
        ) => (error ? reject(error) : resolve(value)),
      ),
    );
    return (
      expected.length > 0 &&
      expected.length === actual.length &&
      timingSafeEqual(expected, actual)
    );
  } catch {
    return false;
  }
}

/** Rejects values that fail the credentials check. */
function assertCredentials(
  email: string,
  password: string,
): void {
  if (!email || !/^\S+@\S+\.\S+$/.test(email))
    throw new ValidationError('Email Admin tidak valid.');
  if (!password || password.length < 8 || password.length > 128) {
    throw new ValidationError(
      'Password Admin harus berisi 8 sampai 128 karakter.',
    );
  }
}

export class AdminSessionService {
  private readonly mfaCounters = new Map<string, number>();
  private readonly dummyHash = hashPassword(
    randomBytes(32).toString('hex'),
  );
  private readonly users = new Map<string, AdminUser>();
  private readonly sessions = new Map<string, AdminSessionSnapshot>();

  /** Initializes the dependencies and starting state for admin session. */
  constructor(
    private readonly sessionSecret: string,
    private readonly persistence?: AdminSessionPersistence,
  ) {}

  /** Loads sessions. */
  hydrateSessions(sessions: readonly AdminSessionSnapshot[]): void {
    const now = Date.now();
    for (const session of sessions) {
      const user = [...this.users.values()].find(
        (user) => user.id === session.actor.subject,
      );
      if (
        session.expiresAt > now &&
        user &&
        session.credentialVersion === user.credentialVersion
      )
        this.sessions.set(session.sessionHash, {
          ...session,
          actor: { ...session.actor },
        });
    }
  }

  /** Registers development admin. */
  registerDevelopmentAdmin(input: {
    totpSecret?: string;
    id: string;
    email: string;
    passwordHash: string;
    credentialVersionSeed?: string;
    role?: InternalRole;
    scope: string | null;
    permissions?: readonly string[];
  }): void {
    this.users.set(normalizeEmail(input.email), {
      ...(input.totpSecret ? {
        totpSecret: input.totpSecret,
      } : {}),
      id: input.id,
      email: normalizeEmail(input.email),
      passwordHash: input.passwordHash,
      credentialVersion: createHmac('sha256', this.sessionSecret)
        .update(
          `${
            normalizeEmail(input.email)
          }:${
            input.credentialVersionSeed ?? `hash:${
            input.passwordHash
          }`
          }:${
            input.totpSecret ?? ''
          }`,
        )
        .digest('hex'),
      role: input.role ?? 'ADMIN',
      scope: input.scope,
      permissions: [
        ...(input.permissions ??
          defaultPermissionsByRole[input.role ?? 'ADMIN']),
      ],
      active: true,
    });
  }

  /** Checks whether the current value is configured. */
  isConfigured(): boolean {
    return this.users.size > 0;
  }

  /** Validates account info input used by admin session. */
  accountInfo(actor: ActorContext) {
    const user = [...this.users.values()].find(
      (item) => item.id === actor.subject,
    );
    if (!user) throw new AuthenticationError();
    return {
      userId: user.id,
      email: user.email,
      role: user.role,
      scope: user.scope,
      active: user.active,
    };
  }

  /** Lists sessions. */
  listSessions(actor: ActorContext) {
    if (actor.role !== 'ADMIN' || actor.scope !== 'GLOBAL')
      throw new ForbiddenError();
    return [...this.sessions.values()]
      .filter((session) => session.expiresAt > Date.now())
      .map((session) => ({
        userId: session.actor.subject!,
        role: session.actor.role,
        expiresAt: new Date(session.expiresAt).toISOString(),
      }));
  }

  /** Revokes user sessions. */
  async revokeUserSessions(
    actor: ActorContext,
    userId: string,
  ): Promise<number> {
    if (actor.role !== 'ADMIN' || actor.scope !== 'GLOBAL')
      throw new ForbiddenError();
    let count = 0;
    for (const [key, session] of this.sessions) {
      if (session.actor.subject !== userId) continue;
      await this.persistence?.delete(key);
      this.sessions.delete(key);
      count++;
    }
    return count;
  }

  /** Selects the administrators who should receive the notification. */
  adminNotificationRecipients(departmentId: string | null): string[] {
    return [...this.users.values()]
      .filter((user) => user.active && user.role === 'ADMIN')
      .filter((user) => user.scope !== null)
      .filter(
        (user) =>
          !departmentId || user.scope === 'GLOBAL' ||
            user.scope === departmentId,
      )
      .map((user) => user.id);
  }

  /** Selects recipients for notifications about dashboard operations. */
  dashboardNotificationRecipients(departmentId: string | null): string[] {
    return [...this.users.values()]
      .filter((user) => user.active && user.scope !== null)
      .filter(
        (user) => user.role === 'ADMIN' || user.role === 'SUPERVISOR',
      )
      .filter(
        (user) =>
          user.scope === 'GLOBAL' ||
          (departmentId !== null && user.scope === departmentId),
      )
      .map((user) => user.id);
  }

  /**
   * Assignment hanya boleh menunjuk akun petugas aktif; ID dari form tidak
   * dianggap tepercaya.
   */
  isActiveOfficer(userId: string): boolean {
    return [...this.users.values()].some(
      (user) => user.id === userId && user.role === 'OFFICER' &&
        user.active,
    );
  }

  /** Lists active officers. */
  listActiveOfficers(
    departmentId: string,
  ): Array<{ id: string; label: string }> {
    return [...this.users.values()]
      .filter((user) => user.active && user.role === 'OFFICER')
      .filter(
        (user) =>
          user.scope !== null &&
          (user.scope === 'GLOBAL' || user.scope === departmentId),
      )
      .map((user) => ({ id: user.id, label: user.id }));
  }

  /** Selects supervisors eligible to receive the notification. */
  supervisorNotificationRecipients(departmentId: string | null): string[] {
    return [...this.users.values()]
      .filter((user) => user.active && user.role === 'SUPERVISOR')
      .filter((user) => user.scope !== null)
      .filter(
        (user) =>
          !departmentId || user.scope === 'GLOBAL' ||
            user.scope === departmentId,
      )
      .map((user) => user.id);
  }

  /**
   * Authenticates the supplied credentials and starts a admin session
   * session.
   */
  async login(
    email: string,
    password: string,
    requestId: string,
    otp?: string,
  ): Promise<{ token: string; result: InternalLoginResult }> {
    const normalizedEmail = normalizeEmail(email);
    assertCredentials(normalizedEmail, password);
    const user = this.users.get(normalizedEmail);
    const validPassword = await verifyPassword(
      password,
      user?.passwordHash ?? this.dummyHash,
    );
    if (!user || !user.active || !validPassword) {
      throw new DomainError(
        'ADMIN_LOGIN_INVALID',
        'Email atau password Admin salah.',
      );
    }
    if (user.totpSecret) {
      if (!otp)
        throw new DomainError(
          'ADMIN_MFA_REQUIRED',
          'Masukkan kode autentikator untuk melanjutkan.',
        );
      const counter = totpCounter(user.totpSecret, otp);
      if (counter === null)
        throw new DomainError(
          'ADMIN_LOGIN_INVALID',
          'Kode autentikator tidak valid atau sudah digunakan.',
        );
      const consumed = this.persistence
        ? await this.persistence.consumeMfaCounter(user.id, counter)
        : counter > (this.mfaCounters.get(user.id) ?? -1);
      if (!consumed)
        throw new DomainError(
          'ADMIN_LOGIN_INVALID',
          'Kode autentikator tidak valid atau sudah digunakan.',
        );
      this.mfaCounters.set(user.id, counter);
    }

    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    const sessionHash = this.hashSessionToken(token);
    const session: AdminSessionSnapshot = {
      lastSeenAt: now,
      credentialVersion: user.credentialVersion,
      sessionHash,
      actor: {
        authenticated: true,
        subject: user.id,
        role: user.role,
        scope: user.scope,
        requestId,
        permissions: user.permissions,
      },
      expiresAt: now + SESSION_TTL_MS,
    };
    await this.persistence?.save(session);
    this.sessions.set(sessionHash, session);
    return {
      token,
      result: {
        userId: user.id,
        role: user.role,
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      },
    };
  }

  /** Validates authenticate input used by admin session. */
  authenticate(
    token: string | undefined,
    requestId: string,
  ): ActorContext {
    if (!token) throw new AuthenticationError();
    const key = this.hashSessionToken(token);
    const session = this.sessions.get(key);
    const now = Date.now();
    if (
      !session ||
      session.expiresAt <= now ||
      now - (session.lastSeenAt ??
        session.expiresAt - SESSION_TTL_MS) >=
        SESSION_IDLE_TTL_MS
    ) {
      this.sessions.delete(key);
      throw new AuthenticationError();
    }
    const currentUser = [...this.users.values()].find(
      (user) => user.id === session.actor.subject,
    );
    const currentPermissions = [...(currentUser?.permissions ?? [])]
      .sort()
      .join('\u0000');
    const sessionPermissions = [...(session.actor.permissions ?? [])]
      .sort()
      .join('\u0000');
    if (
      !currentUser ||
      !currentUser.active ||
      currentUser.credentialVersion !== session.credentialVersion ||
      currentUser.role !== session.actor.role ||
      currentUser.scope !== session.actor.scope ||
      currentPermissions !== sessionPermissions
    ) {
      this.sessions.delete(key);
      throw new AuthenticationError();
    }
    session.lastSeenAt = now;
    // A failed persistence write can only shorten activity across restarts.
    void this.persistence?.touch(
      session.sessionHash,
      now,
    ).catch(() => undefined);
    return { ...session.actor, requestId };
  }

  /** Ends the current session and clears its client credentials. */
  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const sessionHash = this.hashSessionToken(token);
    this.sessions.delete(sessionHash);
    await this.persistence?.delete(sessionHash);
  }

  /** Hashes session token. */
  private hashSessionToken(token: string): string {
    return createHash('sha256')
      .update(`${this.sessionSecret}:${token}`)
      .digest('hex');
  }
}

/** Creates in memory identity runtime. */
export function createInMemoryIdentityRuntime(
  config: AdminIdentityConfig = {},
) {
  return createIdentityRuntime(config);
}

/** Creates postgre SQL identity runtime. */
export async function createPostgreSqlIdentityRuntime(
  config: AdminIdentityConfig,
  database: IdentitySqlExecutor,
) {
  const persistence = new PostgreSqlAdminSessionPersistence(database);
  const runtime = createIdentityRuntime(config, persistence);
  const now = Date.now();
  await persistence.deleteExpired(now);
  runtime.service.hydrateSessions(await persistence.loadActive(now));
  return { ...runtime, persistence };
}

/** Creates identity runtime. */
function createIdentityRuntime(
  config: AdminIdentityConfig,
  persistence?: AdminSessionPersistence,
) {
  const service = new AdminSessionService(
    config.sessionSecret ??
      process.env.ADMIN_SESSION_SECRET ??
      randomBytes(32).toString('hex'),
    persistence,
  );
  const configuredUsers =
    config.users ??
    (config.email || config.password || config.passwordHash
      ? [
          {
            id: config.id ?? 'admin-development',
            email: config.email ?? '',
            password: config.password,
            passwordHash: config.passwordHash,
            role: config.role ?? 'ADMIN',
            scope: config.scope ?? 'GLOBAL',
            permissions: config.permissions,
            totpSecret: config.totpSecret,
          },
        ]
      : [
          {
            id: 'admin-development',
            email: process.env.ADMIN_EMAIL,
            password: process.env.ADMIN_PASSWORD,
            passwordHash: process.env.ADMIN_PASSWORD_HASH,
            role: 'ADMIN' as const,
            scope: process.env.ADMIN_SCOPE ?? 'GLOBAL',
            permissions: defaultPermissionsByRole.ADMIN,
            totpSecret: process.env.ADMIN_TOTP_SECRET,
          },
          {
            id: 'supervisor-development',
            email: process.env.SUPERVISOR_EMAIL,
            password: process.env.SUPERVISOR_PASSWORD,
            passwordHash: process.env.SUPERVISOR_PASSWORD_HASH,
            role: 'SUPERVISOR' as const,
            scope: process.env.SUPERVISOR_SCOPE ?? 'GLOBAL',
            permissions: [Permission.AUDIT_OPERATIONAL_READ],
            totpSecret: process.env.SUPERVISOR_TOTP_SECRET,
          },
          {
            id: 'officer-dimas',
            email: process.env.OFFICER_EMAIL,
            password: process.env.OFFICER_PASSWORD,
            passwordHash: process.env.OFFICER_PASSWORD_HASH,
            role: 'OFFICER' as const,
            scope: process.env.OFFICER_SCOPE ?? 'GLOBAL',
            permissions: [],
            totpSecret: process.env.OFFICER_TOTP_SECRET,
          },
        ]);

  let configured = false;
  for (const user of configuredUsers) {
    if (!user.email) continue;
    const passwordHash =
      user.passwordHash ??
      (user.password ? hashPassword(user.password) : undefined);
    if (!passwordHash) continue;
    service.registerDevelopmentAdmin({
      id: user.id,
      email: user.email,
      passwordHash,
      credentialVersionSeed: user.passwordHash
        ? `hash:${user.passwordHash}`
        : `development-password:${user.password}`,
      role: user.role,
      scope: user.scope ?? null,
      ...(user.permissions ? {
        permissions: user.permissions,
      } : {}),
      ...(user.totpSecret ? {
        totpSecret: user.totpSecret,
      } : {}),
    });
    configured = true;
  }

  return { service, configured };
}

export class PostgreSqlAdminSessionPersistence
  implements AdminSessionPersistence
{
  /**
   * Initializes the dependencies and starting state for postgre SQL admin
   * session persistence.
   */
  constructor(private readonly database: IdentitySqlExecutor) {}

  /** Updates the stored activity timestamp for the current session. */
  async touch(
    sessionHash: string,
    lastSeenAt: number,
  ): Promise<void> {
    await this.database.query(
      `
        UPDATE admin_sessions SET actor_json = jsonb_set(actor_json,
          '{lastSeenAt}',
          to_jsonb(?::bigint))
              WHERE session_hash = ? AND
                COALESCE((actor_json->>'lastSeenAt')::bigint, 0) < ?
      `,
      [lastSeenAt, sessionHash, lastSeenAt],
    );
  }

  /** Consumes MFA counter. */
  async consumeMfaCounter(
    userId: string,
    counter: number,
  ): Promise<boolean> {
    const rows = (await this.database.query(
      `INSERT INTO internal_mfa_counters (user_id, last_counter) VALUES (?, ?)
      ON CONFLICT (user_id) DO UPDATE SET last_counter = EXCLUDED.last_counter
      WHERE internal_mfa_counters.last_counter < EXCLUDED.last_counter RETURNING
        user_id`,
      [userId, counter],
    )) as unknown[];
    return rows.length === 1;
  }

  /** Loads active. */
  async loadActive(now: number): Promise<AdminSessionSnapshot[]> {
    const rows = (await this.database.query(
      `
      SELECT session_hash, actor_json, expires_at
      FROM admin_sessions WHERE expires_at > ?
    `,
      [new Date(now).toISOString()],
    )) as Array<Record<string, unknown>>;
    return rows.map((row) => {
      const {
        credentialVersion,
        lastSeenAt,
        ...actor
      } = parseActor(
        row.actor_json,
      );
      return {
        ...(typeof lastSeenAt === 'number' ? {
          lastSeenAt,
        } : {}),
        ...(typeof credentialVersion === 'string' ? {
          credentialVersion,
        } : {}),
        sessionHash: String(row.session_hash),
        actor,
        expiresAt: databaseTimestamp(row.expires_at),
      };
    });
  }

  /** Saves postgre SQL admin session persistence data for the caller. */
  async save(session: AdminSessionSnapshot): Promise<void> {
    await this.database.query(
      `
        INSERT INTO admin_sessions (session_hash, actor_json, expires_at)
        VALUES (?, ?, ?)
        ON CONFLICT (session_hash) DO UPDATE SET actor_json =
          EXCLUDED.actor_json, expires_at
          = EXCLUDED.expires_at
      `,
      [
        session.sessionHash,
        JSON.stringify({
          ...session.actor,
          credentialVersion: session.credentialVersion,
          lastSeenAt: session.lastSeenAt,
        }),
        new Date(session.expiresAt).toISOString(),
      ],
    );
  }

  /** Deletes postgre SQL admin session persistence data for the caller. */
  async delete(sessionHash: string): Promise<void> {
    await this.database.query(
      'DELETE FROM admin_sessions WHERE session_hash = ?',
      [sessionHash],
    );
  }

  /** Deletes expired. */
  async deleteExpired(now: number): Promise<void> {
    await this.database.query(
      'DELETE FROM admin_sessions WHERE expires_at <= ?',
      [new Date(now).toISOString()],
    );
  }
}

/** Parses actor. */
function parseActor(
  value: unknown,
): ActorContext & { credentialVersion?: string; lastSeenAt?: number } {
  const parsed = typeof value === 'string'
    ? (JSON.parse(value) as unknown)
    : value;
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('authenticated' in parsed) ||
    !('role' in parsed)
  ) {
    throw new Error('Admin session actor di database tidak valid.');
  }
  return parsed as ActorContext;
}

/** Converts a database timestamp to the application representation. */
function databaseTimestamp(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  const normalized = String(value).replace(' ', 'T');
  return Date.parse(
    /[zZ]|[+-]\d\d:\d\d$/.test(normalized)
      ? normalized
      : `${normalized}Z`,
  );
}
