import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AdminReportService } from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import { ForbiddenError } from '@sipfas/shared-types';
import { internalActor } from './admin-auth.js';

@Controller()
export class RoleDashboardController {
  constructor(
    private readonly reports: AdminReportService,
    private readonly identity: AdminSessionService,
  ) {}

  @Get('supervisor/dashboard')
  supervisor(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'SUPERVISOR') throw new ForbiddenError();
    return this.reports.dashboardForRole(actor);
  }

  @Get('officer/dashboard')
  officer(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'OFFICER') throw new ForbiddenError();
    return this.reports.dashboardForRole(actor);
  }
}
