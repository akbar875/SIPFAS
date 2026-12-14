import {
  Body,
  Controller,
  Headers,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import { ReportWorkflowService } from '@sipfas/report-service';
import {
  ValidationError,
  WorkEvidencePhase,
  type WorkSubmissionMediaDto,
} from '@sipfas/shared-types';
import {
  ValidateAndStoreMediaService,
  type MediaPurpose,
} from '@sipfas/media-service';
import {
  WorkflowNotificationConsumer,
} from '@sipfas/notification-service';
import {
  internalActor,
  readBodyRecord,
  requiredBodyString,
} from './admin-auth.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';

@Controller()
export class ReportWorkflowController {
  /** Provides the services used by the report workflow endpoints. */
  constructor(
    private readonly workflow: ReportWorkflowService,
    private readonly identity: AdminSessionService,
    private readonly media: ValidateAndStoreMediaService,
    private readonly notifications: WorkflowNotificationConsumer,
    private readonly metrics: ObservabilityMetrics,
  ) {}

  /** Starts inspection. */
  @Post('officer/tasks/:reportId/start-inspection')
  startInspection(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.workflow.startInspection(
      internalActor(request, this.identity),
      reportId,
      requiredHeader(key),
    );
  }

  /** Starts handling. */
  @Post('officer/tasks/:reportId/start-handling')
  startHandling(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.workflow.startHandling(
      internalActor(request, this.identity),
      reportId,
      requiredHeader(key),
    );
  }

  /** Submits work. */
  @Post('officer/tasks/:reportId/work-submissions')
  async submitWork(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const actor = internalActor(request, this.identity);
    const media = readMedia(body.media);
    await assertMediaOwnership(
      this.media,
      actor.subject!,
      media,
    );
    const result = await this.workflow.submitWork(actor, reportId, {
      resultNote: requiredBodyString(body, 'resultNote'),
      media,
      idempotencyKey: requiredHeader(key),
    });
    await this.media.bindWorkMediaToReport(
      reportId,
      media.map((item) => item.mediaId),
      actor.subject!,
    );
    const event = result.timeline.at(-1);
    this.metrics.recordWorkflowEvent('work_submission', 'success');
    if (
      event &&
      (event.type === 'WORK_RESULT_SUBMITTED' ||
        event.type === 'WORK_RESULT_RESUBMITTED')
    ) {
      try {
        await this.notifications.handle({
          eventId: event.eventId,
          reportId,
          reportNumber: result.reportNumber,
          type: 'WORK_RESULT_SUBMITTED',
          recipientIds: this.identity.supervisorNotificationRecipients(
            result.departmentId,
          ),
          occurredAt: event.occurredAt,
        });
      } catch {
        // Kegagalan delivery tidak mengulang submission yang sudah commit.
      }
    }
    return result;
  }

  /** Handles the review action for report workflow requests. */
  @Post('supervisor/work-submissions/:submissionId/reviews')
  async review(
    @Req() request: Request,
    @Param('submissionId') submissionId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    if (
      body.decision !== 'APPROVE' && body.decision !== 'REQUEST_REPAIR'
    )
      throw new ValidationError(
        'Keputusan verifikasi hasil tidak valid.',
      );
    const result = await this.workflow.reviewWork(
      internalActor(request, this.identity),
      submissionId,
      {
        decision: body.decision,
        note: typeof body.note === 'string' ? body.note : null,
        idempotencyKey: requiredHeader(key),
      },
    );
    const event = result.timeline.at(-1);
    this.metrics.recordWorkflowEvent('supervisor_review', 'success');
    if (
      event?.type === 'WORK_REPAIR_REQUESTED' &&
        result.assignedOfficerId
    ) {
      try {
        await this.notifications.handle({
          eventId: event.eventId,
          reportId: result.reportId,
          reportNumber: result.reportNumber,
          type: 'WORK_REPAIR_REQUESTED',
          recipientIds: [result.assignedOfficerId],
          occurredAt: event.occurredAt,
        });
      } catch {
        // Outbox dipertahankan untuk retry terpisah.
      }
    }
    return result;
  }

  /** Handles the reopen action for report workflow requests. */
  @Post('supervisor/reports/:reportId/reopen')
  reopen(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    if (
      body.reason !== undefined && body.reason !== null &&
        typeof body.reason !== 'string'
    )
      throw new ValidationError('Alasan reopen tidak valid.');
    return this.workflow.reopen(
      internalActor(request, this.identity),
      reportId,
      (body.reason as string | null | undefined) ?? null,
    );
  }
}

/** Rejects values that fail the media ownership check. */
async function assertMediaOwnership(
  service: ValidateAndStoreMediaService,
  ownerId: string,
  media: readonly WorkSubmissionMediaDto[],
): Promise<void> {
  const purposeByPhase: Record<
    WorkSubmissionMediaDto['phase'],
    MediaPurpose
  > = {
    BEFORE: 'WORK_BEFORE',
    PROCESS: 'WORK_PROGRESS',
    AFTER: 'WORK_AFTER',
  };
  const ownership = await Promise.all(
    media.map(
      (item) => service.owns(
        item.mediaId,
        ownerId,
        [purposeByPhase[item.phase]],
      ),
    ),
  );
  if (ownership.some((owned) => !owned)) {
    throw new ValidationError(
      'Media tidak dimiliki oleh sesi petugas atau fasenya tidak sesuai.',
    );
  }
}

/** Validates a required header value. */
function requiredHeader(value: string | undefined): string {
  if (!value?.trim()) throw new ValidationError(
    'Idempotency-Key wajib dikirim.',
  );
  return value.trim();
}

/** Reads media. */
function readMedia(value: unknown): WorkSubmissionMediaDto[] {
  if (!Array.isArray(value))
    throw new ValidationError(
      'Daftar dokumentasi pekerjaan tidak valid.',
    );
  return value.map((item) => {
    const media = readBodyRecord(item);
    if (typeof media.mediaId !== 'string' || !media.mediaId.trim())
      throw new ValidationError('Media pekerjaan tidak valid.');
    if (
      typeof media.phase !== 'string' ||
      !Object.values(WorkEvidencePhase).includes(
        media.phase as WorkSubmissionMediaDto['phase'],
      )
    )
      throw new ValidationError('Fase media tidak valid.');
    if (typeof media.sortOrder !== 'number')
      throw new ValidationError('Urutan media tidak valid.');
    return {
      mediaId: media.mediaId.trim(),
      phase: media.phase as WorkSubmissionMediaDto['phase'],
      sortOrder: media.sortOrder,
    };
  });
}
