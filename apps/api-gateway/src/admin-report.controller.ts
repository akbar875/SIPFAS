import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ReportPriority,
  ReportStatus,
  ValidationError,
  type ReportPriority as ReportPriorityValue,
  type ReportStatus as ReportStatusValue,
} from '@sipfas/shared-types';
import {
  AdminReportService,
  type AdminReportsQuery,
} from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  adminActor,
  readBodyRecord,
  requiredBodyString,
} from './admin-auth.js';
import { WorkflowDirectory } from './workflow-directory.js';
import {
  ReportStatusNotificationConsumer,
  WorkflowNotificationConsumer,
} from '@sipfas/notification-service';

/** Uses the default page when omitted and rejects numbers below one. */
function pageNumber(
  value: string | undefined,
  fallback: number,
): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new ValidationError('Parameter halaman tidak valid.');
  return parsed;
}

/** Validates the supplied report status against the supported values. */
function reportStatus(
  value: string | undefined,
): ReportStatusValue | undefined {
  if (value === undefined) return undefined;
  if (
    !Object.values(ReportStatus).includes(value as ReportStatusValue)
  ) {
    throw new ValidationError('Filter status laporan tidak valid.');
  }
  return value as ReportStatusValue;
}

/** Rejects priorities outside the supported report-priority values. */
function priority(value: unknown): ReportPriorityValue {
  if (
    typeof value !== 'string' ||
    !Object.values(ReportPriority).includes(
      value as ReportPriorityValue,
    )
  ) {
    throw new ValidationError('Priority laporan tidak valid.');
  }
  return value as ReportPriorityValue;
}

@Controller('admin')
export class AdminReportController {
  /** Provides the services used by the admin report endpoints. */
  constructor(
    private readonly reports: AdminReportService,
    private readonly identity: AdminSessionService,
    private readonly directory: WorkflowDirectory,
    private readonly statusNotifications: ReportStatusNotificationConsumer,
    private readonly notifications: WorkflowNotificationConsumer,
  ) {}

  /** Loads the report dashboard for the authenticated administrator. */
  @Get('dashboard')
  dashboard(@Req() request: Request) {
    return this.reports.dashboard(
      adminActor(request, this.identity),
    );
  }

  /**
   * Lists reports awaiting verification with pagination and optional
   * search.
   */
  @Get('reports/incoming')
  incoming(
    @Req() request: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
  ) {
    const actor = adminActor(request, this.identity);
    const query: AdminReportsQuery = {
      page: pageNumber(page, 1),
      pageSize: pageNumber(pageSize, 20),
      status: 'MENUNGGU_VERIFIKASI',
      ...(search ? { search } : {}),
    };
    return this.reports.list(actor, query);
  }

  /**
   * Lists reports visible to the administrator with optional search and
   * status filters.
   */
  @Get('reports')
  list(
    @Req() request: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    const actor = adminActor(request, this.identity);
    const selectedStatus = reportStatus(status);
    const query: AdminReportsQuery = {
      page: pageNumber(page, 1),
      pageSize: pageNumber(pageSize, 20),
      ...(search ? { search } : {}),
      ...(selectedStatus ? { status: selectedStatus } : {}),
    };
    return this.reports.list(actor, query);
  }

  /** Loads the requested report within the administrator’s access scope. */
  @Get('reports/:reportId')
  detail(
    @Req() request: Request,
    @Param('reportId') reportId: string,
  ) {
    return this.reports.get(
      adminActor(request, this.identity),
      reportId,
    );
  }

  /** Loads the report recap for the authenticated administrator. */
  @Get('recap')
  recap(@Req() request: Request) {
    return this.reports.recap(adminActor(request, this.identity));
  }

  /**
   * Lists departments and active officers available within the
   * administrator’s scope.
   */
  @Get('workflow/options')
  async workflowOptions(@Req() request: Request) {
    const actor = adminActor(request, this.identity);
    const catalog = await this.directory.catalog();
    const departments = catalog.value.departments.filter(
      (item) => actor.scope === 'GLOBAL' || actor.scope === item.id,
    );
    return {
      departments,
      officers: departments.map((department) => ({
        departmentId: department.id,
        items: this.identity.listActiveOfficers(department.id),
      })),
    };
  }

  /**
   * Verifies a report using the required classification fields and records
   * the status change.
   */
  @Post('reports/:reportId/verify')
  async verify(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const result = await this.reports.verify(adminActor(
      request,
      this.identity,
    ), reportId, {
      categoryId: requiredBodyString(body, 'categoryId'),
      priority: priority(body.priority),
      note: typeof body.note === 'string' ? body.note : null,
    });
    const event = result.timeline.at(-1);
    if (event) {
      try {
        await this.statusNotifications.handle({
          eventId: event.eventId,
          reportId,
          reportNumber: result.reportNumber,
          type: 'REPORT_VERIFIED',
          recipientIds: this.identity.dashboardNotificationRecipients(
            result.departmentId,
          ),
          occurredAt: event.occurredAt,
        });
      } catch {
        // Notifikasi dashboard tidak boleh menggagalkan perubahan status
        // laporan.
      }
    }
    return result;
  }

  /**
   * Rejects the report using the submitted reason and records the status
   * change.
   */
  @Post('reports/:reportId/reject')
  reject(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const actor = adminActor(request, this.identity);
    const reason = requiredBodyString(
      readBodyRecord(value),
      'reason',
    );
    return this.reports.reject(
      actor,
      reportId,
      reason,
    );
  }

  /** Associates a duplicate report with the original report. */
  @Post('reports/:reportId/duplicate')
  duplicate(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    return this.reports.linkDuplicate(
      adminActor(request, this.identity),
      reportId,
      requiredBodyString(body, 'targetReportId'),
      requiredBodyString(body, 'reason'),
    );
  }

  /** Requests information. */
  @Post('reports/:reportId/request-info')
  async requestInformation(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const result = await this.reports.requestInformation(
      adminActor(request, this.identity),
      reportId,
      requiredBodyString(readBodyRecord(value), 'note'),
    );
    const event = result.timeline.at(-1);
    if (event) {
      try {
        await this.statusNotifications.handle({
          eventId: event.eventId,
          reportId,
          reportNumber: result.reportNumber,
          type: 'REPORT_INFORMATION_REQUESTED',
          recipientIds: this.identity.dashboardNotificationRecipients(
            result.departmentId,
          ),
          occurredAt: event.occurredAt,
        });
      } catch {
        // Notifikasi dashboard tidak boleh menggagalkan permintaan
        // informasi.
      }
    }
    return result;
  }

  /** Selects the destination for the admin report request. */
  @Put('reports/:reportId/routing')
  async route(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const actor = adminActor(request, this.identity);
    const body = readBodyRecord(value);
    const divisionId =
      body.divisionId === null || body.divisionId === undefined
        ? null
        : requiredBodyString(body, 'divisionId');
    await this.directory.assertRouting(
      requiredBodyString(body, 'departmentId'),
      divisionId ?? '',
    );
    return this.reports.route(actor, reportId, {
      departmentId: requiredBodyString(body, 'departmentId'),
      divisionId,
    });
  }

  /** Sets priority. */
  @Put('reports/:reportId/priority')
  setPriority(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const actor = adminActor(request, this.identity);
    const body = readBodyRecord(value);
    if (typeof body.priority !== 'string')
      throw new ValidationError(
      'Priority wajib diisi.',
    );
    return this.reports.setPriority(
      actor,
      reportId,
      priority(body.priority),
    );
  }

  /**
   * Assigns an officer to the report and passes the result to workflow
   * notifications.
   */
  @Post('reports/:reportId/assign')
  async assign(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const actor = adminActor(request, this.identity);
    const body = readBodyRecord(value);
    const officerId = requiredBodyString(body, 'officerId');
    const report = await this.reports.get(actor, reportId);
    if (
      !report.departmentId ||
      !this.identity
        .listActiveOfficers(report.departmentId)
        .some((officer) => officer.id === officerId)
    )
      throw new ValidationError(
        'Petugas tidak ditemukan atau berada di luar instansi.',
      );
    const assigned = await this.reports.assign(actor, reportId, {
      officerId,
      targetCompletionAt: requiredBodyString(
        body,
        'targetCompletionAt',
      ),
      instructionNote: typeof body.instructionNote === 'string'
        ? body.instructionNote
        : null,
    });
    const event = assigned.timeline.at(-1);
    if (event) {
      try {
        await this.notifications.handle({
          eventId: event.eventId,
          reportId,
          reportNumber: assigned.reportNumber,
          type: 'ASSIGNMENT_CREATED',
          recipientIds: [officerId],
          occurredAt: event.occurredAt,
        });
      } catch {
        // Outbox tetap tersimpan walau delivery notifikasi sementara gagal.
      }
    }
    return assigned;
  }

  /**
   * Changes the current report assignment and passes the result to workflow
   * notifications.
   */
  @Post('reports/:reportId/reassign')
  async reassign(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() value: unknown,
  ) {
    const actor = adminActor(request, this.identity);
    const body = readBodyRecord(value);
    const officerId = requiredBodyString(body, 'officerId');
    const report = await this.reports.get(actor, reportId);
    if (
      !report.departmentId ||
      !this.identity
        .listActiveOfficers(report.departmentId)
        .some((officer) => officer.id === officerId)
    )
      throw new ValidationError(
        'Petugas tidak ditemukan atau berada di luar instansi.',
      );
    return this.reports.reassign(actor, reportId, {
      officerId,
      targetCompletionAt: requiredBodyString(
        body,
        'targetCompletionAt',
      ),
      instructionNote: typeof body.instructionNote === 'string'
        ? body.instructionNote
        : null,
    });
  }
}
