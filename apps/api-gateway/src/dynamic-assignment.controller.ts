import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  DynamicAssignmentService,
  type DynamicRouteAgencyInput,
  type FieldAssessmentInput,
} from '@sipfas/report-service';
import {
  WorkflowNotificationConsumer,
} from '@sipfas/notification-service';
import { ValidationError } from '@sipfas/shared-types';
import {
  internalActor,
  readBodyRecord,
  requiredBodyString,
} from './admin-auth.js';
import { WorkflowDirectory } from './workflow-directory.js';
import {
  ValidateAndStoreMediaService,
} from '@sipfas/media-service';

@Controller()
export class DynamicAssignmentController {
  /** Provides the services used by the dynamic assignment endpoints. */
  constructor(
    private readonly assignments: DynamicAssignmentService,
    private readonly identity: AdminSessionService,
    private readonly notifications: WorkflowNotificationConsumer,
    private readonly media: ValidateAndStoreMediaService,
    private readonly directory: WorkflowDirectory = new WorkflowDirectory(),
  ) {}

  /** Handles the multi route action for dynamic assignment requests. */
  @Put('admin/reports/:reportId/multi-routing')
  async multiRoute(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const actor = internalActor(request, this.identity);
    const body = readBodyRecord(value);
    const agencies = readAgencyInputs(body.agencies);
    for (const agency of agencies) {
      await this.directory.assertRouting(
        agency.agencyId,
        agency.divisionId,
      );
      const catalog = await this.directory.catalog();
      agency.agencyName = catalog.value.departments.find(
        (item) => item.id === agency.agencyId,
      )!.name;
    }
    return this.assignments.route(
      actor,
      reportId,
      agencies,
      requiredHeader(key),
    );
  }

  /**
   * Returns workstreams information for the dynamic assignment endpoint.
   */
  @Get('internal/reports/:reportId/workstreams')
  workstreams(
    @Req() request: Request,
    @Param('reportId') reportId: string,
  ) {
    return {
      items: this.assignments.listWorkstreams(
        internalActor(request, this.identity),
        reportId,
      ),
    };
  }

  /** Returns resources information for the dynamic assignment endpoint. */
  @Get('internal/resources')
  resources(
    @Req() request: Request,
    @Query('agencyId') agencyId?: string,
  ) {
    return {
      items: this.assignments.listResources(
        internalActor(request, this.identity),
        agencyId,
      ),
    };
  }

  /**
   * Returns inspection candidates information for the dynamic assignment
   * endpoint.
   */
  @Get(
    'internal/supervisor/workstreams/:workstreamId/inspection-candidates',
  )
  inspectionCandidates(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
  ) {
    return {
      items: this.assignments.inspectionCandidates(
        internalActor(request, this.identity),
        workstreamId,
      ),
    };
  }

  /** Assigns inspection. */
  @Post(
    'internal/supervisor/workstreams/:workstreamId/inspection-assignments',
  )
  async assignInspection(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const result = await this.assignments.assignInspection(
      internalActor(request, this.identity),
      workstreamId,
      readStringArray(body.resourceIds, 'resourceIds'),
      requiredHeader(key),
    );
    await this.notifications
      .handle({
        eventId: `inspection:${result.workstreamId}:${result.updatedAt}`,
        reportId: result.reportId,
        reportNumber: result.reportNumber,
        type: 'INSPECTION_ASSIGNMENT_CREATED',
        recipientIds: result.inspectionAssignments.map(
          (item) => item.userId,
        ),
        occurredAt: result.updatedAt,
      })
      .catch(() => undefined);
    return result;
  }

  /** Starts inspection. */
  @Post(
    'internal/officer/workstreams/:workstreamId/inspection/start',
  )
  startInspection(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.assignments.startInspection(
      internalActor(request, this.identity),
      workstreamId,
      requiredHeader(key),
    );
  }

  /** Submits assessment. */
  @Post(
    'internal/officer/workstreams/:workstreamId/inspection/assessment',
  )
  async submitAssessment(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const result = await this.assignments.submitAssessment(
      internalActor(request, this.identity),
      workstreamId,
      readAssessment(body),
      requiredHeader(key),
    );
    await this.notifications
      .handle({
        eventId: `assessment:${result.workstreamId}:${result.updatedAt}`,
        reportId: result.reportId,
        reportNumber: result.reportNumber,
        type: 'FIELD_ASSESSMENT_SUBMITTED',
        recipientIds: this.identity.supervisorNotificationRecipients(
          result.agencyId,
        ),
        occurredAt: result.updatedAt,
      })
      .catch(() => undefined);
    return result;
  }

  /**
   * Returns crew recommendations information for the dynamic assignment
   * endpoint.
   */
  @Get(
    'internal/supervisor/workstreams/:workstreamId/crew-recommendations',
  )
  crewRecommendations(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
  ) {
    return this.assignments.crewRecommendation(
      internalActor(request, this.identity),
      workstreamId,
    );
  }

  /** Forms crew. */
  @Post('internal/supervisor/workstreams/:workstreamId/repair-crews')
  async formCrew(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const result = await this.assignments.formCrew(
      internalActor(request, this.identity),
      workstreamId,
      {
        resourceIds: readStringArray(
          body.resourceIds,
          'resourceIds',
        ),
        picResourceId: requiredBodyString(body, 'picResourceId'),
        instructionNote: optionalString(body.instructionNote),
        underStaffingReason: optionalString(
          body.underStaffingReason,
        ),
      },
      requiredHeader(key),
    );
    await this.notifications
      .handle({
        eventId: `crew:${result.workstreamId}:${result.updatedAt}`,
        reportId: result.reportId,
        reportNumber: result.reportNumber,
        type: 'REPAIR_CREW_ASSIGNED',
        recipientIds: result.crew?.members.map(
          (item) => item.userId,
        ) ?? [],
        occurredAt: result.updatedAt,
      })
      .catch(() => undefined);
    return result;
  }

  /** Updates members. */
  @Patch('internal/supervisor/repair-crews/:crewId/members')
  updateMembers(
    @Req() request: Request,
    @Param('crewId') crewId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    return this.assignments.updateMembers(
      internalActor(request, this.identity),
      crewId,
      readStringArray(body.resourceIds, 'resourceIds'),
      optionalString(body.reason),
      requiredHeader(key),
    );
  }

  /** Changes PIC. */
  @Patch('internal/supervisor/repair-crews/:crewId/pic')
  changePic(
    @Req() request: Request,
    @Param('crewId') crewId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    return this.assignments.changePic(
      internalActor(request, this.identity),
      crewId,
      requiredBodyString(readBodyRecord(value), 'resourceId'),
      requiredHeader(key),
    );
  }

  /** Acknowledges dynamic assignment through its HTTP endpoint. */
  @Post('internal/officer/repair-crews/:crewId/acknowledge')
  acknowledge(
    @Req() request: Request,
    @Param('crewId') crewId: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.assignments.acknowledge(
      internalActor(request, this.identity),
      crewId,
      requiredHeader(key),
    );
  }

  /** Starts participation. */
  @Post('internal/officer/repair-crews/:crewId/participation/start')
  startParticipation(
    @Req() request: Request,
    @Param('crewId') crewId: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.assignments.startParticipation(
      internalActor(request, this.identity),
      crewId,
      requiredHeader(key),
    );
  }

  /** Completes participation. */
  @Post(
    'internal/officer/repair-crews/:crewId/participation/complete',
  )
  completeParticipation(
    @Req() request: Request,
    @Param('crewId') crewId: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.assignments.completeParticipation(
      internalActor(request, this.identity),
      crewId,
      requiredHeader(key),
    );
  }

  /** Handles the unavailable action for dynamic assignment requests. */
  @Post(
    'internal/officer/repair-crews/:crewId/participation/unavailable',
  )
  unavailable(
    @Req() request: Request,
    @Param('crewId') crewId: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.assignments.unavailable(
      internalActor(request, this.identity),
      crewId,
      requiredHeader(key),
    );
  }

  /** Starts work. */
  @Post('internal/officer/workstreams/:workstreamId/work/start')
  startWork(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.assignments.startWork(
      internalActor(request, this.identity),
      workstreamId,
      requiredHeader(key),
    );
  }

  /** Updates process slot. */
  @Put(
    'internal/officer/workstreams/:workstreamId/work/process-slots/:slot',
  )
  async updateProcessSlot(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Param('slot') slot: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const actor = internalActor(request, this.identity);
    const body = readBodyRecord(value);
    const parsedSlot = Number(slot);
    if (
      !Number.isInteger(parsedSlot) || parsedSlot < 1 || parsedSlot > 3
    )
      throw new ValidationError('Process slot tidak valid.');
    const ids = readStringArray(body.mediaIds, 'mediaIds');
    const purpose =
      parsedSlot === 1
        ? 'WORK_BEFORE'
        : parsedSlot === 2 ? 'WORK_PROGRESS' : 'WORK_AFTER';
    const owned = await Promise.all(
      ids.map(
        (id) => this.media.owns(
          id,
          actor.subject!,
          [purpose],
        ),
      ),
    );
    if (owned.some((value) => !value))
      throw new ValidationError(
        'Bukti harus dimiliki petugas aktif dan sesuai tahap pekerjaan.',
      );
    const result = await this.assignments.updateProcessSlot(
      actor,
      workstreamId,
      parsedSlot,
      ids,
      requiredHeader(key),
    );
    await this.media.bindWorkMediaToReport(
      result.reportId,
      ids,
      actor.subject!,
    );
    return result;
  }

  /** Completes work. */
  @Post('internal/officer/workstreams/:workstreamId/work/complete')
  async completeWork(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const result = await this.assignments.completeWork(
      internalActor(request, this.identity),
      workstreamId,
      optionalString(body.lateReason),
      requiredHeader(key),
    );
    await this.notifications
      .handle({
        eventId: `result:${result.workstreamId}:${result.updatedAt}`,
        reportId: result.reportId,
        reportNumber: result.reportNumber,
        type: 'WORK_RESULT_SUBMITTED',
        recipientIds: this.identity.supervisorNotificationRecipients(
          result.agencyId,
        ),
        occurredAt: result.updatedAt,
      })
      .catch(() => undefined);
    return result;
  }

  /** Handles the review action for dynamic assignment requests. */
  @Post('internal/supervisor/workstreams/:workstreamId/review')
  review(
    @Req() request: Request,
    @Param('workstreamId') workstreamId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    if (
      body.decision !== 'APPROVE' && body.decision !== 'REQUEST_REPAIR'
    )
      throw new ValidationError('Keputusan review tidak valid.');
    return this.assignments.review(
      internalActor(request, this.identity),
      workstreamId,
      body.decision,
      optionalString(body.note),
      requiredHeader(key),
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

/** Reads string array. */
function readStringArray(
  value: unknown,
  field: string,
): string[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((item) => typeof item !== 'string' || !item.trim())
  )
    throw new ValidationError(
      `${field} harus berupa daftar string yang tidak kosong.`,
    );
  return value.map((item) => (item as string).trim());
}

/** Reads a string value when one is supplied. */
function optionalString(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new ValidationError(
    'Nilai teks tidak valid.',
  );
  return value.trim() || null;
}

/** Reads assessment. */
function readAssessment(
  body: Record<string, unknown>,
): FieldAssessmentInput {
  if (
    typeof body.requiredHeadcount !== 'number' ||
    typeof body.estimatedDurationMinutes !== 'number'
  )
    throw new ValidationError(
      'Headcount dan estimasi durasi wajib berupa angka.',
    );
  if (
    body.requiredSkills !== undefined && !Array.isArray(
      body.requiredSkills,
    )
  )
    throw new ValidationError('Required skill harus berupa daftar.');
  const requiredSkills = Array.isArray(
    body.requiredSkills,
  ) ? body.requiredSkills : [];
  return {
    requiredHeadcount: body.requiredHeadcount,
    estimatedDurationMinutes: body.estimatedDurationMinutes,
    workZone: optionalString(body.workZone),
    equipmentNote: optionalString(body.equipmentNote),
    requiredSkills: requiredSkills.map((value) => {
      const item = readBodyRecord(value);
      if (
        typeof item.skillId !== 'string' ||
        (item.minimumLevel !== 'QUALIFIED' &&
          item.minimumLevel !== 'EXPERT') ||
        typeof item.requiredCount !== 'number'
      )
        throw new ValidationError('Required skill tidak valid.');
      return {
        skillId: item.skillId.trim(),
        minimumLevel: item.minimumLevel,
        requiredCount: item.requiredCount,
        required: item.required !== false,
      };
    }),
  };
}

/** Reads agency inputs. */
function readAgencyInputs(value: unknown): DynamicRouteAgencyInput[] {
  if (!Array.isArray(value) || value.length === 0)
    throw new ValidationError('Minimal satu Dinas wajib dipilih.');
  return value.map((entry) => {
    const body = readBodyRecord(entry);
    return {
      agencyId: requiredBodyString(body, 'agencyId'),
      agencyName: requiredBodyString(body, 'agencyName'),
      divisionId: requiredBodyString(body, 'divisionId'),
    };
  });
}
