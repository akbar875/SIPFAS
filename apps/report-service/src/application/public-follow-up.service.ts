import { createHash } from 'node:crypto';
import {
  DomainError,
  NotFoundError,
  PublicFollowUpReasonCode,
  type EventEnvelope,
  type PublicFollowUpReasonCode as PublicFollowUpReasonCodeValue,
  type PublicReportDto,
} from '@sipfas/shared-types';
import {
  EventType,
  type PublicReportFollowUpSubmittedData,
} from '@sipfas/event-contracts';
import {
  PublicReportFollowUp,
} from '../domain/public-report-follow-up.js';
import { ReportPolicy } from '../domain/report-policy.js';
import {
  GetPublicTrackingReportDetailService,
} from './public-tracking.service.js';
import type {
  Clock,
  IdGenerator,
  ReportUnitOfWork,
} from './ports.js';

const cooldownMs = 24 * 60 * 60 * 1000;
const allowedReasons = Object.values(PublicFollowUpReasonCode);

export interface PublicFollowUpEligibility {
  allowed: boolean;
  cooldownHours: 24;
  lastSubmittedAt: string | null;
  nextEligibleAt: string | null;
  serverNow: string;
  reason: 'COOLDOWN' | 'REPORT_TERMINAL' | null;
}

export interface SubmitPublicFollowUpInput {
  reason: PublicFollowUpReasonCodeValue;
  note: string;
  idempotencyKey: string;
  correlationId: string;
}

export interface SubmitPublicFollowUpResult {
  followUpId: string;
  submittedAt: string;
  nextEligibleAt: string;
  event: EventEnvelope<PublicReportFollowUpSubmittedData> | null;
}

/** Validates input. */
function validateInput(input: SubmitPublicFollowUpInput): {
  reason: PublicFollowUpReasonCodeValue;
  note: string;
  fingerprint: string;
} {
  if (!allowedReasons.includes(input.reason)) {
    throw new DomainError(
      'FOLLOW_UP_REASON_INVALID',
      'Pilih alasan tindak lanjut yang tersedia.',
    );
  }

  const note = input.note.trim();
  if (!note) throw new DomainError(
    'FOLLOW_UP_NOTE_REQUIRED',
    'Keterangan wajib diisi.',
  );
  if (note.length < 10)
    throw new DomainError(
      'FOLLOW_UP_NOTE_TOO_SHORT',
      'Keterangan minimal 10 karakter.',
    );
  if (note.length > 500)
    throw new DomainError(
      'FOLLOW_UP_NOTE_TOO_LONG',
      'Keterangan maksimal 500 karakter.',
    );
  if (/\p{Cc}/u.test(note)) {
    throw new DomainError(
      'FOLLOW_UP_NOTE_INVALID_CHARACTERS',
      'Keterangan berisi karakter yang tidak didukung.',
    );
  }
  if (
    typeof input.idempotencyKey !== 'string' ||
    !input.idempotencyKey.trim() ||
    input.idempotencyKey.length > 100
  ) {
    throw new DomainError(
      'FOLLOW_UP_IDEMPOTENCY_KEY_REQUIRED',
      'Kunci pengiriman tindak lanjut tidak valid.',
    );
  }

  const fingerprint = createHash('sha256').update(
    `${input.reason}\u0000${note}`,
  ).digest('hex');
  return {
    reason: input.reason,
    note,
    fingerprint,
  };
}

/** Returns the earliest time at which another follow-up is allowed. */
function nextEligibleAt(submittedAt: string): string {
  return new Date(
    Date.parse(submittedAt) + cooldownMs,
  ).toISOString();
}

export class PublicFollowUpService {
  /**
   * Initializes the dependencies and starting state for public follow up.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly reportPolicy = new ReportPolicy(),
  ) {}

  /** Returns eligibility. */
  async getEligibility(
    reportId: string,
  ): Promise<PublicFollowUpEligibility> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      const now = this.clock.now();
      const lastSubmittedAt = report.toSnapshot().lastPublicFollowUpAt;
      const eligibleAt = lastSubmittedAt ? nextEligibleAt(
        lastSubmittedAt,
      ) : null;
      const terminal = this.reportPolicy.isTerminal(report.status);
      const activeCooldown = Boolean(
        eligibleAt && Date.parse(eligibleAt) > Date.parse(now),
      );
      return {
        allowed: !terminal && !activeCooldown,
        cooldownHours: 24,
        lastSubmittedAt,
        nextEligibleAt: eligibleAt,
        serverNow: now,
        reason: terminal
          ? 'REPORT_TERMINAL'
          : activeCooldown ? 'COOLDOWN' : null,
      };
    });
  }

  /** Submits public follow up data for the caller. */
  async submit(
    reportId: string,
    input: SubmitPublicFollowUpInput,
  ): Promise<SubmitPublicFollowUpResult> {
    const normalized = validateInput(input);

    return this.unitOfWork.execute(async (transaction) => {
      const previous = await transaction.publicFollowUps.findSubmissionByKey(
        input.idempotencyKey,
      );
      if (previous) {
        if (
          previous.reportId !== reportId ||
            previous.fingerprint !== normalized.fingerprint
        ) {
          throw new DomainError(
            'FOLLOW_UP_IDEMPOTENCY_CONFLICT',
            'Kunci pengiriman sudah digunakan untuk tindak lanjut lain.',
          );
        }
        return {
          followUpId: previous.followUpId,
          submittedAt: previous.submittedAt,
          nextEligibleAt: previous.nextEligibleAt,
          event: null,
        };
      }

      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      if (this.reportPolicy.isTerminal(report.status)) {
        throw new DomainError(
          'FOLLOW_UP_NOT_ALLOWED_FOR_STATUS',
          'Laporan ini tidak menerima tindak lanjut baru.',
        );
      }

      const now = this.clock.now();
      const lastSubmittedAt = report.toSnapshot().lastPublicFollowUpAt;
      const eligibleAt = lastSubmittedAt ? nextEligibleAt(
        lastSubmittedAt,
      ) : null;
      if (eligibleAt && Date.parse(eligibleAt) > Date.parse(now)) {
        throw new DomainError(
          'FOLLOW_UP_COOLDOWN_ACTIVE',
          'Tindak lanjut berikutnya belum dapat dikirim.',
          { nextEligibleAt: eligibleAt, serverNow: now },
        );
      }

      const followUp = PublicReportFollowUp.create({
        id: this.ids.next(),
        reportId,
        reasonCode: normalized.reason,
        note: normalized.note,
        submittedAt: now,
        createdAt: now,
      });
      report.recordPublicFollowUp(now);

      const event: EventEnvelope<PublicReportFollowUpSubmittedData> = {
        eventId: this.ids.next(),
        eventType: EventType.PUBLIC_REPORT_FOLLOW_UP_SUBMITTED,
        occurredAt: now,
        source: 'report-service',
        correlationId: input.correlationId,
        data: {
          reportId: report.id,
          reportNumber: report.reportNumber,
          followUpId: followUp.id,
          departmentId: report.departmentId,
          reasonCode: followUp.reasonCode,
          submittedAt: now,
        },
      };
      const nextAt = nextEligibleAt(now);

      await transaction.reports.save(report);
      await transaction.publicFollowUps.save(followUp);
      await transaction.timeline.append({
        eventId: this.ids.next(),
        reportId,
        sequenceNo: await transaction.timeline.nextSequence(reportId),
        type: 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
        label: 'Tindak lanjut diajukan',
        note: normalized.note,
        occurredAt: now,
      });
      await transaction.publicFollowUps.saveSubmission({
        key: input.idempotencyKey,
        reportId,
        fingerprint: normalized.fingerprint,
        followUpId: followUp.id,
        submittedAt: now,
        nextEligibleAt: nextAt,
      });
      await transaction.outbox.append(event);
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: null,
        actorRole: 'PUBLIC_TRACKING',
        action: 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
        resourceType: 'REPORT',
        resourceId: report.id,
        requestId: input.correlationId,
        createdAt: now,
        previousState: null,
        nextState: null,
        result: 'BERHASIL',
      });

      return {
        followUpId: followUp.id,
        submittedAt: now,
        nextEligibleAt: nextAt,
        event,
      };
    });
  }

  /** Returns public report. */
  async getPublicReport(reportId: string): Promise<PublicReportDto> {
    return new GetPublicTrackingReportDetailService(
      this.unitOfWork,
    ).execute(reportId);
  }

  /** Returns notification department. */
  async getNotificationDepartment(
    reportId: string,
  ): Promise<string | null> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      return report.toSnapshot().departmentId;
    });
  }
}
