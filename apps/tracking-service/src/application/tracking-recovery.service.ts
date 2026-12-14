import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import {
  DomainError,
  ValidationError,
  type PublicReportDto,
} from '@sipfas/shared-types';
import type {
  Clock,
  IdGenerator,
  PublicTrackingReportResolver,
  RecoveryCodeDeliveryPort,
  RecoveryCodeGenerator,
  RecoveryCodeHasher,
  RecoveryLinkDeliveryPort,
  RecoveryLinkTokenGenerator,
  RecoveryLinkTokenHasher,
  ReporterContactLookupPort,
  TrackingRecoveryCandidate,
  TrackingRecoveryChallenge,
  TrackingRecoveryChallengeRepository,
  TrackingRecoveryGrant,
  TrackingRecoveryGrantRepository,
  TrackingReportSessionIssuer,
  TrackingSession,
  TrackingTicketRotationPort,
} from './ports.js';

const RECOVERY_TTL_MS = 10 * 60 * 1000;
const GRANT_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export class SecureRecoveryCodeGenerator implements RecoveryCodeGenerator {
  /** Generates secure recovery code generator data for the caller. */
  generate(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }
}

export class SecureRecoveryLinkTokenGenerator
  implements RecoveryLinkTokenGenerator
{
  /** Generates secure recovery link token generator data for the caller. */
  generate(): string {
    return randomBytes(32).toString('base64url');
  }
}

export class HmacRecoveryLinkTokenHasher implements RecoveryLinkTokenHasher {
  /**
   * Initializes the dependencies and starting state for HMAC recovery link
   * token hasher.
   */
  constructor(private readonly secret: string) {
    if (!secret) throw new Error(
      'RECOVERY_LINK_HMAC_SECRET wajib dikonfigurasi.',
    );
  }

  /** Hashes HMAC recovery link token hasher data for the caller. */
  hash(token: string): string {
    return createHmac('sha256', this.secret)
      .update(`recovery-link:${token}`)
      .digest('hex');
  }

  /** Verifies HMAC recovery link token hasher data for the caller. */
  verify(token: string, digest: string): boolean {
    const expected = Buffer.from(this.hash(token), 'hex');
    const actual = Buffer.from(digest, 'hex');
    return expected.length === actual.length && timingSafeEqual(
      expected,
      actual,
    );
  }
}

export class HmacRecoveryCodeHasher implements RecoveryCodeHasher {
  /**
   * Initializes the dependencies and starting state for HMAC recovery code
   * hasher.
   */
  constructor(private readonly secret: string) {
    if (!secret) throw new Error(
      'RECOVERY_CODE_HMAC_SECRET wajib dikonfigurasi.',
    );
  }

  /** Hashes HMAC recovery code hasher data for the caller. */
  hash(code: string): string {
    return createHmac('sha256', this.secret)
      .update(`recovery:${code}`)
      .digest('hex');
  }

  /** Verifies HMAC recovery code hasher data for the caller. */
  verify(code: string, digest: string): boolean {
    const expected = Buffer.from(this.hash(code), 'utf8');
    const actual = Buffer.from(digest, 'utf8');
    return expected.length === actual.length && timingSafeEqual(
      expected,
      actual,
    );
  }
}

export class InMemoryRecoveryChallengeRepository
  implements TrackingRecoveryChallengeRepository
{
  private readonly challenges = new Map<
    string,
    TrackingRecoveryChallenge
  >();

  /** Looks up in memory recovery challenge records by ID. */
  async findById(
    challengeId: string,
  ): Promise<TrackingRecoveryChallenge | null> {
    const item = this.challenges.get(challengeId);
    return item
      ? {
        ...item,
        candidateReportIds: [...item.candidateReportIds],
      }
      : null;
  }

  /** Saves in memory recovery challenge data in the repository. */
  async save(challenge: TrackingRecoveryChallenge): Promise<void> {
    const now = Date.parse(challenge.createdAt);
    for (const [challengeId, existing] of this.challenges) {
      if (Date.parse(existing.expiresAt) <= now)
        this.challenges.delete(challengeId);
    }
    this.challenges.set(challenge.challengeId, {
      ...challenge,
      candidateReportIds: [...challenge.candidateReportIds],
    });
  }

  /** Consumes in memory recovery challenge data in the repository. */
  async consume(
    challengeId: string,
    now: string,
    maximumAttempts: number,
  ): Promise<TrackingRecoveryChallenge | null> {
    const challenge = this.challenges.get(challengeId);
    if (
      !challenge ||
      challenge.consumedAt ||
      Date.parse(challenge.expiresAt) <= Date.parse(now) ||
      challenge.attemptCount >= maximumAttempts
    )
      return null;
    const consumed = {
      ...challenge,
      candidateReportIds: [...challenge.candidateReportIds],
      attemptCount: challenge.attemptCount + 1,
      verifiedAt: now,
      consumedAt: now,
    };
    this.challenges.set(challengeId, consumed);
    return {
      ...consumed,
      candidateReportIds: [...consumed.candidateReportIds],
    };
  }

  /** Records failed attempt. */
  async recordFailedAttempt(
    challengeId: string,
    now: string,
    maximumAttempts: number,
  ): Promise<boolean> {
    const challenge = this.challenges.get(challengeId);
    if (
      !challenge ||
      challenge.consumedAt ||
      Date.parse(challenge.expiresAt) <= Date.parse(now) ||
      challenge.attemptCount >= maximumAttempts
    )
      return false;
    this.challenges.set(challengeId, {
      ...challenge,
      candidateReportIds: [...challenge.candidateReportIds],
      attemptCount: challenge.attemptCount + 1,
    });
    return true;
  }
}

export class InMemoryRecoveryGrantRepository
  implements TrackingRecoveryGrantRepository
{
  private readonly grants = new Map<string, TrackingRecoveryGrant>();

  /** Looks up in memory recovery grant records by ID. */
  async findById(grantId: string): Promise<TrackingRecoveryGrant | null> {
    const item = this.grants.get(grantId);
    return item
      ? {
          ...item,
          candidates: item.candidates.map(
            (candidate) => ({ ...candidate }),
          ),
        }
      : null;
  }

  /** Saves in memory recovery grant data in the repository. */
  async save(grant: TrackingRecoveryGrant): Promise<void> {
    const now = Date.parse(grant.createdAt);
    for (const [grantId, existing] of this.grants) {
      if (
        Date.parse(existing.expiresAt) <= now
      ) this.grants.delete(grantId);
    }
    this.grants.set(grant.grantId, {
      ...grant,
      candidates: grant.candidates.map(
        (candidate) => ({ ...candidate }),
      ),
    });
  }

  /** Consumes in memory recovery grant data in the repository. */
  async consume(
    grantId: string,
    selectionId: string,
    now: string,
  ): Promise<TrackingRecoveryCandidate | null> {
    const grant = this.grants.get(grantId);
    if (
      !grant ||
      grant.consumedAt ||
      Date.parse(grant.expiresAt) <= Date.parse(now)
    )
      return null;
    const candidate = grant.candidates.find(
      (item) => item.selectionId === selectionId,
    );
    if (!candidate) return null;
    this.grants.set(grantId, {
      ...grant,
      candidates: grant.candidates.map((item) => ({
        ...item,
      })),
      consumedAt: now,
    });
    const {
      selectionId: _selectionId,
      ...recoveryCandidate
    } = candidate;
    return recoveryCandidate;
  }
}

export interface RecoverySqlExecutor {
  query(
    sql: string,
    parameters?: readonly unknown[],
  ): Promise<unknown>;
}

export class PostgreSqlRecoveryChallengeRepository
  implements TrackingRecoveryChallengeRepository
{
  /**
   * Connects the postgre SQL recovery challenge repository to its storage
   * dependencies.
   */
  constructor(private readonly database: RecoverySqlExecutor) {}

  /** Looks up postgre SQL recovery challenge records by ID. */
  async findById(
    challengeId: string,
  ): Promise<TrackingRecoveryChallenge | null> {
    const rows = (await this.database.query(
      `
      SELECT challenge_id, channel, candidate_report_ids, code_hash, created_at,
             expires_at, attempt_count, verified_at, consumed_at
      FROM tracking_recovery_challenges WHERE challenge_id = ? LIMIT 1
    `,
      [challengeId],
    )) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    return trackingRecoveryChallengeFromRow(row);
  }

  /** Saves postgre SQL recovery challenge data in the repository. */
  async save(challenge: TrackingRecoveryChallenge): Promise<void> {
    await this.database.query(
      'DELETE FROM tracking_recovery_challenges WHERE expires_at <= ?',
      [challenge.createdAt],
    );
    await this.database.query(
      `
        INSERT INTO tracking_recovery_challenges (
          challenge_id, channel, candidate_report_ids, code_hash, created_at,
          expires_at, attempt_count, verified_at, consumed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (challenge_id) DO UPDATE SET
          candidate_report_ids = EXCLUDED.candidate_report_ids, attempt_count =
            EXCLUDED.attempt_count,
          verified_at = EXCLUDED.verified_at, consumed_at = EXCLUDED.consumed_at
      `,
      [
        challenge.challengeId,
        challenge.channel,
        JSON.stringify(challenge.candidateReportIds),
        challenge.codeHash,
        challenge.createdAt,
        challenge.expiresAt,
        challenge.attemptCount,
        challenge.verifiedAt,
        challenge.consumedAt,
      ],
    );
  }

  /** Consumes postgre SQL recovery challenge data in the repository. */
  async consume(
    challengeId: string,
    now: string,
    maximumAttempts: number,
  ): Promise<TrackingRecoveryChallenge | null> {
    const rows = (await this.database.query(
      `
      UPDATE tracking_recovery_challenges
      SET attempt_count = attempt_count + 1, verified_at = ?, consumed_at = ?
      WHERE challenge_id = ? AND consumed_at IS NULL AND expires_at > ? AND
        attempt_count < ?
      RETURNING challenge_id, channel, candidate_report_ids, code_hash,
        created_at,
                expires_at, attempt_count, verified_at, consumed_at
    `,
      [
        now,
        now,
        challengeId,
        now,
        maximumAttempts,
      ],
    )) as Array<Record<string, unknown>>;
    return rows[0] ? trackingRecoveryChallengeFromRow(rows[0]) : null;
  }

  /** Records failed attempt. */
  async recordFailedAttempt(
    challengeId: string,
    now: string,
    maximumAttempts: number,
  ): Promise<boolean> {
    const rows = (await this.database.query(
      `
      UPDATE tracking_recovery_challenges SET attempt_count = attempt_count + 1
      WHERE challenge_id = ? AND consumed_at IS NULL AND expires_at > ? AND
        attempt_count < ?
      RETURNING challenge_id
    `,
      [challengeId, now, maximumAttempts],
    )) as Array<Record<string, unknown>>;
    return rows.length > 0;
  }
}

export class PostgreSqlRecoveryGrantRepository
  implements TrackingRecoveryGrantRepository
{
  /**
   * Connects the postgre SQL recovery grant repository to its storage
   * dependencies.
   */
  constructor(private readonly database: RecoverySqlExecutor) {}

  /** Looks up postgre SQL recovery grant records by ID. */
  async findById(grantId: string): Promise<TrackingRecoveryGrant | null> {
    const rows = (await this.database.query(
      `
      SELECT grant_id, candidates_json, created_at, expires_at, consumed_at
      FROM tracking_recovery_grants WHERE grant_id = ? LIMIT 1
    `,
      [grantId],
    )) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    return {
      grantId: String(row.grant_id),
      candidates: parseJson<TrackingRecoveryGrant['candidates']>(
        row.candidates_json,
      ),
      createdAt: databaseDate(row.created_at),
      expiresAt: databaseDate(row.expires_at),
      consumedAt: nullableDatabaseDate(row.consumed_at),
    };
  }

  /** Saves postgre SQL recovery grant data in the repository. */
  async save(grant: TrackingRecoveryGrant): Promise<void> {
    await this.database.query(
      'DELETE FROM tracking_recovery_grants WHERE expires_at <= ?',
      [grant.createdAt],
    );
    await this.database.query(
      `
        INSERT INTO tracking_recovery_grants (grant_id, candidates_json,
          created_at,
          expires_at, consumed_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (grant_id) DO UPDATE SET candidates_json =
          EXCLUDED.candidates_json,
          consumed_at = EXCLUDED.consumed_at
      `,
      [
        grant.grantId,
        JSON.stringify(grant.candidates),
        grant.createdAt,
        grant.expiresAt,
        grant.consumedAt,
      ],
    );
  }

  /** Consumes postgre SQL recovery grant data in the repository. */
  async consume(
    grantId: string,
    selectionId: string,
    now: string,
  ): Promise<TrackingRecoveryCandidate | null> {
    const rows = (await this.database.query(
      `
      UPDATE tracking_recovery_grants SET consumed_at = ?
      WHERE grant_id = ? AND consumed_at IS NULL AND expires_at > ?
        AND EXISTS (
          SELECT 1 FROM jsonb_array_elements(candidates_json) AS
            candidates(candidate)
          WHERE candidate->>'selectionId' = ?
        )
      RETURNING candidates_json
    `,
      [
        now,
        grantId,
        now,
        selectionId,
      ],
    )) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    const candidates = parseJson<
      Array<TrackingRecoveryCandidate & { selectionId: string }>
    >(row.candidates_json);
    const candidate = candidates.find(
      (item) => item.selectionId === selectionId,
    );
    if (!candidate) return null;
    const {
      selectionId: _selectionId,
      ...recoveryCandidate
    } = candidate;
    return recoveryCandidate;
  }
}

export class InMemoryRecoveryCodeDelivery implements RecoveryCodeDeliveryPort {
  readonly deliveries: Array<{
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    code: string;
  }> = [];

  /** Sends in memory recovery code delivery data for the caller. */
  async send(input: {
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    code: string;
    expiresInMinutes: number;
  }): Promise<void> {
    // Adapter dev-only. Production harus mengganti adapter ini dengan
    // provider email/SMS.
    this.deliveries.push({
      channel: input.channel,
      destination: input.destination,
      code: input.code,
    });
  }
}

/** Parses JSON. */
function parseJson<T>(value: unknown): T {
  return (typeof value === 'string' ? JSON.parse(value) : value) as T;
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

/** Maps the database row to a tracking recovery challenge. */
function trackingRecoveryChallengeFromRow(
  row: Record<string, unknown>,
): TrackingRecoveryChallenge {
  return {
    challengeId: String(row.challenge_id),
    channel: String(row.channel) as 'EMAIL' | 'PHONE',
    candidateReportIds: parseJson<string[]>(
      row.candidate_report_ids,
    ),
    codeHash: String(row.code_hash),
    createdAt: databaseDate(row.created_at),
    expiresAt: databaseDate(row.expires_at),
    attemptCount: Number(row.attempt_count),
    verifiedAt: nullableDatabaseDate(row.verified_at),
    consumedAt: nullableDatabaseDate(row.consumed_at),
  };
}

export class UnavailableRecoveryCodeDelivery
  implements RecoveryCodeDeliveryPort
{
  /** Sends unavailable recovery code delivery data for the caller. */
  async send(_input: {
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    code: string;
    expiresInMinutes: number;
  }): Promise<void> {
    throw new Error(
      'Recovery delivery provider belum dikonfigurasi.',
    );
  }
}

export class UnavailableRecoveryLinkDelivery
  implements RecoveryLinkDeliveryPort
{
  readonly configured = false;

  /** Sends unavailable recovery link delivery data for the caller. */
  async send(_input: {
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    challengeId: string;
    url: string;
    expiresInMinutes: number;
  }): Promise<void> {
    throw new Error(
      'Recovery link delivery provider belum dikonfigurasi.',
    );
  }
}

export class WebhookRecoveryLinkDelivery implements RecoveryLinkDeliveryPort {
  readonly configured = true;
  private readonly endpoint: URL;

  /**
   * Initializes the dependencies and starting state for webhook recovery
   * link delivery.
   */
  constructor(
    endpoint: string,
    private readonly secret: string,
  ) {
    this.endpoint = new URL(endpoint);
    const isLocalDevelopment =
      this.endpoint.protocol === 'http:' &&
      [
        'localhost',
        '127.0.0.1',
        '::1',
      ].includes(this.endpoint.hostname);
    if (this.endpoint.protocol !== 'https:' && !isLocalDevelopment) {
      throw new Error(
        'RECOVERY_LINK_DELIVERY_WEBHOOK_URL harus menggunakan HTTPS.',
      );
    }
    if (
      this.endpoint.username ||
      this.endpoint.password ||
      !this.secret ||
      Buffer.byteLength(this.secret, 'utf8') < 32
    ) {
      throw new Error(
        'Webhook recovery membutuhkan URL aman dan secret minimal 32 byte.',
      );
    }
  }

  /** Sends webhook recovery link delivery data for the caller. */
  async send(input: {
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    challengeId: string;
    url: string;
    expiresInMinutes: number;
  }): Promise<void> {
    const payload = JSON.stringify({
      type: 'sipfas.tracking_recovery_link.v1',
      eventId: input.challengeId,
      channel: input.channel,
      destination: input.destination,
      recoveryUrl: input.url,
      expiresInMinutes: input.expiresInMinutes,
    });
    const timestamp = String(Date.now());
    const signature = createHmac('sha256', this.secret)
      .update(`${timestamp}.${payload}`)
      .digest('hex');
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SIPFAS-Timestamp': timestamp,
        'X-SIPFAS-Signature': `sha256=${signature}`,
      },
      body: payload,
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok)
      throw new Error(
        `Recovery link delivery webhook returned HTTP ${response.status}.`,
      );
  }
}

export class RecoveryAttemptLimiter {
  private readonly attempts = new Map<string, number[]>();

  /** Consumes recovery attempt limiter data for the caller. */
  consume(
    bucket: string,
    now: number,
    maximum: number,
    windowMs: number,
  ): boolean {
    const active = (this.attempts.get(bucket) ?? []).filter(
      (timestamp) => timestamp > now - windowMs,
    );
    if (active.length >= maximum) {
      this.attempts.set(bucket, active);
      return false;
    }
    active.push(now);
    this.attempts.set(bucket, active);
    if (this.attempts.size > 10_000) {
      let oldestKey: string | undefined;
      let oldestAttempt = Number.POSITIVE_INFINITY;
      for (const [key, timestamps] of this.attempts) {
        const lastAttempt = timestamps.at(-1) ?? 0;
        if (lastAttempt < oldestAttempt) {
          oldestAttempt = lastAttempt;
          oldestKey = key;
        }
      }
      if (oldestKey) this.attempts.delete(oldestKey);
    }
    return true;
  }
}

export interface StartRecoveryResult {
  challengeId: string;
  message: string;
}

export interface RecoveryResult {
  trackingTicket?: string;
  session?: TrackingSession;
  report?: PublicReportDto;
  recoveryGrantId?: string;
  candidates?: Array<TrackingRecoveryCandidate & {
    selectionId: string
  }>;
}

export class StartTrackingRecoveryService {
  /**
   * Initializes the dependencies and starting state for start tracking
   * recovery.
   */
  constructor(
    private readonly challenges: TrackingRecoveryChallengeRepository,
    private readonly contacts: ReporterContactLookupPort,
    private readonly codeGenerator: RecoveryCodeGenerator,
    private readonly codeHasher: RecoveryCodeHasher,
    private readonly delivery: RecoveryCodeDeliveryPort,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly limiter = new RecoveryAttemptLimiter(),
  ) {}

  /** Executes start tracking recovery data for the caller. */
  async execute(
    channel: 'EMAIL' | 'PHONE',
    contact: string,
  ): Promise<StartRecoveryResult> {
    if (!['EMAIL', 'PHONE'].includes(channel) || !contact.trim())
      throw new ValidationError('Kontak pemulihan wajib diisi.');
    const contactKey = createHash('sha256')
      .update(contact.trim().toLowerCase())
      .digest('hex');
    if (
      !this.limiter.consume(
        `recovery-start:${channel}:${contactKey}`,
        Date.now(),
        5,
        10 * 60 * 1000,
      )
    ) {
      throw new DomainError(
        'RECOVERY_RATE_LIMITED',
        'Terlalu banyak permintaan pemulihan. Coba lagi nanti.',
      );
    }
    const candidates = await this.contacts.find(channel, contact);
    const code = this.codeGenerator.generate();
    const now = this.clock.now();
    const challenge: TrackingRecoveryChallenge = {
      challengeId: this.ids.next(),
      channel,
      candidateReportIds: candidates.map(
        (candidate) => candidate.reportId,
      ),
      codeHash: this.codeHasher.hash(code),
      createdAt: now,
      expiresAt: new Date(
        Date.parse(now) + RECOVERY_TTL_MS,
      ).toISOString(),
      attemptCount: 0,
      verifiedAt: null,
      consumedAt: null,
    };
    try {
      if (candidates.length > 0)
        await this.delivery.send({
          channel,
          destination: contact,
          code,
          expiresInMinutes: 10,
        });
    } catch {
      // Response tetap generik agar kegagalan provider tidak menjadi oracle
      // keberadaan kontak.
    }
    await this.challenges.save(challenge);
    return {
      challengeId: challenge.challengeId,
      message:
        'Jika kontak cocok dengan laporan, kode verifikasi akan dikirim. ' +
        'Periksa email atau pesan Anda.',
    };
  }
}

export interface StartRecoveryLinkResult {
  challengeId: string;
  message: string;
  deliveryResult: 'sent' | 'not_sent' | 'failed';
}

export class StartTrackingRecoveryLinkService {
  /**
   * Initializes the dependencies and starting state for start tracking
   * recovery link.
   */
  constructor(
    private readonly challenges: TrackingRecoveryChallengeRepository,
    private readonly contacts: ReporterContactLookupPort,
    private readonly tokenGenerator: RecoveryLinkTokenGenerator,
    private readonly tokenHasher: RecoveryLinkTokenHasher,
    private readonly delivery: RecoveryLinkDeliveryPort,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly limiter = new RecoveryAttemptLimiter(),
  ) {}

  /** Executes start tracking recovery link data for the caller. */
  async execute(
    channel: 'EMAIL' | 'PHONE',
    contact: string,
    publicWebOrigin: string,
  ): Promise<StartRecoveryLinkResult> {
    const destination = contact.trim();
    if (!this.delivery.configured) {
      throw new DomainError(
        'RECOVERY_DELIVERY_UNAVAILABLE',
        'Pemulihan tiket belum dapat digunakan. Coba lagi nanti.',
      );
    }
    if (
      !isRecoveryChannel(channel) ||
      !isRecoveryContactValid(channel, destination)
    ) {
      throw new ValidationError(
        'Email atau nomor telepon pemulihan tidak valid.',
      );
    }
    const webOrigin = new URL(publicWebOrigin);
    const isLocalDevelopment =
      webOrigin.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '::1'].includes(webOrigin.hostname);
    if (
      (webOrigin.protocol !== 'https:' && !isLocalDevelopment) ||
      webOrigin.origin !== publicWebOrigin.replace(/\/$/, '')
    ) {
      throw new Error(
        (
          "WEB_ORIGIN harus berupa HTTPS origin yang valid untuk tautan " +
          "pemulihan."
        ),
      );
    }

    const contactKey = createHash('sha256')
      .update(
        `${channel}:${normalizeRecoveryContact(
          channel,
          destination,
        )}`,
      )
      .digest('hex');
    if (
      !this.limiter.consume(
        `recovery-link:${contactKey}`,
        Date.now(),
        5,
        10 * 60 * 1000,
      )
    ) {
      throw new DomainError(
        'RECOVERY_RATE_LIMITED',
        'Terlalu banyak permintaan pemulihan. Coba lagi nanti.',
      );
    }

    const candidates = await this.contacts.find(
      channel,
      destination,
    );
    const token = this.tokenGenerator.generate();
    const createdAt = this.clock.now();
    const challenge: TrackingRecoveryChallenge = {
      challengeId: this.ids.next(),
      channel,
      candidateReportIds: candidates.map(
        (candidate) => candidate.reportId,
      ),
      codeHash: this.tokenHasher.hash(token),
      createdAt,
      expiresAt: new Date(
        Date.parse(createdAt) + RECOVERY_TTL_MS,
      ).toISOString(),
      attemptCount: 0,
      verifiedAt: null,
      consumedAt: null,
    };
    await this.challenges.save(challenge);

    let deliveryResult: StartRecoveryLinkResult['deliveryResult'] =
      'not_sent';
    if (candidates.length > 0) {
      const recoveryUrl = new URL('/', webOrigin.origin);
      recoveryUrl.hash = new URLSearchParams({
        recoveryChallenge: challenge.challengeId,
        recoveryToken: token,
      }).toString();
      try {
        await this.delivery.send({
          channel,
          destination,
          challengeId: challenge.challengeId,
          url: recoveryUrl.toString(),
          expiresInMinutes: Math.ceil(RECOVERY_TTL_MS / 60_000),
        });
        deliveryResult = 'sent';
      } catch {
        deliveryResult = 'failed';
      }
    }

    return {
      challengeId: challenge.challengeId,
      message: this.delivery.requestMessage
        ? `${
          this.delivery.requestMessage
        } ID permintaan: ${
          challenge.challengeId
        }`
        : 'Jika kontak cocok dengan laporan, tautan pemulihan akan ' +
          'dikirim. Tautan berlaku selama 10 menit.',
      deliveryResult,
    };
  }
}

export class OpenTrackingReportByContactService {
  /**
   * Initializes the dependencies and starting state for open tracking
   * report by contact.
   */
  constructor(
    private readonly contacts: ReporterContactLookupPort,
    private readonly sessionIssuer: TrackingReportSessionIssuer,
    private readonly reports: PublicTrackingReportResolver,
    private readonly limiter = new RecoveryAttemptLimiter(),
  ) {}

  /** Executes open tracking report by contact data for the caller. */
  async execute(
    channel: 'EMAIL' | 'PHONE',
    contact: string,
    reportNumber?: string,
  ): Promise<RecoveryResult> {
    const destination = contact.trim();
    if (
      !isRecoveryChannel(channel) ||
      !isRecoveryContactValid(channel, destination)
    ) {
      throw new ValidationError(
        'Email atau nomor telepon tidak valid.',
      );
    }

    const contactKey = createHash('sha256')
      .update(
        `${channel}:${normalizeRecoveryContact(
          channel,
          destination,
        )}`,
      )
      .digest('hex');
    if (
      !this.limiter.consume(
        `contact-access:${contactKey}`,
        Date.now(),
        5,
        10 * 60 * 1000,
      )
    ) {
      throw new DomainError(
        'RECOVERY_RATE_LIMITED',
        'Terlalu banyak percobaan. Coba lagi beberapa menit.',
      );
    }

    const candidates = await this.contacts.find(
      channel,
      destination,
    );
    if (candidates.length === 0) {
      throw new DomainError(
        'TRACKING_CONTACT_NOT_FOUND',
        'Laporan tidak ditemukan atau kontak tidak cocok.',
      );
    }

    if (reportNumber) {
      const selected = candidates.find(
        (candidate) => candidate.reportNumber === reportNumber,
      );
      if (!selected)
        throw new DomainError(
          'TRACKING_CONTACT_NOT_FOUND',
          'Laporan tidak ditemukan atau kontak tidak cocok.',
        );
      return this.openReport(selected.reportId);
    }

    if (candidates.length === 1) return this.openReport(
      candidates[0]!.reportId,
    );
    return {
      candidates: candidates.map((candidate) => ({
        ...candidate,
        selectionId: candidate.reportNumber,
      })),
    };
  }

  /** Opens report. */
  private async openReport(reportId: string): Promise<RecoveryResult> {
    return {
      session: await this.sessionIssuer.issue(reportId),
      report: await this.reports.execute(reportId),
    };
  }
}

/** Checks whether the input qualifies as recovery channel. */
function isRecoveryChannel(channel: string): channel is 'EMAIL' | 'PHONE' {
  return channel === 'EMAIL' || channel === 'PHONE';
}

/** Checks whether the input qualifies as recovery contact valid. */
function isRecoveryContactValid(
  channel: 'EMAIL' | 'PHONE',
  contact: string,
): boolean {
  if (!contact || contact.length > 254) return false;
  if (channel === 'EMAIL') return /^\S+@\S+\.\S+$/.test(contact);
  return (
    contact.replace(/\D/g, '').length >= 8 &&
    contact.replace(/\D/g, '').length <= 15
  );
}

/** Normalizes recovery contact. */
function normalizeRecoveryContact(
  channel: 'EMAIL' | 'PHONE',
  contact: string,
): string {
  if (channel === 'EMAIL') return contact.trim().toLowerCase();
  const digits = contact.replace(/[^0-9+]/g, '');
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  if (digits.startsWith('0')) return `+62${digits.slice(1)}`;
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export class VerifyTrackingRecoveryService {
  /**
   * Initializes the dependencies and starting state for verify tracking
   * recovery.
   */
  constructor(
    private readonly challenges: TrackingRecoveryChallengeRepository,
    private readonly grants: TrackingRecoveryGrantRepository,
    private readonly rotate: TrackingTicketRotationPort,
    private readonly reports: PublicTrackingReportResolver,
    private readonly codeHasher: RecoveryCodeHasher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /** Executes verify tracking recovery data for the caller. */
  async execute(
    challengeId: string,
    code: string,
  ): Promise<RecoveryResult> {
    if (!/^\d{6}$/.test(code))
      throw new ValidationError(
        'Kode verifikasi harus terdiri dari 6 digit.',
      );
    const challenge = await this.challenges.findById(challengeId);
    const now = this.clock.now();
    if (
      !challenge ||
      challenge.consumedAt ||
      Date.parse(challenge.expiresAt) <= Date.parse(now)
    ) {
      throw new DomainError(
        'RECOVERY_CHALLENGE_INVALID',
        'Kode verifikasi tidak valid atau sudah kedaluwarsa.',
      );
    }
    if (challenge.attemptCount >= MAX_ATTEMPTS)
      throw new DomainError(
        'RECOVERY_ATTEMPTS_EXCEEDED',
        'Batas percobaan kode verifikasi tercapai.',
      );
    if (!this.codeHasher.verify(code, challenge.codeHash)) {
      if (
        !(await this.challenges.recordFailedAttempt(
          challengeId,
          now,
          MAX_ATTEMPTS,
        ))
      ) {
        throw new DomainError(
          'RECOVERY_CHALLENGE_INVALID',
          'Kode verifikasi tidak valid atau sudah kedaluwarsa.',
        );
      }
      throw new DomainError(
        'RECOVERY_CODE_INVALID',
        'Kode verifikasi tidak valid.',
      );
    }
    const consumed = await this.challenges.consume(
      challengeId,
      now,
      MAX_ATTEMPTS,
    );
    if (!consumed)
      throw new DomainError(
        'RECOVERY_CHALLENGE_INVALID',
        'Kode verifikasi tidak valid atau sudah kedaluwarsa.',
      );
    return resolveVerifiedRecovery(
      consumed,
      this.grants,
      this.rotate,
      this.reports,
      this.ids,
      now,
    );
  }

  /** Selects verify tracking recovery data for the caller. */
  async select(
    grantId: string,
    selectionId: string,
  ): Promise<RecoveryResult> {
    const now = this.clock.now();
    const candidate = await this.grants.consume(
      grantId,
      selectionId,
      now,
    );
    if (!candidate)
      throw new DomainError(
        'RECOVERY_GRANT_INVALID',
        'Pilihan laporan tidak valid atau sudah kedaluwarsa.',
      );
    return this.rotateAndResolve(candidate.reportId);
  }

  /** Rotates and resolve. */
  private async rotateAndResolve(
    reportId: string,
  ): Promise<RecoveryResult> {
    const rotated = await this.rotate.rotate(reportId);
    return {
      trackingTicket: rotated.trackingTicket,
      session: rotated.session,
      report: await this.reports.execute(reportId),
    };
  }
}

export class VerifyTrackingRecoveryLinkService {
  /**
   * Initializes the dependencies and starting state for verify tracking
   * recovery link.
   */
  constructor(
    private readonly challenges: TrackingRecoveryChallengeRepository,
    private readonly grants: TrackingRecoveryGrantRepository,
    private readonly rotate: TrackingTicketRotationPort,
    private readonly reports: PublicTrackingReportResolver,
    private readonly tokenHasher: RecoveryLinkTokenHasher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /** Executes verify tracking recovery link data for the caller. */
  async execute(
    challengeId: string,
    token: string,
  ): Promise<RecoveryResult> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new DomainError(
        'RECOVERY_LINK_INVALID',
        'Tautan pemulihan tidak valid atau sudah kedaluwarsa.',
      );
    }
    const challenge = await this.challenges.findById(challengeId);
    const now = this.clock.now();
    if (
      !challenge ||
      challenge.consumedAt ||
      Date.parse(challenge.expiresAt) <= Date.parse(now)
    ) {
      throw new DomainError(
        'RECOVERY_LINK_INVALID',
        'Tautan pemulihan tidak valid atau sudah kedaluwarsa.',
      );
    }
    if (challenge.attemptCount >= MAX_ATTEMPTS) {
      throw new DomainError(
        'RECOVERY_ATTEMPTS_EXCEEDED',
        'Batas percobaan pemulihan tercapai.',
      );
    }
    if (!this.tokenHasher.verify(token, challenge.codeHash)) {
      await this.challenges.recordFailedAttempt(
        challengeId,
        now,
        MAX_ATTEMPTS,
      );
      throw new DomainError(
        'RECOVERY_LINK_INVALID',
        'Tautan pemulihan tidak valid atau sudah kedaluwarsa.',
      );
    }

    const consumed = await this.challenges.consume(
      challengeId,
      now,
      MAX_ATTEMPTS,
    );
    if (!consumed)
      throw new DomainError(
        'RECOVERY_LINK_INVALID',
        'Tautan pemulihan tidak valid atau sudah kedaluwarsa.',
      );
    return resolveVerifiedRecovery(
      consumed,
      this.grants,
      this.rotate,
      this.reports,
      this.ids,
      now,
    );
  }
}

/** Resolves verified recovery. */
async function resolveVerifiedRecovery(
  challenge: TrackingRecoveryChallenge,
  grants: TrackingRecoveryGrantRepository,
  rotate: TrackingTicketRotationPort,
  reports: PublicTrackingReportResolver,
  ids: IdGenerator,
  now: string,
): Promise<RecoveryResult> {
  if (challenge.candidateReportIds.length === 0) {
    throw new DomainError(
      'INVALID_TRACKING_RECOVERY',
      'Akses tracking tidak dapat dipulihkan.',
    );
  }
  /** Rotates and resolve. */
  const rotateAndResolve = async (
    reportId: string,
  ): Promise<RecoveryResult> => {
    const rotated = await rotate.rotate(reportId);
    return {
      trackingTicket: rotated.trackingTicket,
      session: rotated.session,
      report: await reports.execute(reportId),
    };
  };
  if (challenge.candidateReportIds.length === 1)
    return rotateAndResolve(challenge.candidateReportIds[0]!);

  const candidateRecords = await Promise.all(
    challenge.candidateReportIds.map(
      (reportId) => reports.execute(reportId),
    ),
  );
  const candidates = candidateRecords.map((report) => ({
    selectionId: ids.next(),
    reportId: report.reportId,
    reportNumber: report.reportNumber,
    categoryId: report.categoryId,
    createdAt: report.createdAt,
    status: report.status,
  }));
  const grant: TrackingRecoveryGrant = {
    grantId: ids.next(),
    candidates,
    createdAt: now,
    expiresAt: new Date(
      Date.parse(now) + GRANT_TTL_MS,
    ).toISOString(),
    consumedAt: null,
  };
  await grants.save(grant);
  return {
    recoveryGrantId: grant.grantId,
    candidates: grant.candidates,
  };
}
