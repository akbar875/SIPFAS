import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Request } from 'express';
import type {
  AdminSessionService,
} from '@sipfas/identity-service';
import type {
  AdminReportService,
} from '@sipfas/report-service';
import {
  InMemoryNotificationStore,
  type Notification,
} from '@sipfas/notification-service';
import {
  AdminNotificationController,
} from '../src/admin-notification.controller.js';

describe('notification report authorization', () => {
  it(
    'filters legacy notifications and unread counts against current ' +
      'report permissions',
    async () => {
      const store = new InMemoryNotificationStore();
      const base: Notification = {
        id: 'allowed',
        recipientId: 'officer',
        eventId: 'event-1',
        type: 'REPORT_CREATED',
        title: 'Laporan',
        message: 'Pembaruan',
        entityType: 'REPORT',
        entityId: 'own-report',
        href: '/admin/reports/own-report',
        createdAt: '2026-11-16T00:00:00Z',
        readAt: null,
      };
      await store.save(base);
      await store.save({
        ...base,
        id: 'forbidden',
        eventId: 'event-2',
        entityId: 'other-report',
      });
      await store.save({
        ...base,
        id: 'read',
        eventId: 'event-3',
        readAt: base.createdAt,
      });
      await store.save({
        ...base,
        id: 'other-account',
        eventId: 'event-4',
        recipientId: 'someone-else',
      });
      const identity = {
        /** Checks the request’s credentials before it is handled. */
        authenticate: () => ({
          authenticated: true,
          subject: 'officer',
          role: 'OFFICER',
          scope: 'pupr',
          requestId: 'notification-test',
        }),
      } as unknown as AdminSessionService;
      const accessibleReportIds = vi
        .fn()
        .mockResolvedValue(new Set(['own-report']));
      const reports = {
        accessibleReportIds,
      } as unknown as AdminReportService;
      const controller = new AdminNotificationController(
        store,
        identity,
        reports,
      );
      const request = {
        /**
         * Reads the requested HTTP header for validation or correlation.
         */
        header: () => undefined,
      } as unknown as Request;
      expect(
        (await controller.list(request)).items.map(
          (item) => item.id,
        ).sort(),
      ).toEqual(['allowed', 'read']);
      expect(
        await controller.unreadCount(request),
      ).toEqual({ count: 1 });
      expect(accessibleReportIds).toHaveBeenCalledTimes(2);
    },
  );
});
