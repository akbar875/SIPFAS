import {
  NotFoundError,
  PublicMilestoneCode,
  type PublicReportExceptionDto,
  type PublicReportMediaDto,
  type PublicReportMilestoneDto,
  type PublicReportNotificationDto,
  type PublicReportDto,
  type PublicTimelineEventDto,
  type PublicWorkDocumentationDto,
  type PublicWorkMediaDto,
  type PublicWorkReviewDto,
  type WorkEvidencePhase,
} from '@sipfas/shared-types';
import type {
  PublicReportFollowUp,
} from '../domain/public-report-follow-up.js';
import type { ReportUnitOfWork } from './ports.js';
import type {
  TimelineEventSnapshot,
  WorkSubmission,
} from '../domain/report-workflow.js';
import type {
  DynamicAssignmentService,
  PublicDynamicWorkEvidence,
} from '../domain/dynamic-assignment.js';
import {
  feedbackStateForTracking,
} from './public-feedback.service.js';

const publicMediaPath = '/api/v1/public/tracking/media';

const dynamicEventAliases: Record<string, string> = {
  FieldInspectionStarted: 'FIELD_INSPECTION_STARTED',
  HandlingStarted: 'HANDLING_STARTED',
  WorkResultSubmitted: 'WORK_RESULT_SUBMITTED',
  WorkRepairRequested: 'WORK_REPAIR_REQUESTED',
  WorkResultApproved: 'WORK_RESULT_APPROVED',
};

const milestoneLabels: Record<PublicMilestoneCode, string> = {
  SUBMITTED: 'Diajukan',
  ACCEPTED: 'Diterima',
  IN_PROGRESS: 'Sedang ditangani',
  COMPLETED: 'Selesai',
};

/** Selects the report photos eligible for the public tracking response. */
function publicReportMedia(
  mediaId: string,
  relationship: 'INITIAL_REPORT' | 'FINAL_REPAIR',
): PublicReportMediaDto {
  const encoded = encodeURIComponent(mediaId);
  return {
    mediaId,
    relationship,
    thumbnailUrl: `${publicMediaPath}/${encoded}?variant=thumb`,
    viewUrl: `${publicMediaPath}/${encoded}?variant=full`,
    downloadUrl: `${publicMediaPath}/${encoded}/download`,
  };
}

type PublicEventDefinition = {
  eventCode: string;
  title: string;
  description: string;
  exposesReason?: boolean;
};

const publicEventDefinitions: Record<string, PublicEventDefinition> = {
  REPORT_CREATED: {
    eventCode: 'REPORT_CREATED',
    title: 'Laporan dibuat',
    description: 'Laporan telah diterima oleh SIPFAS.',
  },
  PUBLIC_REPORT_FOLLOW_UP_SUBMITTED: {
    eventCode: 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
    title: 'Tindak lanjut diajukan',
    description: 'Tindak lanjut masyarakat telah diajukan.',
    exposesReason: true,
  },
  PUBLIC_FOLLOW_UP_SUBMITTED: {
    eventCode: 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
    title: 'Tindak lanjut diajukan',
    description: 'Tindak lanjut masyarakat telah diajukan.',
    exposesReason: true,
  },
  REPORT_VERIFIED: {
    eventCode: 'REPORT_VERIFIED',
    title: 'Laporan diverifikasi',
    description:
      'Laporan telah diverifikasi dan siap diteruskan untuk penanganan.',
  },
  REPORT_INFORMATION_REQUESTED: {
    eventCode: 'REPORT_INFORMATION_REQUESTED',
    title: 'Informasi tambahan diperlukan',
    description:
      'Informasi tambahan diperlukan untuk melanjutkan verifikasi laporan.',
    exposesReason: true,
  },
  REPORT_REJECTED: {
    eventCode: 'REPORT_REJECTED',
    title: 'Laporan ditolak',
    description:
      'Laporan tidak dapat diproses berdasarkan hasil verifikasi.',
    exposesReason: true,
  },
  REPORT_ROUTED: {
    eventCode: 'REPORT_ROUTED',
    title: 'Laporan diarahkan ke instansi',
    description: 'Laporan telah diarahkan ke instansi yang berwenang.',
  },
  OFFICER_ASSIGNED: {
    eventCode: 'OFFICER_ASSIGNED',
    title: 'Petugas ditugaskan',
    description: 'Petugas telah ditugaskan untuk menangani laporan.',
  },
  REPORT_ASSIGNED: {
    eventCode: 'OFFICER_ASSIGNED',
    title: 'Petugas ditugaskan',
    description: 'Petugas telah ditugaskan untuk menangani laporan.',
  },
  FIELD_INSPECTION_STARTED: {
    eventCode: 'FIELD_INSPECTION_STARTED',
    title: 'Pemeriksaan dimulai',
    description: 'Petugas mulai melakukan pemeriksaan kondisi di lokasi.',
  },
  HANDLING_STARTED: {
    eventCode: 'HANDLING_STARTED',
    title: 'Penanganan dimulai',
    description: 'Petugas mulai melakukan penanganan fasilitas.',
  },
  WORK_RESULT_SUBMITTED: {
    eventCode: 'WORK_RESULT_SUBMITTED',
    title: 'Hasil pekerjaan dikirim',
    description:
      'Dokumentasi hasil pekerjaan telah dikirim untuk diperiksa.',
  },
  WORK_REPAIR_REQUESTED: {
    eventCode: 'WORK_REPAIR_REQUESTED',
    title: 'Perbaikan diminta',
    description: 'Hasil pekerjaan memerlukan perbaikan lebih lanjut.',
    exposesReason: true,
  },
  WORK_RESULT_RESUBMITTED: {
    eventCode: 'WORK_RESULT_RESUBMITTED',
    title: 'Hasil perbaikan dikirim',
    description:
      (
        "Petugas telah mengirim dokumentasi perbaikan terbaru untuk " +
        "diperiksa kembali."
      ),
  },
  WORK_APPROVED: {
    eventCode: 'WORK_APPROVED',
    title: 'Pekerjaan selesai',
    description: 'Hasil pekerjaan telah diverifikasi dan disetujui.',
  },
  WORK_RESULT_APPROVED: {
    eventCode: 'WORK_APPROVED',
    title: 'Pekerjaan selesai',
    description: 'Hasil pekerjaan telah diverifikasi dan disetujui.',
  },
};

const sensitiveNotePattern = new RegExp(
  '(?:https?:\\/\\/|localhost|password|credential|secret|token|' +
    'api[_ -]?key|storage|bucket|server|staff\\s*code|request\\s*id|' +
    'correlation\\s*id|internal|audit|fraud|security|permission|' +
    'role|\\b(?:admin|supervisor|officer)\\b|' +
    '[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}|(?:\\+?\\d[\\d ()-]{7,}\\d))',
  'i',
);

/** Filters text before exposing it through public tracking. */
export function safePublicText(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const normalized = value.trim();
  if (
    !normalized || normalized.length > 500 ||
      /[^\P{Cc}\t\n\r]/u.test(normalized)
  )
    return null;
  if (sensitiveNotePattern.test(normalized)) return null;
  return normalized;
}

export class PublicMilestoneProjectionPolicy {
  /**
   * Builds a projection for public milestone projection policy data for the
   * caller.
   */
  project(
    reportCreatedAt: string,
    _status: string,
    timeline: readonly TimelineEventSnapshot[],
  ): PublicReportMilestoneDto[] {
    /**
     * Selects the first milestone that satisfies the requested criteria.
     */
    const first = (types: readonly string[]) =>
      timeline
        .filter((event) =>
          types.includes(
            dynamicEventAliases[event.type] ?? event.type,
          ),
        )
        .sort(
          (left, right) =>
            left.occurredAt.localeCompare(right.occurredAt) ||
            left.sequenceNo - right.sequenceNo,
        )[0]?.occurredAt ?? null;
    /**
     * Selects the most recent milestone matching the requested criteria.
     */
    const latest = (types: readonly string[]) =>
      timeline
        .filter((event) =>
          types.includes(
            dynamicEventAliases[event.type] ?? event.type,
          ),
        )
        .sort(
          (left, right) =>
            right.occurredAt.localeCompare(left.occurredAt) ||
            right.sequenceNo - left.sequenceNo,
        )[0]?.occurredAt ?? null;
    return [
      {
        code: PublicMilestoneCode.SUBMITTED,
        label: milestoneLabels.SUBMITTED,
        occurredAt: reportCreatedAt,
      },
      {
        code: PublicMilestoneCode.ACCEPTED,
        label: milestoneLabels.ACCEPTED,
        occurredAt: first(['REPORT_VERIFIED']),
      },
      {
        code: PublicMilestoneCode.IN_PROGRESS,
        label: milestoneLabels.IN_PROGRESS,
        occurredAt: first(
          ['FIELD_INSPECTION_STARTED', 'HANDLING_STARTED'],
        ),
      },
      {
        code: PublicMilestoneCode.COMPLETED,
        label: milestoneLabels.COMPLETED,
        occurredAt: latest(
          ['WORK_APPROVED', 'WORK_RESULT_APPROVED'],
        ),
      },
    ];
  }
}

/** Builds the exception details exposed by the public tracking view. */
function exceptionProjection(
  status: string,
  rejectionReason: string | null,
  timeline: readonly TimelineEventSnapshot[],
): PublicReportExceptionDto[] {
  const definitions: Record<
    string,
    {
      type: PublicReportExceptionDto['type'];
      label: string;
      eventTypes: string[]
    }
  > = {
    MENUNGGU_INFORMASI: {
      type: 'MENUNGGU_INFORMASI',
      label: 'Menunggu informasi',
      eventTypes: ['REPORT_INFORMATION_REQUESTED'],
    },
    DITOLAK: {
      type: 'DITOLAK',
      label: 'Ditolak',
      eventTypes: ['REPORT_REJECTED'],
    },
    DITUNDA: {
      type: 'DITUNDA',
      label: 'Ditunda',
      eventTypes: ['REPORT_POSTPONED'],
    },
    DIBUKA_KEMBALI: {
      type: 'DIBUKA_KEMBALI',
      label: 'Dibuka kembali',
      eventTypes: ['REPORT_REOPENED'],
    },
  };
  const definition = definitions[status];
  if (!definition) return [];
  const event = [...timeline]
    .reverse()
    .find((item) => definition.eventTypes.includes(item.type));
  return [
    {
      type: definition.type,
      label: definition.label,
      reason: safePublicText(
        rejectionReason,
      ) ?? safePublicText(event?.note),
    },
  ];
}

/** Resolves legacy follow up events for public tracking. */
function legacyFollowUpEvents(
  timeline: readonly TimelineEventSnapshot[],
  followUps: readonly PublicReportFollowUp[],
): TimelineEventSnapshot[] {
  const represented = new Set(
    timeline
      .filter(
        (event) =>
          event.type === 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED' ||
          event.type === 'PUBLIC_FOLLOW_UP_SUBMITTED',
      )
      .map((event) => `${event.occurredAt}|${event.note ?? ''}`),
  );
  const highestSequence = timeline.reduce(
    (maximum, event) => Math.max(maximum, event.sequenceNo),
    0,
  );
  return followUps
    .filter(
      (followUp) =>
        !represented.has(
          `${followUp.toSnapshot().submittedAt}|${followUp.toSnapshot().note}`,
        ),
    )
    .map((followUp, index) => {
      const snapshot = followUp.toSnapshot();
      return {
        eventId: `legacy-follow-up-${snapshot.id}`,
        reportId: snapshot.reportId,
        sequenceNo: highestSequence + index + 1,
        type: 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
        label: 'Tindak lanjut diajukan',
        note: snapshot.note,
        occurredAt: snapshot.submittedAt,
      };
    });
}

export class PublicTimelineProjectionPolicy {
  /**
   * Builds a projection for public timeline projection policy data for the
   * caller.
   */
  project(
    timeline: readonly TimelineEventSnapshot[],
    followUps: readonly PublicReportFollowUp[] = [],
  ): PublicTimelineEventDto[] {
    const events = [
      ...timeline,
      ...legacyFollowUpEvents(timeline, followUps),
    ].flatMap((event): PublicTimelineEventDto[] => {
      const definition =
        publicEventDefinitions[dynamicEventAliases[event.type] ??
          event.type];
      if (!definition) return [];
      return [
        {
          eventCode: definition.eventCode,
          title: definition.title,
          description: definition.description,
          occurredAt: event.occurredAt,
          sequenceNo: event.sequenceNo,
          publicReason: definition.exposesReason
            ? safePublicText(event.note)
            : null,
        },
      ];
    });

    return events.sort(
      (left, right) =>
        left.occurredAt.localeCompare(right.occurredAt) ||
        left.sequenceNo - right.sequenceNo,
    );
  }

  /** Builds a projection for notifications. */
  projectNotifications(
    timeline: readonly TimelineEventSnapshot[],
    followUps: readonly PublicReportFollowUp[] = [],
  ): PublicReportNotificationDto[] {
    return this.project(timeline, followUps)
      .map((event) => ({
        id: `public-notification-${event.eventCode}-${event.sequenceNo}`,
        type: event.eventCode,
        title: event.title,
        message: event.description ?? '',
        occurredAt: event.occurredAt,
        reason: event.publicReason,
      }))
      .sort(
        (left, right) => right.occurredAt.localeCompare(
          left.occurredAt,
        ),
      );
  }
}

/** Builds the media URL shown in the public tracking response. */
function mediaUrl(
  mediaId: string,
  variant: 'thumb' | 'full',
): string {
  return `${publicMediaPath}/${encodeURIComponent(mediaId)}?variant=${variant}`;
}

/** Resolves public media for public tracking. */
function publicMedia(mediaId: string): PublicWorkMediaDto {
  return {
    mediaId,
    thumbnailUrl: mediaUrl(mediaId, 'thumb'),
    viewUrl: mediaUrl(mediaId, 'full'),
  };
}

/** Builds the work review details shown by public tracking. */
function reviewProjection(submission: WorkSubmission): PublicWorkReviewDto {
  const review = submission.toDto().review;
  if (!review)
    return {
      status: 'PENDING',
      label: 'Menunggu verifikasi',
      note: null,
      reviewedAt: null,
    };
  if (review.decision === 'REQUEST_REPAIR') {
    return {
      status: 'REVISION_REQUESTED',
      label: 'Perbaikan diminta',
      note: safePublicText(review.note),
      reviewedAt: review.reviewedAt,
    };
  }
  return {
    status: 'APPROVED',
    label: 'Disetujui',
    note: safePublicText(review.note),
    reviewedAt: review.reviewedAt,
  };
}

export class PublicWorkDocumentationProjectionPolicy {
  /**
   * Builds a projection for public work documentation projection policy
   * data for the caller.
   */
  project(
    submissions: readonly WorkSubmission[],
  ): PublicWorkDocumentationDto[] {
    return [...submissions]
      .sort((left, right) => right.version - left.version)
      .map((submission) => {
        const dto = submission.toDto();
        const media: Record<
          'before' | 'process' | 'after',
          PublicWorkMediaDto[]
        > =
          {
            before: [],
            process: [],
            after: [],
          };
        const phaseKey: Record<
          WorkEvidencePhase,
          'before' | 'process' | 'after'
        > =
          {
            BEFORE: 'before',
            PROCESS: 'process',
            AFTER: 'after',
          };
        [...dto.media]
          .sort(
            (left, right) =>
              left.sortOrder - right.sortOrder ||
              left.mediaId.localeCompare(right.mediaId),
          )
          .forEach((item) =>
            media[phaseKey[item.phase]].push(
              publicMedia(item.mediaId),
            ),
          );

        return {
          version: dto.version,
          submittedAt: dto.submittedAt,
          resultNote: safePublicText(dto.resultNote),
          review: reviewProjection(submission),
          media,
        };
      });
  }
}

export class GetPublicTrackingReportDetailService {
  /**
   * Initializes the dependencies and starting state for get public tracking
   * report detail.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly timelinePolicy = new PublicTimelineProjectionPolicy(),
    private readonly documentationPolicy =
      new PublicWorkDocumentationProjectionPolicy(),
    private readonly milestonePolicy = new PublicMilestoneProjectionPolicy(),
    private readonly dynamicAssignments?: DynamicAssignmentService,
  ) {}

  /** Executes get public tracking report detail data for the caller. */
  async execute(reportId: string): Promise<PublicReportDto> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      const followUps =
        await transaction.publicFollowUps.findByReportId(reportId);
      const timeline = await transaction.timeline.findByReportId(reportId);
      const submissions =
        await transaction.workSubmissions.findByReportId(reportId);
      const feedbacks =
        await transaction.publicFeedback.findByReportId(reportId);
      const publicReport = report.toPublicDto();
      const snapshot = report.toSnapshot();
      const duplicateTarget = snapshot.duplicateOf
        ? await transaction.reports.findById(
          snapshot.duplicateOf.reportId,
        )
        : null;
      const approvedSubmissions = submissions
        .filter(
          (submission) => submission.toDto().review?.decision === 'APPROVE',
        )
        .sort(
          (
            left,
            right,
          ) => right.toDto().version - left.toDto().version,
        );
      const latestApproved = approvedSubmissions[0];
      const initialMedia = snapshot.mediaIds.map((mediaId) =>
        publicReportMedia(mediaId, 'INITIAL_REPORT'),
      );
      const dynamicEvidence =
        this.dynamicAssignments?.publicWorkDocumentation(reportId) ??
          [];
      const legacyFinalMedia =
        snapshot.status === 'SELESAI' && latestApproved
          ? latestApproved
              .toDto()
              .media.filter((media) => media.phase === 'AFTER')
              .sort(
                (left, right) =>
                  left.sortOrder - right.sortOrder ||
                  left.mediaId.localeCompare(right.mediaId),
              )
              .map(
                (media) => publicReportMedia(
                  media.mediaId,
                  'FINAL_REPAIR',
                ),
              )
          : [];
      const dynamicFinalMedia =
        snapshot.status === 'SELESAI'
          ? dynamicEvidence
              .filter((evidence) => evidence.decision === 'APPROVE')
              .flatMap((evidence) =>
                evidence.media.after.map((mediaId) =>
                  publicReportMedia(mediaId, 'FINAL_REPAIR'),
                ),
              )
          : [];
      const finalRepairMedia = [
        ...new Map(
          [...legacyFinalMedia, ...dynamicFinalMedia].map((media) => [
            media.mediaId,
            media,
          ]),
        ).values(),
      ];
      const dynamicDocumentation = dynamicEvidence.map((
        evidence,
        index,
      ) =>
        dynamicDocumentationProjection(evidence, index + 1),
      );
      const feedbackState = feedbackStateForTracking(
        report,
        submissions,
        feedbacks,
      );
      return {
        ...publicReport,
        ...(duplicateTarget && snapshot.duplicateOf
          ? {
              duplicateReference: {
                reportNumber: duplicateTarget.reportNumber,
                status: duplicateTarget.status,
                updatedAt: duplicateTarget.toSnapshot().updatedAt,
                reason:
                  safePublicText(snapshot.duplicateOf.reason) ??
                  'Laporan yang sama ditangani pada laporan utama.',
              },
            }
          : {}),
        description:
          safePublicText(
            publicReport.description,
          ) ?? 'Deskripsi laporan tersedia.',
        followUps: followUps.map((followUp) => {
          const publicFollowUp = followUp.toPublicDto();
          return {
            ...publicFollowUp,
            note:
              safePublicText(publicFollowUp.note) ??
              'Tindak lanjut telah diajukan.',
          };
        }),
        milestones: this.milestonePolicy.project(
          snapshot.createdAt,
          snapshot.status,
          timeline,
        ),
        notifications: this.timelinePolicy.projectNotifications(
          timeline,
          followUps,
        ),
        initialMedia,
        finalRepairMedia,
        exceptions:
          duplicateTarget && snapshot.duplicateOf
            ? [
                {
                  type: 'DITOLAK',
                  label: 'Laporan ditautkan ke laporan utama',
                  reason:
                    `${safePublicText(
                      snapshot.duplicateOf.reason,
                    ) ?? 'Laporan yang sama.'}` +
                    ' Penanganan ' +
                    `${duplicateTarget.reportNumber}` +
                    ': ' +
                    `${duplicateTarget.status.replaceAll('_', ' ')}` +
                    '.',
                },
              ]
            : exceptionProjection(
                snapshot.status,
                snapshot.rejectionReason,
                timeline,
              ),
        // Legacy browser consumers must not receive the old unrestricted
        // projections.
        timeline: [],
        workDocumentation: dynamicDocumentation,
        feedback: feedbackState.feedback,
        feedbackEligibility: feedbackState.eligibility,
      };
    });
  }

  /** Returns public media phase. */
  async getPublicMediaPhase(
    reportId: string,
    mediaId: string,
  ): Promise<WorkEvidencePhase | null> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      const submissions =
        await transaction.workSubmissions.findByReportId(reportId);
      for (const submission of submissions) {
        const match = submission
          .toDto()
          .media.find((media) => media.mediaId === mediaId);
        if (match) return match.phase;
      }
      return null;
    });
  }

  /** Returns public media access. */
  async getPublicMediaAccess(
    reportId: string,
    mediaId: string,
  ): Promise<'INITIAL_REPORT' | 'FINAL_REPAIR' | null> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      const snapshot = report.toSnapshot();
      if (snapshot.mediaIds.includes(mediaId))
        return 'INITIAL_REPORT';
      if (snapshot.status !== 'SELESAI') return null;
      const submissions =
        await transaction.workSubmissions.findByReportId(reportId);
      const approved = submissions
        .filter(
          (submission) => submission.toDto().review?.decision === 'APPROVE',
        )
        .sort(
          (
            left,
            right,
          ) => right.toDto().version - left.toDto().version,
        )[0];
      if (
        approved
          ?.toDto()
          .media.some(
            (media) => media.mediaId === mediaId &&
              media.phase === 'AFTER',
          )
      )
        return 'FINAL_REPAIR';
      return this.dynamicAssignments?.publicMediaAccess(
        reportId,
        mediaId,
      ) ?? null;
    });
  }
}

/** Selects dynamic work documentation that public tracking may display. */
function dynamicDocumentationProjection(
  evidence: PublicDynamicWorkEvidence,
  version: number,
): PublicWorkDocumentationDto {
  const review: PublicWorkReviewDto =
    evidence.decision === 'APPROVE'
      ? {
          status: 'APPROVED',
          label: 'Disetujui',
          note: safePublicText(evidence.note),
          reviewedAt: evidence.reviewedAt,
        }
      : evidence.decision === 'REQUEST_REPAIR'
        ? {
            status: 'REVISION_REQUESTED',
            label: 'Perbaikan diminta',
            note: safePublicText(evidence.note),
            reviewedAt: evidence.reviewedAt,
          }
        : {
            status: 'PENDING',
            label: 'Menunggu verifikasi',
            note: null,
            reviewedAt: null,
          };
  return {
    version,
    submittedAt: evidence.submittedAt,
    resultNote: safePublicText(
      `Dokumentasi penanganan ${
        evidence.agencyName
      } bidang ${
        evidence.divisionId
      }.`,
    ),
    review,
    media: {
      before: evidence.media.before.map(publicMedia),
      process: evidence.media.process.map(publicMedia),
      after: evidence.media.after.map(publicMedia),
    },
  };
}
