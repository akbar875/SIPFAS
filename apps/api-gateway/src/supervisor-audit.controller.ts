import {
  Controller,
  Get,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  SupervisorAuditService,
  SUPERVISOR_AUDIT_PAGE_SIZES,
  type SupervisorAuditActivitiesQuery,
} from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import { ValidationError } from '@sipfas/shared-types';
import { internalActor } from './admin-auth.js';

/** Validates positive integer input used by supervisor audit. */
function positiveInteger(
  value: string | undefined,
  field: string,
  fallback: number,
): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new ValidationError(`Parameter ${field} tidak valid.`);
  return parsed;
}

/** Validates page size input used by supervisor audit. */
function pageSize(value: string | undefined): number {
  const parsed = positiveInteger(
    value,
    'pageSize',
    20,
  );
  if (
    !SUPERVISOR_AUDIT_PAGE_SIZES.includes(
      parsed as (typeof SUPERVISOR_AUDIT_PAGE_SIZES)[number],
    )
  ) {
    throw new ValidationError('Ukuran halaman audit tidak valid.');
  }
  return parsed;
}

/** Reads an optional query value. */
function optionalQuery(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

@Controller('internal/supervisor/audit-activities')
export class SupervisorAuditController {
  /** Provides the services used by the supervisor audit endpoints. */
  constructor(
    private readonly audit: SupervisorAuditService,
    private readonly identity: AdminSessionService,
  ) {}

  /** Lists supervisor audit through its HTTP endpoint. */
  @Get()
  list(
    @Req() request: Request,
    @Query('page') page?: string,
    @Query('pageSize') selectedPageSize?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('reportNumber') reportNumber?: string,
    @Query('eventCode') eventCode?: string,
    @Query('actorRole') actorRole?: string,
    @Query('result') result?: string,
  ) {
    const normalizedFrom = optionalQuery(from);
    const normalizedTo = optionalQuery(to);
    const normalizedReportNumber = optionalQuery(reportNumber);
    const normalizedEventCode = optionalQuery(eventCode);
    const normalizedActorRole = optionalQuery(actorRole);
    const normalizedResult = optionalQuery(result);
    const query: SupervisorAuditActivitiesQuery = {
      page: positiveInteger(page, 'page', 1),
      pageSize: pageSize(selectedPageSize),
      ...(normalizedFrom ? { from: normalizedFrom } : {}),
      ...(normalizedTo ? { to: normalizedTo } : {}),
      ...(normalizedReportNumber ? {
        reportNumber: normalizedReportNumber,
      } : {}),
      ...(normalizedEventCode ? {
        eventCode: normalizedEventCode,
      } : {}),
      ...(normalizedActorRole ? {
        actorRole: normalizedActorRole,
      } : {}),
      ...(normalizedResult
        ? {
          result:
            normalizedResult as NonNullable<
              SupervisorAuditActivitiesQuery['result']
            >,
        }
        : {}),
    };
    return this.audit.list(
      internalActor(request, this.identity),
      query,
    );
  }
}
