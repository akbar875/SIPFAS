import {
  createHmac,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import { DomainError } from '@sipfas/shared-types';
import type {
  Clock,
  IdGenerator,
  RawTrackingTicketGenerator,
  TrackingCredentialRepository,
  TrackingSession,
  TrackingSessionRepository,
  TrackingReportSessionIssuer,
  TrackingTokenHasher,
} from './ports.js';
import {
  TrackingCredential,
} from '../domain/tracking-credential.js';

const ticketAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TRACKING_SESSION_COOKIE = 'sipfas_tracking_session';

/** Normalizes tracking ticket. */
function normalizeTrackingTicket(ticket: string): string {
  return ticket.trim().toUpperCase().replace(/\s+/g, '');
}

export class SecureTrackingTicketGenerator
  implements RawTrackingTicketGenerator
{
  /** Generates secure tracking ticket generator data for the caller. */
  generate(): string {
    const bytes = randomBytes(25);
    const groups: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += 5) {
      let group = '';
      for (let index = offset; index < offset + 5; index += 1) {
        group += ticketAlphabet[bytes[index]! % ticketAlphabet.length];
      }
      groups.push(group);
    }
    return `SPF-${groups.join('-')}`;
  }
}

export class HmacTrackingTokenHasher implements TrackingTokenHasher {
  /**
   * Initializes the dependencies and starting state for HMAC tracking token
   * hasher.
   */
  constructor(private readonly secret: string) {
    if (!secret) throw new Error(
      'TRACKING_TOKEN_HMAC_SECRET wajib dikonfigurasi.',
    );
  }

  /** Derives lookup hash. */
  deriveLookupHash(normalizedTicket: string): string {
    return createHmac('sha256', this.secret)
      .update(`lookup:${normalizedTicket}`)
      .digest('hex');
  }

  /** Derives verifier hash. */
  deriveVerifierHash(normalizedTicket: string): string {
    return createHmac('sha256', this.secret)
      .update(`verify:${normalizedTicket}`)
      .digest('hex');
  }

  /** Derives session hash. */
  deriveSessionHash(sessionId: string): string {
    return createHmac('sha256', this.secret)
      .update(`session:${sessionId}`)
      .digest('hex');
  }
}

export class IssueTrackingTicketService {
  /**
   * Initializes the dependencies and starting state for issue tracking
   * ticket.
   */
  constructor(
    private readonly credentials: TrackingCredentialRepository,
    private readonly hasher: TrackingTokenHasher,
    private readonly generator: RawTrackingTicketGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Menerbitkan ticket sekali dan hanya mengembalikan nilai mentah kepada
   * pemanggil yang
   * membuat laporan.
   */
  async execute(
    reportId: string,
  ): Promise<{ reportId: string; trackingTicket: string }> {
    const trackingTicket = this.generator.generate();
    const normalizedTicket = normalizeTrackingTicket(trackingTicket);
    const credential = TrackingCredential.issue({
      reportId,
      lookupHash: this.hasher.deriveLookupHash(normalizedTicket),
      verifierHash: this.hasher.deriveVerifierHash(normalizedTicket),
      now: this.clock.now(),
    });
    await this.credentials.save(credential);
    return { reportId, trackingTicket };
  }
}

export class VerifyTrackingTicketService {
  /**
   * Initializes the dependencies and starting state for verify tracking
   * ticket.
   */
  constructor(
    private readonly credentials: TrackingCredentialRepository,
    private readonly sessions: TrackingSessionRepository,
    private readonly hasher: TrackingTokenHasher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Memverifikasi ticket tanpa menyimpan atau mencatat raw token, lalu
   * membatasi session pada
   * satu laporan.
   */
  async execute(rawTicket: string): Promise<TrackingSession> {
    const normalizedTicket = normalizeTrackingTicket(rawTicket);
    if (!/^SPF(?:-[A-Z0-9]{5}){5}$/.test(normalizedTicket)) {
      throw new DomainError(
        'INVALID_TRACKING_TICKET',
        'Tracking Ticket tidak valid.',
      );
    }

    const credential = await this.credentials.findByLookupHash(
      this.hasher.deriveLookupHash(normalizedTicket),
    );
    if (!credential || !credential.isActive()) {
      throw new DomainError(
        'INVALID_TRACKING_TICKET',
        'Tracking Ticket tidak valid.',
      );
    }

    const now = this.clock.now();
    const session: TrackingSession = {
      sessionId: this.ids.next(),
      reportId: credential.reportId,
      createdAt: now,
      expiresAt: new Date(
        Date.parse(now) + 45 * 60 * 1000,
      ).toISOString(),
    };
    credential.markUsed(now);
    await this.credentials.save(credential);
    await this.sessions.save(session);
    return session;
  }

  /**
   * Validates require active session input used by verify tracking ticket.
   */
  async requireActiveSession(
    sessionId: string | undefined,
  ): Promise<TrackingSession> {
    if (!sessionId)
      throw new DomainError(
        'TRACKING_SESSION_REQUIRED',
        'Sesi tracking tidak valid atau sudah berakhir.',
      );
    const session = await this.sessions.findById(sessionId);
    const now = this.clock.now();
    if (!session || Date.parse(
      session.expiresAt,
    ) <= Date.parse(now)) {
      throw new DomainError(
        'TRACKING_SESSION_REQUIRED',
        'Sesi tracking tidak valid atau sudah berakhir.',
      );
    }
    return session;
  }
}

export class OpenTrackingReportSessionService
  implements TrackingReportSessionIssuer
{
  /**
   * Initializes the dependencies and starting state for open tracking
   * report session.
   */
  constructor(
    private readonly sessions: TrackingSessionRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /** Issues open tracking report session data for the caller. */
  async issue(reportId: string): Promise<TrackingSession> {
    const now = this.clock.now();
    const session: TrackingSession = {
      sessionId: this.ids.next(),
      reportId,
      createdAt: now,
      expiresAt: new Date(
        Date.parse(now) + 45 * 60 * 1000,
      ).toISOString(),
    };
    await this.sessions.save(session);
    return session;
  }
}

export class RotateTrackingTicketService {
  /**
   * Initializes the dependencies and starting state for rotate tracking
   * ticket.
   */
  constructor(
    private readonly credentials: TrackingCredentialRepository,
    private readonly sessions: TrackingSessionRepository,
    private readonly hasher: TrackingTokenHasher,
    private readonly generator: RawTrackingTicketGenerator,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Mencabut credential lama segera lalu menerbitkan credential baru tanpa
   * menyimpan raw
   * ticket.
   */
  async execute(
    reportId: string,
  ): Promise<{ trackingTicket: string; session: TrackingSession }> {
    const now = this.clock.now();
    const previous = await this.credentials.findByReportId(reportId);
    if (!previous || !previous.isActive()) {
      throw new DomainError(
        'INVALID_TRACKING_RECOVERY',
        'Akses tracking tidak dapat dipulihkan.',
      );
    }
    previous.revoke(now);
    await this.credentials.save(previous);
    await this.sessions.deleteByReportId(reportId);

    const trackingTicket = this.generator.generate();
    const normalizedTicket = normalizeTrackingTicket(trackingTicket);
    await this.credentials.save(
      TrackingCredential.issue({
        reportId,
        lookupHash: this.hasher.deriveLookupHash(normalizedTicket),
        verifierHash: this.hasher.deriveVerifierHash(
          normalizedTicket,
        ),
        now,
      }),
    );
    const session: TrackingSession = {
      sessionId: this.ids.next(),
      reportId,
      createdAt: now,
      expiresAt: new Date(
        Date.parse(now) + 45 * 60 * 1000,
      ).toISOString(),
    };
    await this.sessions.save(session);
    return { trackingTicket, session };
  }

  /** Rotates rotate tracking ticket data for the caller. */
  async rotate(
    reportId: string,
  ): Promise<{ trackingTicket: string; session: TrackingSession }> {
    return this.execute(reportId);
  }
}

export class InMemoryTrackingRepository
  implements TrackingCredentialRepository, TrackingSessionRepository
{
  private readonly credentials = new Map<string, TrackingCredential>();
  private readonly sessions = new Map<
    string,
    Omit<TrackingSession, 'sessionId'>
  >();

  /**
   * Connects the in memory tracking repository to its storage dependencies.
   */
  constructor(private readonly hasher: TrackingTokenHasher) {}

  /** Looks up in memory tracking records by lookup hash. */
  async findByLookupHash(
    lookupHash: string,
  ): Promise<TrackingCredential | null> {
    return this.credentials.get(lookupHash) ?? null;
  }

  /** Looks up in memory tracking records by report ID. */
  async findByReportId(
    reportId: string,
  ): Promise<TrackingCredential | null> {
    const matches = [...this.credentials.values()].filter(
      (credential) => credential.reportId === reportId,
    );
    return (
      matches.reverse().find(
        (credential) => credential.isActive(),
      ) ??
      matches[0] ??
      null
    );
  }

  /** Looks up in memory tracking records by ID. */
  async findById(sessionId: string): Promise<TrackingSession | null> {
    const session = this.sessions.get(
      this.hasher.deriveSessionHash(sessionId),
    );
    return session ? { sessionId, ...session } : null;
  }

  async save(credential: TrackingCredential): Promise<void>;
  async save(session: TrackingSession): Promise<void>;
  /** Saves in memory tracking data in the repository. */
  async save(session: TrackingSession | TrackingCredential): Promise<void> {
    if (session instanceof TrackingCredential) {
      this.credentials.set(session.lookupHash, session);
      return;
    }
    this.sessions.set(this.hasher.deriveSessionHash(
      session.sessionId,
    ), {
      reportId: session.reportId,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    });
  }

  /** Deletes in memory tracking records matching the report ID. */
  async deleteByReportId(reportId: string): Promise<void> {
    for (const [sessionHash, session] of this.sessions) {
      if (session.reportId === reportId) this.sessions.delete(
        sessionHash,
      );
    }
  }

  /** Resolves state for in memory tracking. */
  state(): {
    credentials: TrackingCredential[];
    sessionHashes: string[]
  } {
    return {
      credentials: [...this.credentials.values()],
      sessionHashes: [...this.sessions.keys()],
    };
  }
}

export interface TrackingSqlExecutor {
  query(
    sql: string,
    parameters?: readonly unknown[],
  ): Promise<unknown>;
}

export class PostgreSqlTrackingRepository
  implements TrackingCredentialRepository, TrackingSessionRepository
{
  /**
   * Connects the postgre SQL tracking repository to its storage
   * dependencies.
   */
  constructor(
    private readonly database: TrackingSqlExecutor,
    private readonly hasher: TrackingTokenHasher,
  ) {}

  /** Looks up postgre SQL tracking records by lookup hash. */
  async findByLookupHash(
    lookupHash: string,
  ): Promise<TrackingCredential | null> {
    const rows = (await this.database.query(
      `
      SELECT report_id, lookup_hash, verifier_hash, created_at, last_used_at,
        revoked_at
      FROM tracking_credentials WHERE lookup_hash = ? LIMIT 1
    `,
      [lookupHash],
    )) as Array<Record<string, unknown>>;
    return rows[0] ? hydrateCredential(rows[0]) : null;
  }

  /** Looks up postgre SQL tracking records by report ID. */
  async findByReportId(
    reportId: string,
  ): Promise<TrackingCredential | null> {
    const rows = (await this.database.query(
      `
      SELECT report_id, lookup_hash, verifier_hash, created_at, last_used_at,
        revoked_at
      FROM tracking_credentials
      WHERE report_id = ?
      ORDER BY (revoked_at IS NULL) DESC, created_at DESC
      LIMIT 1
    `,
      [reportId],
    )) as Array<Record<string, unknown>>;
    return rows[0] ? hydrateCredential(rows[0]) : null;
  }

  /** Looks up postgre SQL tracking records by ID. */
  async findById(sessionId: string): Promise<TrackingSession | null> {
    const rows = (await this.database.query(
      `
      SELECT report_id, created_at, expires_at
      FROM tracking_sessions WHERE session_hash = ? LIMIT 1
    `,
      [this.hasher.deriveSessionHash(sessionId)],
    )) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    return {
      sessionId,
      reportId: String(row.report_id),
      createdAt: databaseDate(row.created_at),
      expiresAt: databaseDate(row.expires_at),
    };
  }

  async save(credential: TrackingCredential): Promise<void>;
  async save(session: TrackingSession): Promise<void>;
  /** Saves postgre SQL tracking data in the repository. */
  async save(value: TrackingSession | TrackingCredential): Promise<void> {
    if (value instanceof TrackingCredential) {
      const snapshot = value.toSnapshot();
      await this.database.query(
        `
        INSERT INTO tracking_credentials (
          report_id, lookup_hash, verifier_hash, created_at, last_used_at,
            revoked_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (lookup_hash) DO UPDATE SET
          verifier_hash = EXCLUDED.verifier_hash,
            last_used_at = EXCLUDED.last_used_at,
          revoked_at = EXCLUDED.revoked_at
      `,
        [
          snapshot.reportId,
          snapshot.lookupHash,
          snapshot.verifierHash,
          snapshot.createdAt,
          snapshot.lastUsedAt,
          snapshot.revokedAt,
        ],
      );
      return;
    }
    await this.database.query(
      'DELETE FROM tracking_sessions WHERE expires_at <= ?',
      [value.createdAt],
    );
    await this.database.query(
      `
        INSERT INTO tracking_sessions (session_hash, report_id, created_at,
          expires_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT (session_hash) DO UPDATE SET report_id = EXCLUDED.report_id,
          expires_at =
          EXCLUDED.expires_at
      `,
      [
        this.hasher.deriveSessionHash(value.sessionId),
        value.reportId,
        value.createdAt,
        value.expiresAt,
      ],
    );
  }

  /** Deletes postgre SQL tracking records matching the report ID. */
  async deleteByReportId(reportId: string): Promise<void> {
    await this.database.query(
      'DELETE FROM tracking_sessions WHERE report_id = ?',
      [reportId],
    );
  }
}

/** Creates in memory tracking runtime. */
export function createInMemoryTrackingRuntime(secret: string) {
  const clock: Clock = {
    /** Resolves now for tracking ticket. */
    now: () => new Date().toISOString(),
  };
  const ids: IdGenerator = {
    /** Resolves next for tracking ticket. */
    next: () => randomUUID(),
  };
  const hasher = new HmacTrackingTokenHasher(secret);
  const repository = new InMemoryTrackingRepository(hasher);
  const issue = new IssueTrackingTicketService(
    repository,
    hasher,
    new SecureTrackingTicketGenerator(),
    clock,
  );
  const verify = new VerifyTrackingTicketService(
    repository,
    repository,
    hasher,
    clock,
    ids,
  );
  const openReportSession = new OpenTrackingReportSessionService(
    repository,
    clock,
    ids,
  );
  const rotate = new RotateTrackingTicketService(
    repository,
    repository,
    hasher,
    new SecureTrackingTicketGenerator(),
    clock,
    ids,
  );
  return {
    issue,
    verify,
    openReportSession,
    rotate,
    repository,
    hasher,
    clock,
    ids,
  };
}

/** Creates postgre SQL tracking runtime. */
export function createPostgreSqlTrackingRuntime(
  secret: string,
  database: TrackingSqlExecutor,
) {
  const clock: Clock = {
    /** Resolves now for tracking ticket. */
    now: () => new Date().toISOString(),
  };
  const ids: IdGenerator = {
    /** Resolves next for tracking ticket. */
    next: () => randomUUID(),
  };
  const hasher = new HmacTrackingTokenHasher(secret);
  const repository = new PostgreSqlTrackingRepository(
    database,
    hasher,
  );
  const issue = new IssueTrackingTicketService(
    repository,
    hasher,
    new SecureTrackingTicketGenerator(),
    clock,
  );
  const verify = new VerifyTrackingTicketService(
    repository,
    repository,
    hasher,
    clock,
    ids,
  );
  const openReportSession = new OpenTrackingReportSessionService(
    repository,
    clock,
    ids,
  );
  const rotate = new RotateTrackingTicketService(
    repository,
    repository,
    hasher,
    new SecureTrackingTicketGenerator(),
    clock,
    ids,
  );
  return {
    issue,
    verify,
    openReportSession,
    rotate,
    repository,
    hasher,
    clock,
    ids,
  };
}

/** Loads credential. */
function hydrateCredential(
  row: Record<string, unknown>,
): TrackingCredential {
  return TrackingCredential.rehydrate({
    reportId: String(row.report_id),
    lookupHash: String(row.lookup_hash),
    verifierHash: String(row.verifier_hash),
    createdAt: databaseDate(row.created_at),
    lastUsedAt: nullableDatabaseDate(row.last_used_at),
    revokedAt: nullableDatabaseDate(row.revoked_at),
  });
}

/** Converts a database date value to the application representation. */
function databaseDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const normalized = String(value).replace(' ', 'T');
  return new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(normalized)
      ? normalized
      : `${normalized}Z`,
  ).toISOString();
}

/** Reads a database date and preserves an absent value as null. */
function nullableDatabaseDate(value: unknown): string | null {
  return value === null || value === undefined
    ? null
    : databaseDate(value);
}
