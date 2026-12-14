import {
  DomainError,
  type ReportTimelineEventDto,
  type WorkEvidencePhase,
  type WorkSubmissionDto,
  type WorkSubmissionMediaDto,
} from '@sipfas/shared-types';

export interface WorkSubmissionSnapshot extends WorkSubmissionDto {
  reportId: string;
  assignmentOfficerId: string;
  submittedBy: string;
}

export class WorkSubmission {
  /**
   * Initializes the dependencies and starting state for work submission.
   */
  private constructor(private readonly props: WorkSubmissionSnapshot) {}

  /** Creates work submission data for the caller. */
  static create(
    input: Omit<WorkSubmissionSnapshot, 'review'>,
  ): WorkSubmission {
    assertWorkEvidence(input.media);
    if (!input.resultNote.trim())
      throw new DomainError(
        'WORK_RESULT_NOTE_REQUIRED',
        'Catatan hasil pekerjaan wajib diisi.',
      );
    return new WorkSubmission({
      ...input,
      resultNote: input.resultNote.trim(),
      media: copyMedia(input.media),
      review: null,
    });
  }

  /** Restores the domain object from its stored snapshot. */
  static rehydrate(snapshot: WorkSubmissionSnapshot): WorkSubmission {
    return new WorkSubmission({
      ...snapshot,
      media: copyMedia(snapshot.media),
      review: snapshot.review ? { ...snapshot.review } : null,
    });
  }

  /** Exposes the stable identifier used to reference this record. */
  get id(): string {
    return this.props.submissionId;
  }
  /** Returns the identifier linking this record to its report. */
  get reportId(): string {
    return this.props.reportId;
  }
  /** Returns the saved version number of the work submission. */
  get version(): number {
    return this.props.version;
  }
  /** Resolves reviewed for work submission. */
  get reviewed(): boolean {
    return this.props.review !== null;
  }

  /**
   * Review bersifat final untuk satu versi agar dua supervisor tidak dapat
   * menyelesaikan
   * submission yang sama.
   */
  review(
    decision: 'APPROVE' | 'REQUEST_REPAIR',
    note: string | null,
    reviewedAt: string,
  ): void {
    if (this.props.review)
      throw new DomainError(
        'STATE_TRANSITION_CONFLICT',
        'Hasil pekerjaan sudah ditinjau.',
      );
    if (decision === 'REQUEST_REPAIR' && !note?.trim()) {
      throw new DomainError(
        'WORK_REPAIR_NOTE_REQUIRED',
        'Alasan perbaikan wajib diisi.',
      );
    }
    this.props.review = {
      decision,
      note: note?.trim() || null,
      reviewedAt,
    };
  }

  /** Converts the input to DTO. */
  toDto(): WorkSubmissionDto {
    return {
      submissionId: this.props.submissionId,
      version: this.props.version,
      resultNote: this.props.resultNote,
      submittedAt: this.props.submittedAt,
      supersedesSubmissionId: this.props.supersedesSubmissionId,
      media: copyMedia(this.props.media),
      review: this.props.review ? {
        ...this.props.review,
      } : null,
    };
  }

  /** Converts the input to snapshot. */
  toSnapshot(): WorkSubmissionSnapshot {
    return {
      ...this.props,
      media: copyMedia(this.props.media),
      review: this.props.review ? {
        ...this.props.review,
      } : null,
    };
  }
}

export interface TimelineEventSnapshot extends ReportTimelineEventDto {
  reportId: string;
}

/** Creates timeline event. */
export function createTimelineEvent(
  input: TimelineEventSnapshot,
): TimelineEventSnapshot {
  return { ...input, note: input.note?.trim() || null };
}

/** Copies media. */
function copyMedia(
  media: readonly WorkSubmissionMediaDto[],
): WorkSubmissionMediaDto[] {
  return media.map((item) => ({ ...item }));
}

/** Rejects values that fail the work evidence check. */
function assertWorkEvidence(
  media: readonly WorkSubmissionMediaDto[],
): void {
  if (!media.some((item) => item.phase === 'AFTER')) {
    throw new DomainError(
      'AFTER_EVIDENCE_REQUIRED',
      'Minimal satu foto sesudah pekerjaan wajib dilampirkan.',
    );
  }
  if (media.filter((item) => item.phase === 'PROCESS').length > 3) {
    throw new DomainError(
      'PROCESS_EVIDENCE_LIMIT',
      'Maksimal tiga foto proses pekerjaan dapat dilampirkan.',
    );
  }
  const allowed: readonly WorkEvidencePhase[] = [
    'BEFORE',
    'PROCESS',
    'AFTER',
  ];
  const mediaIds = new Set<string>();
  for (const item of media) {
    if (
      !item.mediaId.trim() ||
      !allowed.includes(item.phase) ||
      !Number.isInteger(item.sortOrder) ||
      item.sortOrder < 1
    ) {
      throw new DomainError(
        'MEDIA_FILE_INVALID',
        'Metadata dokumentasi pekerjaan tidak valid.',
      );
    }
    if (mediaIds.has(item.mediaId))
      throw new DomainError(
        'MEDIA_FILE_INVALID',
        'Media yang sama tidak boleh dilampirkan dua kali.',
      );
    mediaIds.add(item.mediaId);
  }
}
