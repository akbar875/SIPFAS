import type {
  TrackingCredential,
  TrackingCredentialSnapshot,
} from '../domain/tracking-credential.js';
import type {
  PublicReportDto,
  ReportStatus,
} from '@sipfas/shared-types';

export interface TrackingCredentialRepository {
  findByLookupHash(lookupHash: string): Promise<TrackingCredential | null>;
  findByReportId(reportId: string): Promise<TrackingCredential | null>;
  save(credential: TrackingCredential): Promise<void>;
}

export interface TrackingSessionRepository {
  findById(sessionId: string): Promise<TrackingSession | null>;
  save(session: TrackingSession): Promise<void>;
  deleteByReportId(reportId: string): Promise<void>;
}

export interface TrackingSession {
  sessionId: string;
  reportId: string;
  createdAt: string;
  expiresAt: string;
}

export interface TrackingTokenHasher {
  deriveLookupHash(normalizedTicket: string): string;
  deriveVerifierHash(normalizedTicket: string): string;
  deriveSessionHash(sessionId: string): string;
}

export interface RawTrackingTicketGenerator {
  generate(): string;
}

export interface Clock {
  now(): string;
}

export interface IdGenerator {
  next(): string;
}

export interface TrackingRecoveryChallenge {
  challengeId: string;
  channel: 'EMAIL' | 'PHONE';
  candidateReportIds: string[];
  codeHash: string;
  createdAt: string;
  expiresAt: string;
  attemptCount: number;
  verifiedAt: string | null;
  consumedAt: string | null;
}

export interface TrackingRecoveryCandidate {
  reportId: string;
  reportNumber: string;
  categoryId: string;
  createdAt: string;
  status: ReportStatus;
}

export interface TrackingRecoveryGrant {
  grantId: string;
  candidates: Array<TrackingRecoveryCandidate & {
    selectionId: string
  }>;
  createdAt: string;
  expiresAt: string;
  consumedAt: string | null;
}

export interface TrackingRecoveryChallengeRepository {
  findById(challengeId: string): Promise<TrackingRecoveryChallenge | null>;
  save(challenge: TrackingRecoveryChallenge): Promise<void>;
  consume(
    challengeId: string,
    now: string,
    maximumAttempts: number,
  ): Promise<TrackingRecoveryChallenge | null>;
  recordFailedAttempt(
    challengeId: string,
    now: string,
    maximumAttempts: number,
  ): Promise<boolean>;
}

export interface TrackingRecoveryGrantRepository {
  findById(grantId: string): Promise<TrackingRecoveryGrant | null>;
  save(grant: TrackingRecoveryGrant): Promise<void>;
  consume(
    grantId: string,
    selectionId: string,
    now: string,
  ): Promise<TrackingRecoveryCandidate | null>;
}

export interface RecoveryCodeGenerator {
  generate(): string;
}

export interface RecoveryCodeHasher {
  hash(code: string): string;
  verify(code: string, digest: string): boolean;
}

export interface RecoveryCodeDeliveryPort {
  send(input: {
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    code: string;
    expiresInMinutes: number;
  }): Promise<void>;
}

export interface RecoveryLinkDeliveryPort {
  readonly configured: boolean;
  readonly requestMessage?: string;
  send(input: {
    channel: 'EMAIL' | 'PHONE';
    destination: string;
    challengeId: string;
    url: string;
    expiresInMinutes: number;
  }): Promise<void>;
}

export interface RecoveryLinkTokenGenerator {
  generate(): string;
}

export interface RecoveryLinkTokenHasher {
  hash(token: string): string;
  verify(token: string, digest: string): boolean;
}

export interface ReporterContactLookupPort {
  find(
    channel: 'EMAIL' | 'PHONE',
    contact: string,
  ): Promise<TrackingRecoveryCandidate[]>;
}

export interface PublicTrackingReportResolver {
  execute(reportId: string): Promise<PublicReportDto>;
}

export interface TrackingTicketRotationPort {
  rotate(
    reportId: string,
  ): Promise<{ trackingTicket: string; session: TrackingSession }>;
}

export interface TrackingReportSessionIssuer {
  issue(reportId: string): Promise<TrackingSession>;
}

export interface TrackingRuntimeState {
  credentials: readonly TrackingCredentialSnapshot[];
  sessionHashes: readonly string[];
}
