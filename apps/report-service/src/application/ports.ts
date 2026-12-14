import type {
  EventEnvelope,
  PublicReportDto,
} from '@sipfas/shared-types';
import type {
  Report,
  ReportSnapshot,
} from '../domain/report.js';
import type {
  PublicReportFollowUp,
  PublicReportFollowUpSnapshot,
} from '../domain/public-report-follow-up.js';
import type {
  TimelineEventSnapshot,
  WorkSubmission,
  WorkSubmissionSnapshot,
} from '../domain/report-workflow.js';
import type {
  PublicReportFeedback,
  PublicReportFeedbackSnapshot,
} from '../domain/public-report-feedback.js';

export interface ReportRepository {
  findById(id: string): Promise<Report | null>;
  findAll(): Promise<Report[]>;
  save(report: Report): Promise<void>;
}

export interface ReporterContactLookupRecord {
  reportId: string;
  emailLookupHash: string;
  phoneLookupHash: string;
}

/**
 * Lookup index menyimpan HMAC kontak saja, tidak pernah menyimpan
 * email/nomor mentah.
 */
export interface ReporterContactLookupRepository {
  save(record: ReporterContactLookupRecord): Promise<void>;
  findReportIds(
    channel: 'EMAIL' | 'PHONE',
    lookupHash: string,
  ): Promise<string[]>;
}

export interface IdempotencyRecord {
  key: string;
  reportId: string;
  fingerprint: string;
  response: PublicReportDto;
}

export interface IdempotencyRepository {
  findByKey(key: string): Promise<IdempotencyRecord | null>;
  save(record: IdempotencyRecord): Promise<void>;
}

export interface OutboxWriter {
  append(event: EventEnvelope<unknown>): Promise<void>;
}

export interface AuditEntry {
  eventId: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId: string;
  createdAt: string;
  previousState?: string | null;
  nextState?: string | null;
  result?: 'BERHASIL' | 'DITOLAK' | 'GAGAL' | null;
  reasonSummary?: string | null;
  safeMetadata?: Record<string, unknown> | null;
}

export interface WorkSubmissionRepository {
  findById(id: string): Promise<WorkSubmission | null>;
  findByReportId(reportId: string): Promise<WorkSubmission[]>;
  save(submission: WorkSubmission): Promise<void>;
}

export interface TimelineRepository {
  findByReportId(reportId: string): Promise<TimelineEventSnapshot[]>;
  nextSequence(reportId: string): Promise<number>;
  append(event: TimelineEventSnapshot): Promise<void>;
}

export interface WorkflowMutationRecord {
  key: string;
  action: string;
  resourceId: string;
  resultId: string;
  fingerprint: string;
}

export interface WorkflowIdempotencyRepository {
  find(key: string): Promise<WorkflowMutationRecord | null>;
  save(record: WorkflowMutationRecord): Promise<void>;
}

export interface AuditWriter {
  append(entry: AuditEntry): Promise<void>;
}

export interface FollowUpSubmissionRecord {
  key: string;
  reportId: string;
  fingerprint: string;
  followUpId: string;
  submittedAt: string;
  nextEligibleAt: string;
}

export interface PublicReportFollowUpRepository {
  findByReportId(reportId: string): Promise<PublicReportFollowUp[]>;
  findLatestByReportId(
    reportId: string,
  ): Promise<PublicReportFollowUp | null>;
  save(followUp: PublicReportFollowUp): Promise<void>;
  findSubmissionByKey(
    key: string,
  ): Promise<FollowUpSubmissionRecord | null>;
  saveSubmission(record: FollowUpSubmissionRecord): Promise<void>;
}

export interface PublicFeedbackSubmissionRecord {
  key: string;
  reportId: string;
  workSubmissionId: string;
  fingerprint: string;
  feedbackId: string;
  response: import('@sipfas/shared-types').PublicReportFeedbackDto;
}

export interface PublicReportFeedbackRepository {
  findById(id: string): Promise<PublicReportFeedback | null>;
  findByWorkSubmissionId(
    workSubmissionId: string,
  ): Promise<PublicReportFeedback | null>;
  findByReportId(reportId: string): Promise<PublicReportFeedback[]>;
  findAll(): Promise<PublicReportFeedback[]>;
  save(feedback: PublicReportFeedback): Promise<void>;
}

export interface ReportTransaction {
  dynamicState?: { load(): Promise<unknown>; save(
    snapshot: unknown,
  ): Promise<void> };
  reports: ReportRepository;
  reporterContacts: ReporterContactLookupRepository;
  idempotency: IdempotencyRepository;
  outbox: OutboxWriter;
  audit: AuditWriter;
  publicFollowUps: PublicReportFollowUpRepository;
  workSubmissions: WorkSubmissionRepository;
  timeline: TimelineRepository;
  workflowIdempotency: WorkflowIdempotencyRepository;
  publicFeedback: PublicReportFeedbackRepository;
  feedbackIdempotency: {
    findByKey(key: string): Promise<PublicFeedbackSubmissionRecord | null>;
    save(record: PublicFeedbackSubmissionRecord): Promise<void>;
  };
}

export interface ReportUnitOfWork {
  execute<T>(
    work: (transaction: ReportTransaction) => Promise<T>,
  ): Promise<T>;
}

export interface Clock {
  now(): string;
}

export interface IdGenerator {
  next(): string;
}

export interface ReportNumberGenerator {
  next(): string | Promise<string>;
}

export interface ReporterContactLookupHasher {
  hashEmail(email: string): string;
  hashPhone(phone: string): string;
}

/** Resolves snapshot report for ports. */
export function snapshotReport(report: Report): ReportSnapshot {
  return report.toSnapshot();
}

/** Resolves snapshot public report follow up for ports. */
export function snapshotPublicReportFollowUp(
  followUp: PublicReportFollowUp,
): PublicReportFollowUpSnapshot {
  return followUp.toSnapshot();
}

/** Resolves snapshot work submission for ports. */
export function snapshotWorkSubmission(
  submission: WorkSubmission,
): WorkSubmissionSnapshot {
  return submission.toSnapshot();
}

/** Resolves snapshot public report feedback for ports. */
export function snapshotPublicReportFeedback(
  feedback: PublicReportFeedback,
): PublicReportFeedbackSnapshot {
  return feedback.toSnapshot();
}
