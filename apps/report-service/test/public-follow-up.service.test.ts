import {
  describe,
  expect,
  it,
} from 'vitest';
import type {
  ActorContext,
  CreateReportCommand,
} from '@sipfas/shared-types';
import { createInMemoryReportRuntime } from '../src/index.js';

class TestClock {
  /** Initializes the dependencies and starting state for test clock. */
  constructor(private value = '2026-09-15T02:40:00.000Z') {}
  /** Resolves now for test clock. */
  now(): string {
    return this.value;
  }
  /** Advances test clock data for the caller. */
  advance(milliseconds: number): void {
    this.value = new Date(
      Date.parse(this.value) + milliseconds,
    ).toISOString();
  }
}

const publicActor: ActorContext = {
  authenticated: false,
  subject: null,
  role: 'PUBLIC',
  scope: null,
  requestId: 'req-public',
};
const adminActor: ActorContext = {
  authenticated: true,
  subject: 'admin-001',
  role: 'ADMIN',
  scope: 'GLOBAL',
  requestId: 'req-admin',
};

/** Resolves command for public follow up. */
function command(idempotencyKey: string): CreateReportCommand {
  return {
    idempotencyKey,
    categoryId: 'halte-rusak',
    description:
      'Kondisi fasilitas rusak dan mulai membahayakan pengguna jalan.',
    address: 'Jalan Margonda Raya',
    latitude: -6.4,
    longitude: 106.82,
    reporter: {
      fullName: 'Raka Pratama',
      phone: '081200002041',
      email: 'raka@example.test',
    },
    mediaIds: ['media-001'],
  };
}

/** Prepares the input needed to submit a public follow-up. */
function followUpInput(idempotencyKey: string) {
  return {
    idempotencyKey,
    reason: 'CONDITION_WORSENED' as const,
    note: 'Kerusakan semakin besar dan membahayakan pengguna jalan.',
    correlationId: 'req-follow-up',
  };
}

describe('PublicFollowUpService', () => {
  it(
    'stores the timeline event and resurfaces the same report ' +
      'without changing its status or creation time',
    async () => {
      const clock = new TestClock();
      const runtime = createInMemoryReportRuntime({ clock });
      const created = await runtime.service.execute(
        publicActor,
        command('create-001'),
      );
      const before = await runtime.admin.get(
        adminActor,
        created.report.reportId,
      );

      const result = await runtime.publicFollowUps.submit(
        created.report.reportId,
        followUpInput('follow-up-001'),
      );
      const after = await runtime.admin.get(
        adminActor,
        created.report.reportId,
      );
      const publicReport = await runtime.publicFollowUps.getPublicReport(
        created.report.reportId,
      );

      expect(result.nextEligibleAt).toBe('2026-09-16T02:40:00.000Z');
      expect(result.event?.eventType).toBe(
        'PublicReportFollowUpSubmitted',
      );
      expect(runtime.unitOfWork.getOutboxEvents()).toHaveLength(2);
      expect(after.createdAt).toBe(before.createdAt);
      expect(after.status).toBe(before.status);
      expect(after.adminAttentionAt).toBe(result.submittedAt);
      expect(after.lastPublicFollowUpAt).toBe(result.submittedAt);
      expect(after.publicFollowUps).toEqual([
        expect.objectContaining({
          reasonCode: 'CONDITION_WORSENED',
          note: followUpInput('x').note,
        }),
      ]);
      expect(publicReport.followUps).toEqual([
        expect.objectContaining({
          note: followUpInput('x').note,
        }),
      ]);
    },
  );

  it(
    'rejects a second submission during cooldown without writing a ' +
      'row, event, or attention update',
    async () => {
      const runtime = createInMemoryReportRuntime(
        { clock: new TestClock() },
      );
      const created = await runtime.service.execute(
        publicActor,
        command('create-002'),
      );
      await runtime.publicFollowUps.submit(
        created.report.reportId,
        followUpInput('follow-up-002'),
      );
      const before = await runtime.admin.get(
        adminActor,
        created.report.reportId,
      );

      await expect(
        runtime.publicFollowUps.submit(
          created.report.reportId,
          followUpInput('follow-up-003'),
        ),
      ).rejects.toMatchObject({
        code: 'FOLLOW_UP_COOLDOWN_ACTIVE',
      });
      const after = await runtime.admin.get(
        adminActor,
        created.report.reportId,
      );
      expect(after.publicFollowUps).toHaveLength(1);
      expect(after.adminAttentionAt).toBe(before.adminAttentionAt);
      expect(runtime.unitOfWork.getOutboxEvents()).toHaveLength(2);
    },
  );

  it('serializes concurrent requests so only one is accepted', async () => {
    const runtime = createInMemoryReportRuntime(
      { clock: new TestClock() },
    );
    const created = await runtime.service.execute(
      publicActor,
      command('create-003'),
    );
    const results = await Promise.allSettled([
      runtime.publicFollowUps.submit(
        created.report.reportId,
        followUpInput('follow-up-004'),
      ),
      runtime.publicFollowUps.submit(
        created.report.reportId,
        followUpInput('follow-up-005'),
      ),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(
      1,
    );
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(
      1,
    );
    expect(
      (await runtime.publicFollowUps.getPublicReport(
        created.report.reportId,
      ))
        .followUps,
    ).toHaveLength(1);
  });

  it(
    'replays the same idempotent request without duplicating ' +
      'timeline or outbox events',
    async () => {
      const runtime = createInMemoryReportRuntime(
        { clock: new TestClock() },
      );
      const created = await runtime.service.execute(
        publicActor,
        command('create-004'),
      );
      const first = await runtime.publicFollowUps.submit(
        created.report.reportId,
        followUpInput('follow-up-006'),
      );
      const replay = await runtime.publicFollowUps.submit(
        created.report.reportId,
        followUpInput('follow-up-006'),
      );

      expect(replay.followUpId).toBe(first.followUpId);
      expect(replay.event).toBeNull();
      expect(runtime.unitOfWork.getOutboxEvents()).toHaveLength(2);
    },
  );

  it(
    'rejects terminal reports and computes the dashboard order using ' +
      'attention time',
    async () => {
      const clock = new TestClock();
      const runtime = createInMemoryReportRuntime({ clock });
      const reportA = await runtime.service.execute(
        publicActor,
        command('create-005'),
      );
      clock.advance(60_000);
      const reportB = await runtime.service.execute(
        publicActor,
        command('create-006'),
      );
      clock.advance(60_000);
      const reportC = await runtime.service.execute(
        publicActor,
        command('create-007'),
      );

      clock.advance(1_000);
      await runtime.publicFollowUps.submit(
        reportA.report.reportId,
        followUpInput('follow-up-007'),
      );
      const ordered = await runtime.admin.list(adminActor, {
        page: 1,
        pageSize: 20,
      });
      expect(ordered.items.map((item) => item.reportId)).toEqual([
        reportA.report.reportId,
        reportC.report.reportId,
        reportB.report.reportId,
      ]);

      await runtime.admin.reject(
        adminActor,
        reportB.report.reportId,
        'Laporan tidak valid.',
      );
      await expect(
        runtime.publicFollowUps.submit(
          reportB.report.reportId,
          followUpInput('follow-up-008'),
        ),
      ).rejects.toMatchObject(
        { code: 'FOLLOW_UP_NOT_ALLOWED_FOR_STATUS' },
      );
    },
  );
});
