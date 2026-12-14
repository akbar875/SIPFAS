import {
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { DomainError } from '@sipfas/shared-types';
import type {
  NotificationStore,
} from '@sipfas/notification-service';
import { AdminSessionService } from '@sipfas/identity-service';
import { AdminReportService } from '@sipfas/report-service';
import { internalActor } from './admin-auth.js';

@Controller('admin/notifications')
export class AdminNotificationController {
  /** Provides the services used by the admin notification endpoints. */
  constructor(
    @Inject(
      'NOTIFICATION_STORE',
    ) private readonly notifications: NotificationStore,
    private readonly identity: AdminSessionService,
    private readonly reports: AdminReportService,
  ) {}

  /** Lists admin notification through its HTTP endpoint. */
  @Get()
  async list(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    const items = await this.notifications.listForRecipient(
      actor.subject!,
    );
    const allowed = await this.reports.accessibleReportIds(
      actor,
      items.map((item) => item.entityId),
    );
    return {
      items: items.filter((item) => allowed.has(item.entityId)),
    };
  }

  /**
   * Returns unread count information for the admin notification endpoint.
   */
  @Get('unread-count')
  async unreadCount(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    const items = await this.notifications.listForRecipient(
      actor.subject!,
    );
    const unread = items.filter((item) => item.readAt === null);
    const allowed = await this.reports.accessibleReportIds(
      actor,
      unread.map((item) => item.entityId),
    );
    return {
      count: unread.filter(
        (item) => allowed.has(item.entityId),
      ).length,
    };
  }

  /** Marks all read. */
  @Post('read-all')
  async markAllRead(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    await this.notifications.markAllRead(
      actor.subject!,
      new Date().toISOString(),
    );
    return { status: 'ok' as const };
  }

  /** Marks admin notification as read. */
  @Post(':notificationId/read')
  async markRead(
    @Req() request: Request,
    @Param('notificationId') notificationId: string,
  ) {
    const actor = internalActor(request, this.identity);
    if (!notificationId.trim())
      throw new DomainError(
        'VALIDATION_ERROR',
        'Notifikasi tidak valid.',
      );
    await this.notifications.markRead(
      notificationId,
      actor.subject!,
      new Date().toISOString(),
    );
    return { status: 'ok' as const };
  }
}
