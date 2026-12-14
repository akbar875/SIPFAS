import {
  Controller,
  Get,
  Inject,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import { adminActor } from './admin-auth.js';
import { ForbiddenError } from '@sipfas/shared-types';
import { OperationsStore } from './operations-store.js';

type AuditReader = {
  getAuditEntries():
    | ReadonlyArray<Record<string, unknown>>
    | Promise<ReadonlyArray<Record<string, unknown>>>;
};

@Controller('admin/audit-log')
export class AuditLogController {
  /** Provides the services used by the audit log endpoints. */
  constructor(
    private readonly identity: AdminSessionService,
    @Inject('AUDIT_READER') private readonly audit: AuditReader,
    private readonly operations: OperationsStore = new OperationsStore(),
  ) {}

  /** Lists audit log through its HTTP endpoint. */
  @Get()
  async list(@Req() request: Request) {
    const actor = adminActor(request, this.identity);
    // Raw infrastructure audit is global. Department audit uses the scoped
    // supervisor endpoint.
    if (actor.scope !== 'GLOBAL') throw new ForbiddenError();
    const entries = [
      ...(await this.audit.getAuditEntries()),
      ...(await this.operations.audit()),
    ]
      .sort(
        (a, b) => String(a.createdAt).localeCompare(
          String(b.createdAt),
        ),
      )
      .slice(-1000);
    return {
      items: [...entries].reverse().map((entry) => ({
        eventId: entry.eventId,
        time: entry.createdAt,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        actor: entry.actorRole,
        result: entry.result ?? 'BERHASIL',
        requestId: entry.requestId,
      })),
    };
  }
}
