import {
  Controller,
  Get,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  AdminReportService,
  type AdminMapQuery,
} from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  ForbiddenError,
  ReportPriority,
  ReportStatus,
  type ReportPriority as ReportPriorityValue,
  type ReportStatus as ReportStatusValue,
  ValidationError,
} from '@sipfas/shared-types';
import { internalActor } from './admin-auth.js';

/** Validates a required number value. */
function requiredNumber(
  value: string | undefined,
  field: string,
): number {
  const number = Number(value);
  if (value === undefined || !Number.isFinite(number))
    throw new ValidationError(`Parameter ${field} tidak valid.`);
  return number;
}

/** Reads a string value when one is supplied. */
function optionalString(
  value: string | undefined,
  field: string,
): string | undefined {
  if (value === undefined || !value.trim()) return undefined;
  if (value.length > 100) throw new ValidationError(
    `Parameter ${field} terlalu panjang.`,
  );
  return value.trim();
}

/** Maps query. */
function mapQuery(
  query: Record<string, string | undefined>,
): AdminMapQuery {
  const status =
    query.status === undefined
      ? undefined
      : Object.values(ReportStatus).includes(
        query.status as ReportStatusValue,
      )
        ? (query.status as ReportStatusValue)
        : undefined;
  const priority =
    query.priority === undefined
      ? undefined
      : Object.values(ReportPriority).includes(
        query.priority as ReportPriorityValue,
      )
        ? (query.priority as ReportPriorityValue)
        : undefined;
  if (query.status !== undefined && !status)
    throw new ValidationError('Filter status laporan tidak valid.');
  if (query.priority !== undefined && !priority)
    throw new ValidationError(
      'Filter prioritas laporan tidak valid.',
    );
  const overdue =
    query.overdue === undefined
      ? undefined
      : query.overdue === 'true' || query.overdue === '1'
        ? true
        : query.overdue === 'false' || query.overdue === '0'
          ? false
          : undefined;
  if (query.overdue !== undefined && overdue === undefined)
    throw new ValidationError('Filter overdue tidak valid.');
  const departmentId = optionalString(
    query.departmentId,
    'departmentId',
  );
  const categoryId = optionalString(query.categoryId, 'categoryId');
  return {
    west: requiredNumber(query.west, 'west'),
    south: requiredNumber(query.south, 'south'),
    east: requiredNumber(query.east, 'east'),
    north: requiredNumber(query.north, 'north'),
    zoom: requiredNumber(query.zoom, 'zoom'),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(overdue === undefined ? {} : { overdue }),
  };
}

@Controller()
export class InternalMapController {
  /** Provides the services used by the internal map endpoints. */
  constructor(
    private readonly reports: AdminReportService,
    private readonly identity: AdminSessionService,
  ) {}

  /** Returns admin information for the internal map endpoint. */
  @Get('admin/map/reports')
  admin(
    @Req() request: Request,
    @Query() query: Record<string, string | undefined>,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'ADMIN') throw new ForbiddenError();
    return this.reports.mapForRole(actor, mapQuery(query));
  }

  /** Returns supervisor information for the internal map endpoint. */
  @Get('supervisor/map/reports')
  supervisor(
    @Req() request: Request,
    @Query() query: Record<string, string | undefined>,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'SUPERVISOR') throw new ForbiddenError();
    return this.reports.mapForRole(actor, mapQuery(query));
  }

  /** Returns officer information for the internal map endpoint. */
  @Get('officer/map/tasks')
  officer(
    @Req() request: Request,
    @Query() query: Record<string, string | undefined>,
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'OFFICER') throw new ForbiddenError();
    return this.reports.mapForRole(actor, mapQuery(query));
  }
}
