import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  createInMemoryIdentityRuntime,
} from '@sipfas/identity-service';
import {
  InMemoryNotificationStore,
  ReportCreatedNotificationConsumer,
  ReportStatusNotificationConsumer,
  WorkflowNotificationConsumer,
  PublicReportFollowUpNotificationConsumer,
} from '@sipfas/notification-service';
import {
  NotificationOutboxDispatcher,
} from '../src/notification-outbox.dispatcher.js';

describe('notification outbox dispatcher', () => {
  it(
    'retries a failed delivery and marks it delivered without ' +
      'consuming the broker marker',
    async () => {
      const identity = createInMemoryIdentityRuntime({
        email: 'admin@test.local',
        password: 'AdminTest123!',
        id: 'admin',
      });
      const store = new InMemoryNotificationStore();
      const created = new ReportCreatedNotificationConsumer(store);
      let delivered = false;
      let attempts = 0;
      let scheduled = false;
      const sql = {
        /** Runs the supplied database query and returns the result. */
        query: async (statement: string) => {
          expect(statement).not.toContain('SET published_at');
          if (statement.startsWith('SELECT'))
            return delivered
              ? []
              : [
                  {
                    event_id: 'event-test',
                    notification_attempts: attempts,
                    envelope_json: {
                      eventId: 'event-test',
                      eventType: 'report.report.created.v1',
                      occurredAt: '2026-10-19T00:00:00Z',
                      source: 'test',
                      correlationId: 'test',
                      data: {
                        reportId: 'report-test',
                        reportNumber: 'LP-TEST',
                        categoryId: 'jalan-berlubang',
                        status: 'MENUNGGU_VERIFIKASI',
                      },
                    },
                  },
                ];
          attempts++;
          if (
            statement.includes('SET notification_delivered_at')
          ) delivered = true;
          if (statement.includes('notification_next_attempt_at ='))
            scheduled = true;
          return [];
        },
      };
      const dispatcher = new NotificationOutboxDispatcher(
        sql,
        identity.service,
        created,
        new ReportStatusNotificationConsumer(store),
        new WorkflowNotificationConsumer(store),
        new PublicReportFollowUpNotificationConsumer(store),
      );
      vi.spyOn(created, 'handle').mockRejectedValueOnce(
        new Error('temporary outage'),
      );
      await dispatcher.drain();
      expect(delivered).toBe(false);
      expect(scheduled).toBe(true);
      await dispatcher.drain();
      await dispatcher.drain();
      expect(delivered).toBe(true);
      expect(attempts).toBe(2);
      expect(await store.listForRecipient('admin')).toHaveLength(1);
    },
  );
});
