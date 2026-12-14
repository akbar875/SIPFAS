import {
  Controller,
  Get,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  AdminReportService,
  ReportWorkflowService,
  type AdminReportsQuery,
} from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  ForbiddenError,
  ReportStatus,
  type ReportStatus as ReportStatusValue,
  ValidationError,
} from '@sipfas/shared-types';
import { internalActor } from './admin-auth.js';

/** Validates positive number input used by role reports. */
function positiveNumber(
  value: string | undefined,
  fallback: number,
) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new ValidationError('Parameter halaman tidak valid.');
  return parsed;
}

/** Validates query for input used by role reports. */
function queryFor(
  request: Request,
  identity: AdminSessionService,
  page: string | undefined,
  pageSize: string | undefined,
  search: string | undefined,
  status: string | undefined,
): AdminReportsQuery {
  const actor = internalActor(request, identity);
  if (actor.role === 'ADMIN') throw new ForbiddenError();
  const selectedStatus =
    status === undefined
      ? undefined
      : Object.values(ReportStatus).includes(
        status as ReportStatusValue,
      )
        ? (status as ReportStatusValue)
        : undefined;
  if (status !== undefined && !selectedStatus)
    throw new ValidationError('Filter status laporan tidak valid.');
  return {
    page: positiveNumber(page, 1),
    pageSize: positiveNumber(pageSize, 20),
    ...(search ? { search } : {}),
    ...(selectedStatus ? { status: selectedStatus } : {}),
  };
}

@Controller()
export class RoleReportsController {
  /** Provides the services used by the role reports endpoints. */
  constructor(
    private readonly reports: AdminReportService,
    private readonly workflow: ReportWorkflowService,
    private readonly identity: AdminSessionService,
  ) {}

  /** Returns supervisor information for the role reports endpoint. */
  @Get('supervisor/reports')
  supervisor(
    @Req() request: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'SUPERVISOR') throw new ForbiddenError();
    return this.reports.listForRole(
      actor,
      queryFor(
        request,
        this.identity,
        page,
        pageSize,
        search,
        status,
      ),
    );
  }

  /** Returns officer information for the role reports endpoint. */
  @Get('officer/tasks')
  officer(
    @Req() request: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'OFFICER') throw new ForbiddenError();
    return this.reports.listForRole(
      actor,
      queryFor(
        request,
        this.identity,
        page,
        pageSize,
        search,
        status,
      ),
    );
  }

  /**
   * Returns supervisor detail information for the role reports endpoint.
   */
  @Get('supervisor/reports/:reportId')
  supervisorDetail(
    @Req() request: Request,
    @Param('reportId') reportId: string,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'SUPERVISOR') throw new ForbiddenError();
    return this.workflow.supervisorDetail(actor, reportId);
  }

  /** Returns supervisor recap information for the role reports endpoint. */
  @Get('supervisor/recap')
  supervisorRecap(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'SUPERVISOR') throw new ForbiddenError();
    return this.reports.recap(actor);
  }

  /** Returns officer detail information for the role reports endpoint. */
  @Get('officer/tasks/:reportId')
  officerDetail(
    @Req() request: Request,
    @Param('reportId') reportId: string,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'OFFICER') throw new ForbiddenError();
    return this.workflow.officerDetail(actor, reportId);
  }
}
