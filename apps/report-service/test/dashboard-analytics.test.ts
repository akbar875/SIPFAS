import {
  describe,
  expect,
  it,
} from 'vitest';
import type {
  ActorContext,
  CreateReportCommand,
} from '@sipfas/shared-types';
import {
  createInMemoryReportRuntime,
  Report,
  type ReportSnapshot,
} from '../src/index.js';

const admin: ActorContext = {
  authenticated: true,
  subject: 'admin',
  role: 'ADMIN',
  scope: 'GLOBAL',
  requestId: 'dashboard-test',
};
const publicActor: ActorContext = {
  authenticated: false,
  subject: null,
  role: 'PUBLIC',
  scope: null,
  requestId: 'public-test',
};
const command: CreateReportCommand = {
  idempotencyKey: 'dashboard-report',
  categoryId: 'jalan-berlubang',
  description: 'Kerusakan jalan membutuhkan perbaikan.',
  address: 'Lokasi pengujian',
  latitude: -6.4,
  longitude: 106.82,
  reporter: {
    fullName: 'Pelapor Uji',
    email: 'test@example.com',
    phone: '081234567890',
  },
  mediaIds: ['media-test'],
};

/** Creates reusable test data for dashboard analytics. */
async function fixture() {
  const runtime = createInMemoryReportRuntime({
    clock: {
      /** Resolves now for dashboard analytics. */
      now: () => '2026-11-16T01:00:00.000Z',
    },
  });
  const created = await runtime.service.execute(
    publicActor,
    command,
  );
  const base = await runtime.unitOfWork.execute(async (transaction) =>
    (await transaction.reports.findById(
      created.report.reportId,
    ))!.toSnapshot(),
  );
  /** Saves dashboard analytics data for the caller. */
  async function save(
    id: string,
    patch: Partial<ReportSnapshot>,
  ) {
    await runtime.unitOfWork.execute(async (transaction) => {
      await transaction.reports.save(
        Report.rehydrate(
          {
            ...base,
            id,
            reportNumber: `LP-TEST-${id}`,
            ...patch,
          },
        ),
      );
    });
  }
  return {
    runtime,
    save,
    originalId: created.report.reportId,
  };
}

describe('dashboard analytics', () => {
  it((
    "counts WIB days and months across UTC boundaries and includes empty " +
    "months"
  ), async () => {
    const {
      runtime,
      save,
      originalId,
    } = await fixture();
    await save(
      originalId,
      { createdAt: '2026-11-15T17:00:00.000Z' },
    );
    await save(
      'previous-day',
      { createdAt: '2026-11-15T16:59:59.000Z' },
    );
    await save(
      'month-boundary',
      { createdAt: '2026-10-31T17:00:00.000Z' },
    );
    await save('old', {
      createdAt: '2026-05-01T00:00:00.000Z',
    });
    const result = await runtime.admin.dashboard(admin);
    expect(result.totalReports).toBe(4);
    expect(result.analytics?.reportsToday).toBe(1);
    expect(result.analytics?.monthly).toEqual([
      { month: '2026-06', count: 0 },
      { month: '2026-07', count: 0 },
      { month: '2026-08', count: 0 },
      { month: '2026-09', count: 0 },
      { month: '2026-10', count: 0 },
      { month: '2026-11', count: 3 },
    ]);
    expect(result.analytics?.onTimePercent).toBeNull();
    expect(result.analytics?.averageCompletionDays).toBeNull();
    expect(
      result.analytics?.latestReports[0]?.reportId,
    ).toBe(originalId);
    expect(
      JSON.stringify(result.analytics),
    ).not.toContain('test@example.com');
  });

  it(
    'keeps pending, review and history counts distinct and excludes ' +
      'other officers and departments',
    async () => {
      const {
        runtime,
        save,
        originalId,
      } = await fixture();
      const own = {
        departmentId: 'pupr',
        assignedOfficerId: 'officer',
      };
      await save(originalId, {
        ...own,
        status: 'DIJADWALKAN',
      });
      await save(
        'review',
        { ...own, status: 'MENUNGGU_VERIFIKASI_HASIL' },
      );
      await save('complete', {
        ...own,
        status: 'SELESAI',
        createdAt: '2026-11-14T00:00:00.000Z',
        completedAt: '2026-11-15T00:00:00.000Z',
        targetCompletionAt: '2026-11-16T00:00:00.000Z',
      });
      await save('other-officer', {
        departmentId: 'pupr',
        assignedOfficerId: 'someone-else',
        status: 'DIJADWALKAN',
      });
      await save('other-department', {
        departmentId: 'dishub',
        assignedOfficerId: 'officer',
        status: 'DIJADWALKAN',
      });
      const officer: ActorContext = {
        ...admin,
        role: 'OFFICER',
        subject: 'officer',
        scope: 'pupr',
      };
      const result = await runtime.admin.dashboardForRole(officer);
      expect(result).toMatchObject({
        totalReports: 3,
        activeTasks: 2,
        waitingResult: 1,
        analytics: {
          pendingTasks: 1,
          historyTasks: 1,
          completed: 1,
          onTimePercent: 100,
          averageCompletionDays: 1,
        },
      });
      expect(
        result.analytics?.latestReports.map((item) => item.reportId),
      ).not.toEqual(
        expect.arrayContaining(
          ['other-officer', 'other-department'],
        ),
      );
      expect(
        await runtime.admin.accessibleReportIds(officer, [
          originalId,
          'review',
          'other-officer',
          'other-department',
          'missing',
        ]),
      ).toEqual(new Set([originalId, 'review']));
      const scoped = await runtime.admin.dashboardForRole({
        ...admin,
        role: 'SUPERVISOR',
        scope: 'pupr',
      });
      expect(scoped.totalReports).toBe(4);
      expect(
        scoped.analytics?.statuses.reduce(
          (sum, item) => sum + item.count,
          0,
        ),
      ).toBe(4);
    },
  );

  it((
    "rejects anonymous dashboard access and access without an allowed " +
    "scope"
  ), async () => {
    const { runtime } = await fixture();
    await expect(
      runtime.admin.dashboardForRole(publicActor),
    ).rejects.toMatchObject(
      {
        code: 'ACCESS_FORBIDDEN',
      },
    );
    await expect(
      runtime.admin.accessibleReportIds(publicActor, []),
    ).rejects.toMatchObject({
      code: 'ACCESS_FORBIDDEN',
    });
    await expect(
      runtime.admin.dashboardForRole({
        ...admin,
        scope: null,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
    await expect(
      runtime.admin.dashboard({ ...admin, role: 'OFFICER' }),
    ).rejects.toMatchObject({
      code: 'ACCESS_FORBIDDEN',
    });
  });
});
