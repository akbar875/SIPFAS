import {
  DomainError,
  PublicFeedbackModerationStatus,
  PublicFeedbackStatus,
  type PublicReportFeedbackDto,
  type PublicFeedbackModerationStatus as PublicFeedbackModerationStatusValue,
  type PublicFeedbackRating,
  type PublicFeedbackStatus as PublicFeedbackStatusValue,
} from '@sipfas/shared-types';

export interface PublicReportFeedbackSnapshot {
  id: string;
  reportId: string;
  workSubmissionId: string;
  rating: PublicFeedbackRating;
  comment: string | null;
  photoMediaId: string | null;
  publicDisplayConsentAt: string | null;
  feedbackStatus: PublicFeedbackStatusValue;
  moderationStatus: PublicFeedbackModerationStatusValue;
  submittedAt: string;
  moderatedByUserId: string | null;
  moderatedAt: string | null;
  moderationReason: string | null;
  publishedAt: string | null;
  invalidatedAt: string | null;
  invalidationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePublicReportFeedbackInput {
  id: string;
  reportId: string;
  workSubmissionId: string;
  rating: number;
  comment?: string | null;
  photoMediaId?: string | null;
  allowPublicDisplay: boolean;
  submittedAt: string;
}

export class PublicReportFeedback {
  /**
   * Initializes the dependencies and starting state for public report
   * feedback.
   */
  private constructor(
    private readonly props: PublicReportFeedbackSnapshot,
  ) {}

  /** Creates public report feedback data for the caller. */
  static create(
    input: CreatePublicReportFeedbackInput,
  ): PublicReportFeedback {
    const rating = validateRating(input.rating);
    const comment = normalizeComment(input.comment);
    const photoMediaId = input.photoMediaId ?? null;
    if (photoMediaId && !input.allowPublicDisplay) {
      throw new DomainError(
        'FEEDBACK_PHOTO_REQUIRES_CONSENT',
        'Foto hanya dapat dikirim jika Anda menyetujui penayangan publik.',
      );
    }
    const consentAt = input.allowPublicDisplay
      ? input.submittedAt
      : null;
    const now = input.submittedAt;
    return new PublicReportFeedback({
      id: input.id,
      reportId: input.reportId,
      workSubmissionId: input.workSubmissionId,
      rating,
      comment,
      photoMediaId,
      publicDisplayConsentAt: consentAt,
      feedbackStatus: PublicFeedbackStatus.ACTIVE,
      // Consent allows moderation; only reviewed feedback may enter the
      // public feed.
      moderationStatus: consentAt
        ? PublicFeedbackModerationStatus.PENDING
        : PublicFeedbackModerationStatus.PRIVATE,
      submittedAt: input.submittedAt,
      moderatedByUserId: null,
      moderatedAt: null,
      moderationReason: null,
      publishedAt: null,
      invalidatedAt: null,
      invalidationReason: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Restores the domain object from its stored snapshot. */
  static rehydrate(
    snapshot: PublicReportFeedbackSnapshot,
  ): PublicReportFeedback {
    return new PublicReportFeedback({ ...snapshot });
  }

  /** Exposes the stable identifier used to reference this record. */
  get id(): string {
    return this.props.id;
  }
  /** Returns the identifier linking this record to its report. */
  get reportId(): string {
    return this.props.reportId;
  }
  /** Returns the identifier of the associated work submission. */
  get workSubmissionId(): string {
    return this.props.workSubmissionId;
  }
  /** Resolves status for public report feedback. */
  get status(): PublicFeedbackStatusValue {
    return this.props.feedbackStatus;
  }
  /** Returns the state of the feedback moderation process. */
  get moderationStatus(): PublicFeedbackModerationStatusValue {
    return this.props.moderationStatus;
  }

  /** Allows public display. */
  get allowPublicDisplay(): boolean {
    return this.props.publicDisplayConsentAt !== null;
  }

  /** Publishes public report feedback data for the caller. */
  publish(actorId: string, now: string): void {
    this.assertActive();
    if (!this.props.publicDisplayConsentAt) {
      throw new DomainError(
        'FEEDBACK_MODERATION_NOT_ELIGIBLE',
        'Feedback tanpa consent publik tidak dapat dipublikasikan.',
      );
    }
    this.props.moderationStatus = PublicFeedbackModerationStatus.PUBLISHED;
    this.props.moderatedByUserId = actorId;
    this.props.moderatedAt = now;
    this.props.moderationReason = null;
    this.props.publishedAt = now;
    this.props.updatedAt = now;
  }

  /** Hides public report feedback data for the caller. */
  hide(
    actorId: string,
    reason: string,
    now: string,
  ): void {
    this.assertActive();
    const normalizedReason = reason.trim();
    if (!normalizedReason)
      throw new DomainError(
        'FEEDBACK_MODERATION_REASON_REQUIRED',
        'Alasan menyembunyikan komentar wajib diisi.',
      );
    if (normalizedReason.length > 500)
      throw new DomainError(
        'FEEDBACK_MODERATION_REASON_TOO_LONG',
        'Alasan moderasi maksimal 500 karakter.',
      );
    this.props.moderationStatus = PublicFeedbackModerationStatus.HIDDEN;
    this.props.moderatedByUserId = actorId;
    this.props.moderatedAt = now;
    this.props.moderationReason = normalizedReason;
    this.props.updatedAt = now;
  }

  /** Invalidates by reopen. */
  invalidateByReopen(reason: string, now: string): void {
    if (
      this.props.feedbackStatus === PublicFeedbackStatus.INVALIDATED_BY_REOPEN
    ) return;
    this.props.feedbackStatus = PublicFeedbackStatus.INVALIDATED_BY_REOPEN;
    this.props.invalidatedAt = now;
    this.props.invalidationReason = reason.trim() ||
      'Laporan dibuka kembali.';
    this.props.updatedAt = now;
  }

  /** Converts the input to DTO. */
  toDto(): PublicReportFeedbackDto {
    return {
      feedbackId: this.props.id,
      rating: this.props.rating,
      comment: this.props.comment,
      submittedAt: this.props.submittedAt,
      allowPublicDisplay: this.allowPublicDisplay,
      photoUrl:
        this.allowPublicDisplay && this.props.photoMediaId
          ? `/api/v1/public/feedback/media/${encodeURIComponent(
            this.props.photoMediaId,
          )}`
          : null,
    };
  }

  /** Converts the input to snapshot. */
  toSnapshot(): PublicReportFeedbackSnapshot {
    return { ...this.props };
  }

  /** Rejects values that fail the active check. */
  private assertActive(): void {
    if (this.props.feedbackStatus !== PublicFeedbackStatus.ACTIVE) {
      throw new DomainError(
        'FEEDBACK_INVALIDATED',
        'Feedback ini tidak lagi aktif karena laporan dibuka kembali.',
      );
    }
  }
}

/** Validates rating. */
function validateRating(value: number): PublicFeedbackRating {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new DomainError(
      'FEEDBACK_RATING_INVALID',
      'Rating harus berupa angka bulat 1 sampai 5.',
    );
  }
  return value as PublicFeedbackRating;
}

/** Normalizes comment. */
function normalizeComment(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const comment = value.trim();
  if (!comment) return null;
  if (comment.length < 5)
    throw new DomainError(
      'FEEDBACK_COMMENT_TOO_SHORT',
      'Komentar minimal 5 karakter.',
    );
  if (comment.length > 500)
    throw new DomainError(
      'FEEDBACK_COMMENT_TOO_LONG',
      'Komentar maksimal 500 karakter.',
    );
  if (/\p{Cc}/u.test(comment))
    throw new DomainError(
      'FEEDBACK_COMMENT_INVALID',
      'Komentar berisi karakter yang tidak didukung.',
    );
  return comment;
}
