import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  AdminReportService,
  type AdminReportsQuery,
} from '@sipfas/report-service';
import {
  ForbiddenError,
  ValidationError,
} from '@sipfas/shared-types';
import {
  internalActor,
  readBodyRecord,
  requiredBodyString,
} from './admin-auth.js';

@Controller('internal')
export class InternalAnalyticsController {
  /** Provides the services used by the internal analytics endpoints. */
  constructor(
    private readonly identity: AdminSessionService,
    private readonly reports: AdminReportService,
  ) {}
  /** Returns escalation information for the internal analytics endpoint. */
  @Get('reports/:reportId/escalation')
  escalation(
    @Req() request: Request,
    @Param('reportId') reportId: string,
  ) {
    return this.reports.escalation(
      internalActor(request, this.identity),
      reportId,
    );
  }
  /** Raises escalation. */
  @Post('reports/:reportId/escalation')
  raiseEscalation(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() input: unknown,
  ) {
    return this.reports.changeEscalation(
      internalActor(request, this.identity),
      reportId,
      requiredBodyString(readBodyRecord(input), 'note'),
      false,
    );
  }
  /** Resolves escalation. */
  @Post('reports/:reportId/escalation/resolve')
  resolveEscalation(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Body() input: unknown,
  ) {
    return this.reports.changeEscalation(
      internalActor(request, this.identity),
      reportId,
      requiredBodyString(readBodyRecord(input), 'note'),
      true,
    );
  }
  /** Lists internal analytics through its HTTP endpoint. */
  @Get('reports')
  list(
    @Req() request: Request,
    @Query() query: Record<string, string>,
  ) {
    const actor = internalActor(request, this.identity);
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 20);
    const filter = query.filter ?? 'all';
    const focus = query.focus;
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100 ||
      ![
        'all',
        'active',
        'done',
        'overdue',
        'incoming',
      ].includes(filter) ||
      (focus && ![
        'high-priority',
        'escalation',
        'verification',
        'history',
      ].includes(focus)) ||
      (query.search?.length ?? 0) > 200
    )
      throw new ValidationError('Filter laporan tidak valid.');
    return this.reports.listForRole(actor, {
      page,
      pageSize,
      order: 'priority-fifo',
      filter: filter as NonNullable<AdminReportsQuery['filter']>,
      ...(focus ? {
        focus: focus as NonNullable<AdminReportsQuery['focus']>,
      } : {}),
      ...(query.search ? { search: query.search } : {}),
    });
  }
  /**
   * Returns performance information for the internal analytics endpoint.
   */
  @Get('performance')
  performance(@Req() request: Request) {
    return this.reports.performance(
      internalActor(request, this.identity),
    );
  }
  /** Returns the recap exposed by the internal analytics endpoint. */
  @Get('recap')
  recap(
    @Req() request: Request,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const actor = internalActor(request, this.identity);
    if (
      !['ADMIN', 'SUPERVISOR'].includes(actor.role)
    ) throw new ForbiddenError();
    /** Returns valid information for the internal analytics endpoint. */
    const valid = (value: string) =>
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value;
    if (
      (from && !valid(from)) || (to && !valid(to)) ||
        (from && to && from > to)
    )
      throw new ValidationError('Rentang tanggal tidak valid.');
    return this.reports.recap(actor, {
      ...(from ? {
        from: new Date(`${from}T00:00:00+07:00`).toISOString(),
      } : {}),
      ...(to
        ? {
          to: new Date(
            Date.parse(`${to}T00:00:00+07:00`) + 86400000,
          ).toISOString(),
        }
        : {}),
    });
  }
}
