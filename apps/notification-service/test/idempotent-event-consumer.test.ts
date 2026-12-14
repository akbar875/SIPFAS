import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  InMemoryNotificationStore,
  PublicReportFollowUpNotificationConsumer,
  ReportCreatedNotificationConsumer,
  ReportStatusNotificationConsumer,
  WorkflowNotificationConsumer,
} from '../src/index.js';

describe('notification consumers', () => {
  it('deduplicates delivered events per recipient', async () => {
    const store = new InMemoryNotificationStore();
    const consumer = new ReportCreatedNotificationConsumer(store);
    const event = {
      eventId: 'event-001',
      eventType: 'report.report.created.v1',
      occurredAt: '2026-09-12T00:00:00.000Z',
      source: 'report-service',
      correlationId: 'req-001',
      data: {
        reportId: 'report-001',
        reportNumber: 'LP-2026-000001',
        categoryId: 'jalan',
        status: 'MENUNGGU_VERIFIKASI' as const,
      },
    };

    await consumer.handle(event, 'admin-001');
    await consumer.handle(event, 'admin-001');
    await consumer.handle(event, 'admin-002');

    expect(
      await store.listForRecipient('admin-001'),
    ).toHaveLength(1);
    expect(
      await store.listForRecipient('admin-002'),
    ).toHaveLength(1);
  });

  it(
    'creates scoped Admin follow-up notifications without note text ' +
      'and keeps per-user read state',
    async () => {
      const store = new InMemoryNotificationStore();
      const consumer = new PublicReportFollowUpNotificationConsumer(store);
      const event = {
        eventId: 'event-follow-up',
        eventType: 'PublicReportFollowUpSubmitted',
        occurredAt: '2026-09-15T02:40:00.000Z',
        source: 'report-service',
        correlationId: 'req-001',
        data: {
          reportId: 'report-001',
          reportNumber: 'LP-2026-000188',
          followUpId: 'follow-up-001',
          reasonCode: 'CONDITION_WORSENED' as const,
          submittedAt: '2026-09-15T02:40:00.000Z',
        },
      };

      await consumer.handle(event, ['admin-001', 'admin-002']);
      await consumer.handle(event, ['admin-001', 'admin-002']);
      const first = (await store.listForRecipient('admin-001'))[0]!;
      const second = (await store.listForRecipient('admin-002'))[0]!;

      expect(first.type).toBe('PUBLIC_REPORT_FOLLOW_UP');
      expect(first.message).toContain('Kerusakan memburuk');
      expect(first.href).toBe('/admin/reports/report-001');
      expect(JSON.stringify(first)).not.toContain('note');
      expect(await store.unreadCount('admin-001')).toBe(1);
      await store.markRead(
        first.id,
        'admin-001',
        '2026-09-15T02:41:00.000Z',
      );
      expect(await store.unreadCount('admin-001')).toBe(0);
      expect(await store.unreadCount('admin-002')).toBe(1);
      expect(second.readAt).toBeNull();
    },
  );

  it(
    'delivers verification and information-request notifications to ' +
      'each dashboard user',
    async () => {
      const store = new InMemoryNotificationStore();
      const consumer = new ReportStatusNotificationConsumer(store);
      const verified = {
        eventId: 'timeline-verified',
        reportId: 'report-001',
        reportNumber: 'LP-2026-000001',
        type: 'REPORT_VERIFIED' as const,
        recipientIds: [
          'admin-001',
          'supervisor-001',
          'officer-001',
          'admin-001',
        ],
        occurredAt: '2026-09-16T00:00:00.000Z',
      };

      await consumer.handle(verified);
      await consumer.handle(verified);
      await consumer.handle({
        ...verified,
        eventId: 'timeline-info',
        type: 'REPORT_INFORMATION_REQUESTED',
      });

      for (const recipientId of [
        'admin-001',
        'supervisor-001',
        'officer-001',
      ]) {
        const items = await store.listForRecipient(recipientId);
        expect(items).toHaveLength(2);
        expect(items.map((item) => item.type)).toEqual(
          expect.arrayContaining([
            'REPORT_INFORMATION_REQUESTED',
            'REPORT_VERIFIED',
          ]),
        );
      }
      expect(
        (await store.listForRecipient('admin-001'))[0]?.message,
      ).toContain(
        'LP-2026-000001',
      );
    },
  );

  it(
    'notifies only the assigned officer once and never includes ' +
      'reporter details',
    async () => {
      const store = new InMemoryNotificationStore();
      const consumer = new WorkflowNotificationConsumer(store);
      const event = {
        eventId: 'assignment-001',
        reportId: 'report-001',
        reportNumber: 'LP-2026-000001',
        type: 'ASSIGNMENT_CREATED' as const,
        recipientIds: ['officer-001'],
        occurredAt: '2026-09-16T00:00:00.000Z',
      };
      await consumer.handle(event);
      await consumer.handle(event);
      expect(
        await store.listForRecipient('officer-001'),
      ).toHaveLength(1);
      expect(
        await store.listForRecipient('officer-002'),
      ).toHaveLength(0);
      expect(
        JSON.stringify(await store.listForRecipient('officer-001')),
      ).not.toContain('pelapor');
    },
  );

  it(
    'delivers each dynamic field-work handoff to the intended recipient',
    async () => {
      const store = new InMemoryNotificationStore();
      const consumer = new WorkflowNotificationConsumer(store);
      for (const [index, type] of (
        [
          'INSPECTION_ASSIGNMENT_CREATED',
          'FIELD_ASSESSMENT_SUBMITTED',
          'REPAIR_CREW_ASSIGNED',
        ] as const
      ).entries()) {
        await consumer.handle({
          eventId: `dynamic-${index}`,
          reportId: 'report-001',
          reportNumber: 'LP-2026-000001',
          type,
          recipientIds: ['recipient-001'],
          occurredAt: `2026-09-16T00:0${index}:00.000Z`,
        });
      }
      expect(
        (await store.listForRecipient('recipient-001')).map(
          (item) => item.type,
        ),
      ).toEqual(
        expect.arrayContaining([
          'INSPECTION_ASSIGNMENT_CREATED',
          'FIELD_ASSESSMENT_SUBMITTED',
          'REPAIR_CREW_ASSIGNED',
        ]),
      );
    },
  );
});
