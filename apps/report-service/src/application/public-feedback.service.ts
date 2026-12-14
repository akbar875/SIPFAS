import { createHash } from 'node:crypto';
import { EventType } from '@sipfas/event-contracts';
import {
  DomainError,
  ForbiddenError,
  NotFoundError,
  Permission,
  type ActorContext,
  type AdminFeedbackListItemDto,
  type AdminFeedbackSummaryDto,
  type FeedbackDistribution,
  type PublicFeedbackEligibilityDto,
  type PublicFeedbackModerationStatus,
  type PublicFeedbackRating,
  type PublicFeedbackSummaryDto,
  type PublicReportFeedbackDto,
} from '@sipfas/shared-types';
import type { Report } from '../domain/report.js';
import type {
  WorkSubmission,
} from '../domain/report-workflow.js';
import {
  PublicReportFeedback,
} from '../domain/public-report-feedback.js';
import type {
  Clock,
  IdGenerator,
  ReportTransaction,
  ReportUnitOfWork,
} from './ports.js';

export interface SubmitPublicFeedbackInput {
  rating: number;
  comment?: string | null;
  photoMediaId?: string | null;
  allowPublicDisplay: boolean;
  idempotencyKey: string;
  correlationId: string;
}

export interface SubmitPublicFeedbackResult {
  feedback: PublicReportFeedbackDto;
  eventId: string;
}

export interface AdminFeedbackQuery {
  page: number;
  pageSize: number;
  from?: string;
  to?: string;
  rating?: PublicFeedbackRating;
  moderationStatus?: PublicFeedbackModerationStatus;
  reportNumber?: string;
  categoryId?: string;
}

export interface AdminFeedbackPage {
  items: AdminFeedbackListItemDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const allRatings: readonly PublicFeedbackRating[] = [1, 2, 3, 4, 5];
const photoMediaIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Determines which feedback controls are available in tracking. */
export function feedbackStateForTracking(
  report: Report,
  submissions: readonly WorkSubmission[],
  feedbacks: readonly PublicReportFeedback[],
): {
  feedback: PublicReportFeedbackDto | null;
  eligibility: PublicFeedbackEligibilityDto;
} {
  if (report.status === 'DIBUKA_KEMBALI') {
    return {
      feedback: null,
      eligibility: {
        allowed: false,
        reason: 'REPORT_REOPENED',
      },
    };
  }
  if (report.status !== 'SELESAI') {
    return {
      feedback: null,
      eligibility: {
        allowed: false,
        reason: 'REPORT_NOT_COMPLETED',
      },
    };
  }

  const approvedSubmission = latestApprovedSubmission(submissions);
  if (!approvedSubmission) {
    return {
      feedback: null,
      eligibility: {
        allowed: false,
        reason: 'NO_APPROVED_WORK_RESULT',
      },
    };
  }
  // A report receives one citizen rating even when several
  // Dinas/workstreams
  // produced approved submissions. Do not make the selected latest
  // submission
  // change the eligibility result or allow a second rating after a replay.
  const existing = feedbacks.find(
    (feedback) => feedback.status === 'ACTIVE',
  );
  if (existing) {
    return {
      feedback: existing.toDto(),
      eligibility: {
        allowed: false,
        reason: 'ALREADY_SUBMITTED',
        existingFeedback: existing.toDto(),
      },
    };
  }
  return {
    feedback: null,
    eligibility: { allowed: true, reason: 'ALLOWED' },
  };
}

/** Selects the newest work submission that has been approved. */
function latestApprovedSubmission(
  submissions: readonly WorkSubmission[],
): WorkSubmission | null {
  return (
    [...submissions]
      .filter(
        (submission) => submission.toDto().review?.decision === 'APPROVE',
      )
      .sort(
        (left, right) =>
          right.version - left.version ||
          right.toDto().submittedAt.localeCompare(
            left.toDto().submittedAt,
          ) ||
          right.id.localeCompare(left.id),
      )[0] ?? null
  );
}

export class PublicFeedbackService {
  /**
   * Initializes the dependencies and starting state for public feedback.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /** Returns eligibility. */
  async getEligibility(
    reportId: string,
  ): Promise<PublicFeedbackEligibilityDto> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      const submissions =
        await transaction.workSubmissions.findByReportId(reportId);
      const feedbacks =
        await transaction.publicFeedback.findByReportId(reportId);
      return feedbackStateForTracking(
        report,
        submissions,
        feedbacks,
      ).eligibility;
    });
  }

  /** Submits public feedback data for the caller. */
  async submit(
    reportId: string,
    input: SubmitPublicFeedbackInput,
  ): Promise<SubmitPublicFeedbackResult> {
    const normalized = validateSubmitInput(input);
    return this.unitOfWork.execute(async (transaction) => {
      const replay = await transaction.feedbackIdempotency.findByKey(
        input.idempotencyKey,
      );
      if (replay) {
        if (
          replay.reportId !== reportId ||
          replay.fingerprint !== normalized.fingerprint
        ) {
          throw new DomainError(
            'FEEDBACK_IDEMPOTENCY_CONFLICT',
            'Idempotency-Key sudah digunakan untuk feedback lain.',
          );
        }
        return {
          feedback: replay.response,
          eventId: `replayed:${replay.feedbackId}`,
        };
      }

      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      const submissions =
        await transaction.workSubmissions.findByReportId(reportId);
      const feedbacks =
        await transaction.publicFeedback.findByReportId(reportId);
      const state = feedbackStateForTracking(
        report,
        submissions,
        feedbacks,
      );
      if (!state.eligibility.allowed) {
        if (state.eligibility.reason === 'ALREADY_SUBMITTED')
          throw new DomainError(
            'FEEDBACK_ALREADY_SUBMITTED',
            'Penilaian untuk hasil pekerjaan ini sudah dikirim.',
          );
        if (state.eligibility.reason === 'NO_APPROVED_WORK_RESULT')
          throw new DomainError(
            'FEEDBACK_WORK_RESULT_NOT_APPROVED',
            'Hasil pekerjaan belum disetujui.',
          );
        if (state.eligibility.reason === 'REPORT_REOPENED')
          throw new DomainError(
            'FEEDBACK_REPORT_REOPENED',
            'Laporan dibuka kembali dan belum dapat menerima penilaian baru.',
          );
        throw new DomainError(
          'FEEDBACK_REPORT_NOT_COMPLETED',
          'Penilaian hanya tersedia setelah laporan selesai.',
        );
      }

      const submission = latestApprovedSubmission(submissions);
      if (!submission)
        throw new DomainError(
          'FEEDBACK_WORK_RESULT_NOT_APPROVED',
          'Hasil pekerjaan belum disetujui.',
        );
      const now = this.clock.now();
      const feedback = PublicReportFeedback.create({
        id: this.ids.next(),
        reportId,
        workSubmissionId: submission.id,
        rating: normalized.rating,
        comment: normalized.comment,
        photoMediaId: normalized.photoMediaId,
        allowPublicDisplay: normalized.allowPublicDisplay,
        submittedAt: now,
      });
      const response = feedback.toDto();
      const eventId = this.ids.next();
      await transaction.publicFeedback.save(feedback);
      await transaction.feedbackIdempotency.save({
        key: input.idempotencyKey,
        reportId,
        workSubmissionId: submission.id,
        fingerprint: normalized.fingerprint,
        feedbackId: feedback.id,
        response,
      });
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: null,
        actorRole: 'PUBLIC_TRACKING',
        action: 'PUBLIC_REPORT_FEEDBACK_SUBMITTED',
        resourceType: 'PUBLIC_REPORT_FEEDBACK',
        resourceId: feedback.id,
        requestId: input.correlationId,
        createdAt: now,
        result: 'BERHASIL',
        safeMetadata: {
          feedbackId: feedback.id,
          rating: feedback.toSnapshot().rating,
          hasComment: Boolean(feedback.toSnapshot().comment),
        },
      });
      await transaction.outbox.append({
        eventId,
        eventType: EventType.PUBLIC_REPORT_FEEDBACK_SUBMITTED,
        occurredAt: now,
        source: 'report-service',
        correlationId: input.correlationId,
        data: {
          feedbackId: feedback.id,
          reportId: report.id,
          workSubmissionId: submission.id,
          rating: feedback.toSnapshot().rating,
          hasComment: Boolean(feedback.toSnapshot().comment),
          publicDisplayConsent: feedback.allowPublicDisplay,
          submittedAt: now,
        },
      });
      return { feedback: response, eventId };
    });
  }

  /** Returns public summary. */
  async getPublicSummary(): Promise<PublicFeedbackSummaryDto> {
    return this.unitOfWork.execute(async (transaction) => {
      const feedbacks = await transaction.publicFeedback.findAll();
      const reports = await transaction.reports.findAll();
      const reportById = new Map(
        reports.map((report) => [report.id, report]),
      );
      const aggregate = aggregateFeedback(feedbacks);
      const testimonials = feedbacks
        .filter((feedback) => {
          const snapshot = feedback.toSnapshot();
          return (
            snapshot.feedbackStatus === 'ACTIVE' &&
            snapshot.moderationStatus === 'PUBLISHED' &&
            Boolean(snapshot.publicDisplayConsentAt)
          );
        })
        .sort((left, right) => {
          const leftSnapshot = left.toSnapshot();
          const rightSnapshot = right.toSnapshot();
          return (
            rightSnapshot.publishedAt ?? rightSnapshot.submittedAt
          ).localeCompare(
            leftSnapshot.publishedAt ?? leftSnapshot.submittedAt,
          );
        })
        .slice(0, 9)
        .flatMap((feedback) => {
          const report = reportById.get(feedback.reportId);
          const snapshot = feedback.toSnapshot();
          if (!report) return [];
          return [
            {
              feedbackId: snapshot.id,
              rating: snapshot.rating,
              comment: snapshot.comment,
              photoUrl: snapshot.photoMediaId
                ? publicFeedbackPhotoUrl(snapshot.photoMediaId)
                : null,
              categoryLabel: categoryLabel(
                report.toSnapshot().categoryId,
              ),
              submittedAt: snapshot.submittedAt,
              authorLabel: 'Anonim',
            },
          ];
        });
      return { ...aggregate, testimonials };
    });
  }

  /** Checks for public photo. */
  async hasPublicPhoto(mediaId: string): Promise<boolean> {
    return this.unitOfWork.execute(async (transaction) => {
      const feedbacks = await transaction.publicFeedback.findAll();
      return feedbacks.some((feedback) => {
        const snapshot = feedback.toSnapshot();
        return (
          snapshot.photoMediaId === mediaId &&
          snapshot.feedbackStatus === 'ACTIVE' &&
          Boolean(snapshot.publicDisplayConsentAt) &&
          snapshot.moderationStatus === 'PUBLISHED'
        );
      });
    });
  }

  /** Checks for admin photo. */
  async hasAdminPhoto(
    actor: ActorContext,
    mediaId: string,
  ): Promise<boolean> {
    assertAdminPermission(actor, Permission.PUBLIC_FEEDBACK_READ);
    return this.unitOfWork.execute(async (transaction) => {
      const feedbacks = await transaction.publicFeedback.findAll();
      return feedbacks.some(
        (feedback) => feedback.toSnapshot().photoMediaId === mediaId,
      );
    });
  }

  /** Returns admin summary. */
  async getAdminSummary(
    actor: ActorContext,
  ): Promise<AdminFeedbackSummaryDto> {
    assertAdminPermission(actor, Permission.PUBLIC_FEEDBACK_READ);
    return this.unitOfWork.execute(async (transaction) => {
      const feedbacks = await transaction.publicFeedback.findAll();
      const aggregate = aggregateFeedback(feedbacks);
      return {
        ...aggregate,
        pendingModeration: feedbacks.filter(
          (feedback) =>
            feedback.status === 'ACTIVE' &&
              feedback.moderationStatus === 'PENDING',
        ).length,
      };
    });
  }

  /** Lists public feedback entries visible to the admin. */
  async listForAdmin(
    actor: ActorContext,
    query: AdminFeedbackQuery,
  ): Promise<AdminFeedbackPage> {
    assertAdminPermission(actor, Permission.PUBLIC_FEEDBACK_READ);
    return this.unitOfWork.execute(async (transaction) => {
      const reports = await transaction.reports.findAll();
      const reportById = new Map(
        reports.map((report) => [report.id, report]),
      );
      const from = query.from
        ? Date.parse(query.from)
        : Number.NEGATIVE_INFINITY;
      const to = query.to
        ? Date.parse(`${query.to}T23:59:59.999Z`)
        : Number.POSITIVE_INFINITY;
      const reportNeedle = query.reportNumber?.trim().toLowerCase();
      const categoryNeedle = query.categoryId?.trim().toLowerCase();
      const filtered = (await transaction.publicFeedback.findAll())
        .filter((feedback) => {
          const snapshot = feedback.toSnapshot();
          const report = reportById.get(snapshot.reportId);
          const submittedAt = Date.parse(snapshot.submittedAt);
          return (
            submittedAt >= from &&
            submittedAt <= to &&
            (query.rating === undefined ||
              snapshot.rating === query.rating) &&
            (query.moderationStatus === undefined ||
              snapshot.moderationStatus === query.moderationStatus) &&
            (!reportNeedle ||
              report?.reportNumber.toLowerCase().includes(
                reportNeedle,
              )) &&
            (!categoryNeedle ||
              report
                ?.toSnapshot()
                .categoryId.toLowerCase()
                .includes(categoryNeedle))
          );
        })
        .sort((left, right) =>
          right
            .toSnapshot()
            .submittedAt.localeCompare(
              left.toSnapshot().submittedAt,
            ),
        );
      const page = Math.max(1, Math.floor(query.page));
      const pageSize = Math.min(
        100,
        Math.max(1, Math.floor(query.pageSize)),
      );
      const start = (page - 1) * pageSize;
      return {
        items: filtered.slice(
          start,
          start + pageSize,
        ).flatMap((feedback) => {
          const report = reportById.get(feedback.reportId);
          return report ? [toAdminItem(feedback, report)] : [];
        }),
        page,
        pageSize,
        total: filtered.length,
        totalPages: Math.max(
          1,
          Math.ceil(filtered.length / pageSize),
        ),
      };
    });
  }

  /** Returns admin detail. */
  async getAdminDetail(
    actor: ActorContext,
    feedbackId: string,
  ): Promise<AdminFeedbackListItemDto> {
    assertAdminPermission(actor, Permission.PUBLIC_FEEDBACK_READ);
    return this.unitOfWork.execute(async (transaction) => {
      const feedback = await transaction.publicFeedback.findById(feedbackId);
      if (!feedback) throw new NotFoundError(
        'Feedback tidak ditemukan.',
      );
      const report = await transaction.reports.findById(
        feedback.reportId,
      );
      if (!report) throw new NotFoundError(
        'Laporan feedback tidak ditemukan.',
      );
      return toAdminItem(feedback, report);
    });
  }

  /** Moderates public feedback data for the caller. */
  async moderate(
    actor: ActorContext,
    feedbackId: string,
    decision: 'PUBLISH' | 'HIDE',
    reason: string | null,
  ): Promise<AdminFeedbackListItemDto> {
    assertAdminPermission(
      actor,
      Permission.PUBLIC_FEEDBACK_MODERATE,
    );
    return this.unitOfWork.execute(async (transaction) => {
      const feedback = await transaction.publicFeedback.findById(feedbackId);
      if (!feedback) throw new NotFoundError(
        'Feedback tidak ditemukan.',
      );
      const report = await transaction.reports.findById(
        feedback.reportId,
      );
      if (!report) throw new NotFoundError(
        'Laporan feedback tidak ditemukan.',
      );
      const now = this.clock.now();
      const action =
        decision === 'PUBLISH'
          ? 'PUBLIC_FEEDBACK_PUBLISHED'
          : 'PUBLIC_FEEDBACK_HIDDEN';
      if (decision === 'PUBLISH') feedback.publish(
        actor.subject ?? 'admin',
        now,
      );
      else feedback.hide(
        actor.subject ?? 'admin',
        reason ?? '',
        now,
      );
      await transaction.publicFeedback.save(feedback);
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: actor.subject,
        actorRole: actor.role,
        action,
        resourceType: 'PUBLIC_REPORT_FEEDBACK',
        resourceId: feedback.id,
        requestId: actor.requestId,
        createdAt: now,
        result: 'BERHASIL',
        safeMetadata: {
          feedbackId: feedback.id,
          moderationStatus: feedback.moderationStatus,
          reasonSummary:
            decision === 'HIDE'
              ? feedback.toSnapshot().moderationReason
              : null,
        },
      });
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType:
          decision === 'PUBLISH'
            ? EventType.PUBLIC_FEEDBACK_PUBLISHED
            : EventType.PUBLIC_FEEDBACK_HIDDEN,
        occurredAt: now,
        source: 'report-service',
        correlationId: actor.requestId,
        data: {
          feedbackId: feedback.id,
          reportId: report.id,
          moderatedBy: actor.subject ?? 'admin',
          occurredAt: now,
        },
      });
      return toAdminItem(feedback, report);
    });
  }

  /** Invalidates for reopen. */
  async invalidateForReopen(
    reportId: string,
    correlationId: string,
  ): Promise<number> {
    return this.unitOfWork.execute(async (transaction) =>
      this.invalidateForReopenInTransaction(
        transaction,
        reportId,
        correlationId,
      ),
    );
  }

  /** Invalidates for reopen in transaction. */
  async invalidateForReopenInTransaction(
    transaction: ReportTransaction,
    reportId: string,
    correlationId: string,
  ): Promise<number> {
    const feedbacks =
      await transaction.publicFeedback.findByReportId(reportId);
    const now = this.clock.now();
    let invalidated = 0;
    for (const feedback of feedbacks) {
      if (feedback.status !== 'ACTIVE') continue;
      feedback.invalidateByReopen('Laporan dibuka kembali.', now);
      await transaction.publicFeedback.save(feedback);
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: null,
        actorRole: 'SYSTEM',
        action: 'PUBLIC_REPORT_FEEDBACK_INVALIDATED',
        resourceType: 'PUBLIC_REPORT_FEEDBACK',
        resourceId: feedback.id,
        requestId: correlationId,
        createdAt: now,
        result: 'BERHASIL',
        safeMetadata: { feedbackId: feedback.id, reportId },
      });
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType: EventType.PUBLIC_REPORT_FEEDBACK_INVALIDATED,
        occurredAt: now,
        source: 'report-service',
        correlationId,
        data: {
          feedbackId: feedback.id,
          reportId,
          workSubmissionId: feedback.workSubmissionId,
          occurredAt: now,
        },
      });
      invalidated += 1;
    }
    return invalidated;
  }
}

/** Validates submit input. */
function validateSubmitInput(input: SubmitPublicFeedbackInput): {
  rating: number;
  comment: string | null;
  photoMediaId: string | null;
  allowPublicDisplay: boolean;
  fingerprint: string;
} {
  if (
    !Number.isInteger(
      input.rating,
    ) || input.rating < 1 || input.rating > 5
  ) {
    throw new DomainError(
      'FEEDBACK_RATING_INVALID',
      'Rating harus berupa angka bulat 1 sampai 5.',
    );
  }
  if (typeof input.allowPublicDisplay !== 'boolean')
    throw new DomainError(
      'FEEDBACK_CONSENT_INVALID',
      'Consent publik tidak valid.',
    );
  const photoMediaId = input.photoMediaId ?? null;
  if (
    photoMediaId !== null &&
    (typeof photoMediaId !== 'string' ||
      !photoMediaIdPattern.test(photoMediaId))
  ) {
    throw new DomainError(
      'MEDIA_REPORT_RELATION_INVALID',
      'Foto penilaian tidak valid.',
    );
  }
  if (photoMediaId && !input.allowPublicDisplay) {
    throw new DomainError(
      'FEEDBACK_PHOTO_REQUIRES_CONSENT',
      'Foto hanya dapat dikirim jika Anda menyetujui penayangan publik.',
    );
  }
  const comment =
    input.comment === null || input.comment === undefined
      ? null
      : input.comment.trim();
  if (comment && comment.length < 5)
    throw new DomainError(
      'FEEDBACK_COMMENT_TOO_SHORT',
      'Komentar minimal 5 karakter.',
    );
  if (comment && comment.length > 500)
    throw new DomainError(
      'FEEDBACK_COMMENT_TOO_LONG',
      'Komentar maksimal 500 karakter.',
    );
  if (comment && /\p{Cc}/u.test(comment))
    throw new DomainError(
      'FEEDBACK_COMMENT_INVALID',
      'Komentar berisi karakter yang tidak didukung.',
    );
  if (
    typeof input.idempotencyKey !== 'string' ||
    !input.idempotencyKey.trim() ||
    input.idempotencyKey.length > 100
  ) {
    throw new DomainError(
      'FEEDBACK_IDEMPOTENCY_KEY_REQUIRED',
      'Idempotency-Key wajib diisi dan maksimal 100 karakter.',
    );
  }
  return {
    rating: input.rating,
    comment: comment || null,
    photoMediaId,
    allowPublicDisplay: input.allowPublicDisplay,
    fingerprint: createHash('sha256')
      .update(
        `${
          input.rating
        }\u0000${
          comment ?? ''
        }\u0000${
          input.allowPublicDisplay
        }\u0000${
          photoMediaId ?? ''
        }`,
      )
      .digest('hex'),
  };
}

/** Aggregates feedback. */
function aggregateFeedback(feedbacks: readonly PublicReportFeedback[]): {
  averageRating: number | null;
  totalRatings: number;
  distribution: FeedbackDistribution;
} {
  const distribution = Object.fromEntries(
    allRatings.map((rating) => [rating, 0]),
  ) as unknown as FeedbackDistribution;
  const active = feedbacks.filter(
    (feedback) => feedback.status === 'ACTIVE',
  );
  let sum = 0;
  for (const feedback of active) {
    const rating = feedback.toSnapshot().rating;
    distribution[rating] = (distribution[rating] ?? 0) + 1;
    sum += rating;
  }
  return {
    averageRating: active.length ? sum / active.length : null,
    totalRatings: active.length,
    distribution,
  };
}

/** Formats category for display. */
function categoryLabel(categoryId: string): string {
  const labels: Record<string, string> = {
    'jalan-berlubang': 'Jalan berlubang',
    'drainase-tersumbat': 'Drainase tersumbat',
    'lampu-jalan-rusak': 'Lampu jalan rusak',
    'taman-rusak': 'Taman rusak',
    'trotoar-rusak': 'Trotoar rusak',
    'fasilitas-lainnya': 'Fasilitas umum lainnya',
  };
  return labels[categoryId] ?? 'Fasilitas umum lainnya';
}

/** Converts the input to admin item. */
function toAdminItem(
  feedback: PublicReportFeedback,
  report: Report,
): AdminFeedbackListItemDto {
  const snapshot = feedback.toSnapshot();
  return {
    feedbackId: snapshot.id,
    reportId: report.id,
    reportNumber: report.reportNumber,
    categoryId: report.toSnapshot().categoryId,
    rating: snapshot.rating,
    comment: snapshot.comment,
    photoUrl: snapshot.photoMediaId
      ? `/api/v1/internal/admin/feedback/media/${encodeURIComponent(
        snapshot.photoMediaId,
      )}`
      : null,
    submittedAt: snapshot.submittedAt,
    publicDisplayConsent: Boolean(snapshot.publicDisplayConsentAt),
    moderationStatus: snapshot.moderationStatus,
    feedbackStatus: snapshot.feedbackStatus,
    moderatedAt: snapshot.moderatedAt,
    moderationReason: snapshot.moderationReason,
    publishedAt: snapshot.publishedAt,
    invalidatedAt: snapshot.invalidatedAt,
  };
}

/** Builds the URL used to request an authorized public feedback photo. */
function publicFeedbackPhotoUrl(mediaId: string): string {
  return `/api/v1/public/feedback/media/${encodeURIComponent(mediaId)}`;
}

/** Rejects values that fail the admin permission check. */
function assertAdminPermission(
  actor: ActorContext,
  permission: string,
): void {
  if (
    !actor.authenticated || actor.role !== 'ADMIN'
  ) throw new ForbiddenError();
  if (actor.permissions && !actor.permissions.includes(permission))
    throw new ForbiddenError();
}
