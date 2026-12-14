import { EventType } from '@sipfas/event-contracts';
import {
  DomainError,
  ForbiddenError,
  NotFoundError,
  type ActorContext,
  type OfficerTaskDetailDto,
  type SupervisorReportDetailDto,
  type WorkSubmissionMediaDto,
} from '@sipfas/shared-types';
import type { Report } from '../domain/report.js';
import { WorkSubmission } from '../domain/report-workflow.js';
import type {
  Clock,
  IdGenerator,
  ReportTransaction,
  ReportUnitOfWork,
} from './ports.js';
import type {
  PublicFeedbackService,
} from './public-feedback.service.js';

export interface SubmitWorkInput {
  resultNote: string;
  media: WorkSubmissionMediaDto[];
  idempotencyKey: string;
}

export interface ReviewWorkInput {
  decision: 'APPROVE' | 'REQUEST_REPAIR';
  note?: string | null;
  idempotencyKey: string;
}

const timelineLabels = {
  FIELD_INSPECTION_STARTED: 'Pemeriksaan dimulai',
  HANDLING_STARTED: 'Penanganan dimulai',
  WORK_RESULT_SUBMITTED: 'Hasil pekerjaan dikirim',
  WORK_RESULT_RESUBMITTED: 'Hasil perbaikan dikirim',
  WORK_REPAIR_REQUESTED: 'Perbaikan diminta',
  WORK_RESULT_APPROVED: 'Pekerjaan selesai',
} as const;

export class ReportWorkflowService {
  /**
   * Initializes the dependencies and starting state for report workflow.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly feedback?: PublicFeedbackService,
    private readonly hasAdditionalReadScope?: (
      actor: ActorContext,
      reportId: string,
    ) => boolean,
  ) {}

  /** Validates reopen input used by report workflow. */
  async reopen(
    actor: ActorContext,
    reportId: string,
    reason: string | null = null,
  ): Promise<SupervisorReportDetailDto> {
    assertRole(actor, 'SUPERVISOR');
    return this.unitOfWork.execute(async (transaction) => {
      const report = await findReport(transaction, reportId);
      assertScope(actor, report);
      if (report.status !== 'MENUNGGU_EVALUASI')
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Laporan belum berada pada tahap evaluasi untuk dibuka kembali.',
        );
      const now = this.clock.now();
      const previousState = report.status;
      report.transition(
        actor.role,
        'DIBUKA_KEMBALI',
        now,
      );
      await transaction.reports.save(report);
      if (this.feedback)
        await this.feedback.invalidateForReopenInTransaction(
          transaction,
          report.id,
          actor.requestId,
        );
      await transaction.timeline.append({
        eventId: this.ids.next(),
        reportId: report.id,
        sequenceNo: await transaction.timeline.nextSequence(report.id),
        type: 'REPORT_REOPENED',
        label: 'Laporan dibuka kembali',
        note: reason?.trim() || null,
        occurredAt: now,
      });
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: actor.subject,
        actorRole: actor.role,
        action: 'REPORT_REOPENED',
        resourceType: 'REPORT',
        resourceId: report.id,
        requestId: actor.requestId,
        createdAt: now,
        previousState,
        nextState: report.status,
        result: 'BERHASIL',
        reasonSummary: reason?.trim() || null,
      });
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType: EventType.REPORT_REOPENED,
        occurredAt: now,
        source: 'report-service',
        correlationId: actor.requestId,
        data: {
          reportId: report.id,
          reportNumber: report.reportNumber,
          status: report.status,
        },
      });
      return this.toSupervisorDto(transaction, report);
    });
  }

  /** Validates officer detail input used by report workflow. */
  async officerDetail(
    actor: ActorContext,
    reportId: string,
  ): Promise<OfficerTaskDetailDto> {
    assertRole(actor, 'OFFICER');
    return this.unitOfWork.execute(async (transaction) => {
      const report = await findReport(transaction, reportId);
      try {
        assertOfficerOwnsReport(actor, report);
      } catch (error) {
        if (
          !this.hasAdditionalReadScope?.(actor, report.id)
        ) throw error;
      }
      return this.toOfficerDto(transaction, report);
    });
  }

  /** Validates supervisor detail input used by report workflow. */
  async supervisorDetail(
    actor: ActorContext,
    reportId: string,
  ): Promise<SupervisorReportDetailDto> {
    assertRole(actor, 'SUPERVISOR');
    return this.unitOfWork.execute(async (transaction) => {
      const report = await findReport(transaction, reportId);
      try {
        assertScope(actor, report);
      } catch (error) {
        if (
          !this.hasAdditionalReadScope?.(actor, report.id)
        ) throw error;
      }
      return this.toSupervisorDto(transaction, report);
    });
  }

  /**
   * Pemeriksaan dan penanganan disimpan sebagai dua aksi agar urutan pada
   * video tetap dapat
   * diaudit.
   */
  async startInspection(
    actor: ActorContext,
    reportId: string,
    idempotencyKey: string,
  ): Promise<OfficerTaskDetailDto> {
    return this.officerMutation(
      actor,
      reportId,
      idempotencyKey,
      'FIELD_INSPECTION_STARTED',
      (
        report,
        now,
      ) => report.startInspection(actor.role, now),
    );
  }

  /** Starts handling. */
  async startHandling(
    actor: ActorContext,
    reportId: string,
    idempotencyKey: string,
  ): Promise<OfficerTaskDetailDto> {
    return this.officerMutation(
      actor,
      reportId,
      idempotencyKey,
      'HANDLING_STARTED',
      (report, now) => report.startHandling(actor.role, now),
    );
  }

  /** Submits work. */
  async submitWork(
    actor: ActorContext,
    reportId: string,
    input: SubmitWorkInput,
  ): Promise<OfficerTaskDetailDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(input.idempotencyKey);
    const fingerprint = JSON.stringify({
      reportId,
      resultNote: input.resultNote.trim(),
      media: input.media,
    });
    return this.unitOfWork.execute(async (transaction) => {
      const replay = await transaction.workflowIdempotency.find(
        input.idempotencyKey,
      );
      const report = await findReport(transaction, reportId);
      assertOfficerOwnsReport(actor, report);
      if (replay) {
        assertReplayMatches(
          replay,
          'WORK_RESULT_SUBMITTED',
          reportId,
          fingerprint,
          'WORK_RESULT_RESUBMITTED',
        );
        return this.toOfficerDto(transaction, report);
      }

      const existing =
        await transaction.workSubmissions.findByReportId(reportId);
      const isRevision = report.status === 'PERLU_PERBAIKAN';
      if (report.status !== 'SEDANG_DITANGANI' && !isRevision) {
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Status tugas sudah berubah. Muat ulang detail tugas.',
        );
      }
      const now = this.clock.now();
      const previousState = report.status;
      const submission = WorkSubmission.create({
        submissionId: this.ids.next(),
        reportId,
        assignmentOfficerId: report.assignedOfficerId!,
        submittedBy: actor.subject!,
        version: existing.length + 1,
        resultNote: input.resultNote,
        submittedAt: now,
        supersedesSubmissionId: existing.at(-1)?.id ?? null,
        media: input.media,
      });
      report.submitWork(actor.role, now);
      await transaction.reports.save(report);
      await transaction.workSubmissions.save(submission);
      const action = isRevision
        ? 'WORK_RESULT_RESUBMITTED'
        : 'WORK_RESULT_SUBMITTED';
      await this.recordMutation(
        transaction,
        actor,
        report,
        action,
        previousState,
        now,
        input.idempotencyKey,
        submission.id,
        null,
        fingerprint,
      );
      return this.toOfficerDto(transaction, report);
    });
  }

  /** Validates review work input used by report workflow. */
  async reviewWork(
    actor: ActorContext,
    submissionId: string,
    input: ReviewWorkInput,
  ): Promise<SupervisorReportDetailDto> {
    assertRole(actor, 'SUPERVISOR');
    assertIdempotencyKey(input.idempotencyKey);
    const fingerprint = JSON.stringify({
      submissionId,
      decision: input.decision,
      note: input.note?.trim() || null,
    });
    return this.unitOfWork.execute(async (transaction) => {
      const replay = await transaction.workflowIdempotency.find(
        input.idempotencyKey,
      );
      const submission = await transaction.workSubmissions.findById(
        submissionId,
      );
      if (!submission) throw new NotFoundError(
        'Hasil pekerjaan tidak ditemukan.',
      );
      const report = await findReport(
        transaction,
        submission.reportId,
      );
      assertScope(actor, report);
      if (replay) {
        assertReplayMatches(
          replay,
          input.decision === 'APPROVE'
            ? 'WORK_RESULT_APPROVED'
            : 'WORK_REPAIR_REQUESTED',
          report.id,
          fingerprint,
        );
        return this.toSupervisorDto(transaction, report);
      }
      if (
        report.status !== 'MENUNGGU_VERIFIKASI_HASIL' ||
          submission.reviewed
      ) {
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Hasil pekerjaan sudah ditinjau atau status laporan berubah.',
        );
      }
      const submissions = await transaction.workSubmissions.findByReportId(
        report.id,
      );
      if (submissions.at(-1)?.id !== submission.id) {
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Hanya versi hasil terbaru yang dapat ditinjau.',
        );
      }
      const now = this.clock.now();
      const previousState = report.status;
      submission.review(
        input.decision,
        input.note ?? null,
        now,
      );
      const action =
        input.decision === 'APPROVE'
          ? 'WORK_RESULT_APPROVED'
          : 'WORK_REPAIR_REQUESTED';
      if (input.decision === 'APPROVE') report.approveWork(
        actor.role,
        now,
      );
      else report.requestRepair(actor.role, now);
      await transaction.reports.save(report);
      await transaction.workSubmissions.save(submission);
      await this.recordMutation(
        transaction,
        actor,
        report,
        action,
        previousState,
        now,
        input.idempotencyKey,
        submission.id,
        input.note ?? null,
        fingerprint,
      );
      return this.toSupervisorDto(transaction, report);
    });
  }

  /** Resolves officer mutation for report workflow. */
  private async officerMutation(
    actor: ActorContext,
    reportId: string,
    idempotencyKey: string,
    action: 'FIELD_INSPECTION_STARTED' | 'HANDLING_STARTED',
    change: (report: Report, now: string) => void,
  ): Promise<OfficerTaskDetailDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    return this.unitOfWork.execute(async (transaction) => {
      const replay = await transaction.workflowIdempotency.find(
        idempotencyKey,
      );
      const report = await findReport(transaction, reportId);
      assertOfficerOwnsReport(actor, report);
      if (replay) {
        assertReplayMatches(
          replay,
          action,
          reportId,
          action,
        );
        return this.toOfficerDto(transaction, report);
      }
      const now = this.clock.now();
      const previousState = report.status;
      change(report, now);
      await transaction.reports.save(report);
      await this.recordMutation(
        transaction,
        actor,
        report,
        action,
        previousState,
        now,
        idempotencyKey,
        report.id,
        null,
        action,
      );
      return this.toOfficerDto(transaction, report);
    });
  }

  /** Records mutation. */
  private async recordMutation(
    transaction: ReportTransaction,
    actor: ActorContext,
    report: Report,
    action: keyof typeof timelineLabels,
    previousState: string,
    now: string,
    idempotencyKey: string,
    resultId: string,
    note: string | null = null,
    fingerprint: string = action,
  ): Promise<void> {
    const eventId = this.ids.next();
    await transaction.timeline.append({
      eventId,
      reportId: report.id,
      sequenceNo: await transaction.timeline.nextSequence(report.id),
      type: action,
      label: timelineLabels[action],
      note,
      occurredAt: now,
    });
    await transaction.audit.append({
      eventId: this.ids.next(),
      actorId: actor.subject,
      actorRole: actor.role,
      action,
      resourceType: 'REPORT',
      resourceId: report.id,
      requestId: actor.requestId,
      createdAt: now,
      previousState,
      nextState: report.status,
      result: auditResult(action),
      reasonSummary: note,
    });
    await transaction.outbox.append({
      eventId: this.ids.next(),
      eventType: eventTypeFor(action),
      occurredAt: now,
      source: 'report-service',
      correlationId: actor.requestId,
      data: {
        reportId: report.id,
        reportNumber: report.reportNumber,
        status: report.status,
        notificationEventId: eventId,
        departmentId: report.departmentId,
        assignedOfficerId: report.assignedOfficerId,
      },
    });
    await transaction.workflowIdempotency.save({
      key: idempotencyKey,
      action,
      resourceId: report.id,
      resultId,
      fingerprint,
    });
  }

  /** Converts the input to officer DTO. */
  private async toOfficerDto(
    transaction: ReportTransaction,
    report: Report,
  ): Promise<OfficerTaskDetailDto> {
    const snapshot = report.toSnapshot();
    const timeline = await transaction.timeline.findByReportId(report.id);
    const submissions =
      await transaction.workSubmissions.findByReportId(report.id);
    return {
      ...report.toAdminSummaryDto(),
      description: snapshot.description,
      locationDetail: snapshot.locationDetail,
      mediaIds: [...snapshot.mediaIds],
      assignedAt: snapshot.assignedAt,
      targetCompletionAt: snapshot.targetCompletionAt,
      instructionNote: snapshot.instructionNote,
      timeline: timeline.map(
        ({ reportId: _reportId, ...event }) => event,
      ),
      workSubmissions: submissions.map(
        (submission) => submission.toDto(),
      ),
    };
  }

  /** Converts the input to supervisor DTO. */
  private async toSupervisorDto(
    transaction: ReportTransaction,
    report: Report,
  ): Promise<SupervisorReportDetailDto> {
    const dto = await this.toOfficerDto(transaction, report);
    return {
      ...dto,
      completedAt: report.toSnapshot().completedAt,
    };
  }
}

/** Rejects values that fail the role check. */
function assertRole(
  actor: ActorContext,
  role: 'OFFICER' | 'SUPERVISOR',
): void {
  if (!actor.authenticated || actor.role !== role)
    throw new ForbiddenError(
      'Role tidak diizinkan untuk tindakan ini.',
    );
}

/** Rejects values that fail the officer owns report check. */
function assertOfficerOwnsReport(
  actor: ActorContext,
  report: Report,
): void {
  // Ownership berasal dari assignment tersimpan, bukan officer id yang
  // dapat dimanipulasi di
  // body.
  if (!actor.subject || report.assignedOfficerId !== actor.subject)
    throw new ForbiddenError(
      'Tugas tidak ditugaskan kepada petugas ini.',
    );
  assertScope(actor, report);
}

/** Rejects values that fail the scope check. */
function assertScope(
  actor: ActorContext,
  report: Report,
): void {
  if (actor.scope === 'GLOBAL') return;
  if (!actor.scope || report.departmentId !== actor.scope)
    throw new ForbiddenError('Laporan berada di luar scope actor.');
}

/** Rejects values that fail the idempotency key check. */
function assertIdempotencyKey(key: string): void {
  if (!key.trim() || key.length > 100)
    throw new DomainError(
      'VALIDATION_ERROR',
      'Idempotency-Key wajib diisi dan maksimal 100 karakter.',
    );
}

/** Looks up report. */
async function findReport(
  transaction: ReportTransaction,
  reportId: string,
): Promise<Report> {
  const report = await transaction.reports.findById(reportId);
  if (!report)
    throw new NotFoundError('Laporan tidak ditemukan.');
  return report;
}

/** Selects the event type that represents the workflow change. */
function eventTypeFor(action: keyof typeof timelineLabels): string {
  return {
    FIELD_INSPECTION_STARTED: EventType.FIELD_INSPECTION_STARTED,
    HANDLING_STARTED: EventType.HANDLING_STARTED,
    WORK_RESULT_SUBMITTED: EventType.WORK_RESULT_SUBMITTED,
    WORK_RESULT_RESUBMITTED: EventType.WORK_RESULT_RESUBMITTED,
    WORK_REPAIR_REQUESTED: EventType.WORK_REPAIR_REQUESTED,
    WORK_RESULT_APPROVED: EventType.WORK_RESULT_APPROVED,
  }[action];
}

/** Rejects values that fail the replay matches check. */
function assertReplayMatches(
  record: {
    action: string;
    resourceId: string;
    fingerprint: string
  },
  action: string,
  resourceId: string,
  fingerprint: string,
  alternateAction?: string,
): void {
  if (
    record.resourceId !== resourceId ||
    record.fingerprint !== fingerprint ||
    (record.action !== action && record.action !== alternateAction)
  ) {
    throw new DomainError(
      'STATE_TRANSITION_CONFLICT',
      'Idempotency-Key sudah digunakan untuk aksi lain.',
    );
  }
}

/** Collects the outcome fields needed for the audit log. */
function auditResult(action: string): 'BERHASIL' | 'DITOLAK' {
  return action === 'WORK_REPAIR_REQUESTED' ? 'DITOLAK' : 'BERHASIL';
}
