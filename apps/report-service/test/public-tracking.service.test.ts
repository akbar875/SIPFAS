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
  constructor(private value = '2026-09-16T04:00:00.000Z') {}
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

/** Builds the actor context required by this test scenario. */
const actor = (
  role: ActorContext['role'],
  subject: string,
): ActorContext => ({
  authenticated: role !== 'PUBLIC',
  subject,
  role,
  scope: 'GLOBAL',
  requestId: `req-${role}-${subject}`,
});

/** Resolves command for public tracking. */
function command(
  idempotencyKey: string,
  description = 'Trotoar rusak dan membahayakan pejalan kaki.',
): CreateReportCommand {
  return {
    idempotencyKey,
    categoryId: 'trotoar-rusak',
    description,
    address: 'Jl. Margonda Raya, Depok',
    latitude: -6.4,
    longitude: 106.82,
    reporter: {
      fullName: 'Pelapor Uji',
      phone: '081234567890',
      email: 'pelapor@example.com',
    },
    mediaIds: ['initial-photo'],
  };
}

/** Prepares a test runtime with a report that has already been assigned. */
async function assignedRuntime(clock = new TestClock()) {
  const runtime = createInMemoryReportRuntime({ clock });
  const created = await runtime.service.execute(
    actor('PUBLIC', 'anonymous'),
    command('create-public-tracking'),
  );
  const reportId = created.report.reportId;
  await runtime.admin.verify(actor('ADMIN', 'admin-1'), reportId, {
    categoryId: 'trotoar-rusak',
    priority: 'TINGGI',
  });
  await runtime.admin.route(actor('ADMIN', 'admin-1'), reportId, {
    departmentId: 'pupr',
    divisionId: 'jalan',
  });
  await runtime.admin.assign(actor('ADMIN', 'admin-1'), reportId, {
    officerId: 'officer-1',
    targetCompletionAt: '2026-09-20T04:00:00.000Z',
  });
  return {
    runtime,
    reportId,
    clock,
  };
}

describe('GetPublicTrackingReportDetailService', () => {
  it(
    'projects exactly four public milestones and approved final evidence',
    async () => {
      const {
        runtime,
        reportId,
        clock,
      } = await assignedRuntime();
      const officer = actor('OFFICER', 'officer-1');
      const supervisor = actor('SUPERVISOR', 'supervisor-1');

      await runtime.workflow.startInspection(
        officer,
        reportId,
        'inspect-public-1',
      );
      await runtime.workflow.startHandling(
        officer,
        reportId,
        'handle-public-1',
      );
      const first = await runtime.workflow.submitWork(officer, reportId, {
        idempotencyKey: 'submit-public-1',
        resultNote: 'Versi pertama sudah dikerjakan.',
        media: [
          {
            mediaId: 'before-v1',
            phase: 'BEFORE',
            sortOrder: 1,
          },
          {
            mediaId: 'process-v1',
            phase: 'PROCESS',
            sortOrder: 1,
          },
          {
            mediaId: 'after-v1',
            phase: 'AFTER',
            sortOrder: 1,
          },
        ],
      });
      await runtime.workflow.reviewWork(
        supervisor,
        first.workSubmissions[0]!.submissionId,
        {
          decision: 'REQUEST_REPAIR',
          note: 'Sisi kanan belum rapi.',
          idempotencyKey: 'repair-public-1',
        },
      );
      clock.advance(1_000);
      await runtime.workflow.submitWork(officer, reportId, {
        idempotencyKey: 'submit-public-2',
        resultNote: 'Perbaikan sisi kanan telah selesai.',
        media: [
          {
            mediaId: 'before-v2',
            phase: 'BEFORE',
            sortOrder: 1,
          },
          {
            mediaId: 'process-v2',
            phase: 'PROCESS',
            sortOrder: 1,
          },
          {
            mediaId: 'after-v2',
            phase: 'AFTER',
            sortOrder: 1,
          },
        ],
      });
      const latest = await runtime.workflow.supervisorDetail(
        supervisor,
        reportId,
      );
      await runtime.workflow.reviewWork(
        supervisor,
        latest.workSubmissions[1]!.submissionId,
        {
          decision: 'APPROVE',
          note: 'Sesuai.',
          idempotencyKey: 'approve-public-2',
        },
      );

      const publicReport = await runtime.publicTracking.execute(reportId);

      expect(
        publicReport.milestones.map((milestone) => milestone.code),
      ).toEqual([
        'SUBMITTED',
        'ACCEPTED',
        'IN_PROGRESS',
        'COMPLETED',
      ]);
      expect(
        publicReport.milestones.every(
          (milestone) => milestone.occurredAt,
        ),
      ).toBe(true);
      expect(
        publicReport.notifications.map(
          (notification) => notification.type,
        ),
      ).toEqual(
        expect.arrayContaining(
          ['REPORT_CREATED', 'REPORT_VERIFIED', 'WORK_APPROVED'],
        ),
      );
      expect(
        publicReport.notifications.find(
          (notification) => notification.type === 'WORK_APPROVED',
        )
          ?.title,
      ).toBe('Pekerjaan selesai');
      expect(publicReport.timeline).toEqual([]);
      expect(publicReport.workDocumentation).toEqual([]);
      expect(
        publicReport.initialMedia[0]!.relationship,
      ).toBe('INITIAL_REPORT');
      expect(
        publicReport.initialMedia[0]!.downloadUrl,
      ).toContain('/download');
      expect(publicReport.finalRepairMedia).toMatchObject([
        { mediaId: 'after-v2', relationship: 'FINAL_REPAIR' },
      ]);

      const serialized = JSON.stringify(publicReport);
      expect(serialized).not.toContain('officer-1');
      expect(serialized).not.toContain('supervisor-1');
      expect(serialized).not.toContain('pelapor@example.com');
      expect(serialized).not.toContain('081234567890');
      expect(serialized).not.toContain('submittedBy');
      expect(serialized).not.toContain('requestId');
    },
  );

  it((
    "places a follow-up at its real time and sanitizes suspicious public " +
    "text"
  ), async () => {
    const {
      runtime,
      reportId,
      clock,
    } = await assignedRuntime();
    clock.advance(60_000);
    await runtime.publicFollowUps.submit(reportId, {
      idempotencyKey: 'follow-up-public-1',
      reason: 'CONDITION_WORSENED',
      note: 'Kerusakan semakin besar.',
      correlationId: 'internal-correlation-id',
    });
    const publicReport = await runtime.publicTracking.execute(reportId);
    expect(
      publicReport.followUps[0]?.note,
    ).toBe('Kerusakan semakin besar.');
    expect(publicReport.milestones).toHaveLength(4);

    const suspicious = await runtime.service.execute(
      actor('PUBLIC', 'anonymous-2'),
      command(
        'create-public-tracking-2',
        'Hubungi pelapor@example.com melalui 081234567890 untuk detail.',
      ),
    );
    const sanitized = await runtime.publicTracking.execute(
      suspicious.report.reportId,
    );
    expect(sanitized.description).toBe(
      'Deskripsi laporan tersedia.',
    );
  });

  it(
    'shows an admin information request as a safe citizen notification',
    async () => {
      const runtime = createInMemoryReportRuntime({
        clock: {
          /** Resolves now for public tracking. */
          now: () => '2026-09-16T04:00:00.000Z',
        },
      });
      const created = await runtime.service.execute(
        actor('PUBLIC', 'anonymous-info'),
        command('create-public-info-request'),
      );
      await runtime.admin.requestInformation(
        actor('ADMIN', 'admin-1'),
        created.report.reportId,
        'Mohon tambahkan patokan lokasi.',
      );

      const publicReport = await runtime.publicTracking.execute(
        created.report.reportId,
      );
      const notification = publicReport.notifications.find(
        (item) => item.type === 'REPORT_INFORMATION_REQUESTED',
      );
      expect(notification).toMatchObject({
        title: 'Informasi tambahan diperlukan',
        reason: 'Mohon tambahkan patokan lokasi.',
      });
      expect(publicReport.exceptions).toEqual([
        {
          type: 'MENUNGGU_INFORMASI',
          label: 'Menunggu informasi',
          reason: 'Mohon tambahkan patokan lokasi.',
        },
      ]);
    },
  );

  it('does not authorize a media id through another report', async () => {
    const first = await assignedRuntime();
    const second = await assignedRuntime(
      new TestClock('2026-09-17T04:00:00.000Z'),
    );
    const officer = actor('OFFICER', 'officer-1');
    await first.runtime.workflow.startInspection(
      officer,
      first.reportId,
      'inspect-public-media',
    );
    await first.runtime.workflow.startHandling(
      officer,
      first.reportId,
      'handle-public-media',
    );
    await first.runtime.workflow.submitWork(officer, first.reportId, {
      idempotencyKey: 'submit-public-media',
      resultNote: 'Pekerjaan selesai.',
      media: [{
        mediaId: 'private-after-a',
        phase: 'AFTER',
        sortOrder: 1,
      }],
    });

    expect(
      await first.runtime.publicTracking.getPublicMediaPhase(
        first.reportId,
        'private-after-a',
      ),
    ).toBe('AFTER');
    expect(
      await second.runtime.publicTracking.getPublicMediaPhase(
        second.reportId,
        'private-after-a',
      ),
    ).toBeNull();
  });
});
