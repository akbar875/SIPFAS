import {
  describe,
  it,
  expect,
} from 'vitest';
import { createInMemoryReportRuntime } from '../src/index.js';
import type {
  ActorContext,
  CreateReportCommand,
} from '@sipfas/shared-types';
const admin: ActorContext = {
  authenticated: true,
  role: 'ADMIN',
  scope: 'GLOBAL',
  subject: 'admin',
  requestId: 'duplicate-test',
};
const citizen: ActorContext = {
  ...admin,
  authenticated: false,
  role: 'PUBLIC',
  scope: null,
  subject: null,
};
const command: CreateReportCommand = {
  idempotencyKey: 'queue',
  categoryId: 'jalan-berlubang',
  description: 'Perlu perbaikan jalan yang berlubang.',
  address: 'Jalan Uji',
  latitude: -6.4,
  longitude: 106.8,
  reporter: {
    fullName: 'Warga',
    email: 'private@example.local',
    phone: '081234567890',
  },
  mediaIds: ['private-media'],
};
describe('production queue and duplicate handling', () => {
  it(
    'keeps unrouted intake reports private to the global administrator',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const report = await runtime.service.execute(citizen, command);
      for (const role of ['ADMIN', 'SUPERVISOR'] as const) {
        expect(
          (
            await runtime.admin.listForRole(
              {
                ...admin,
                role,
                scope: 'pupr',
              },
              { page: 1, pageSize: 20 },
            )
          ).total,
        ).toBe(0);
      }
      await expect(
        runtime.admin.get(
          { ...admin, scope: 'pupr' },
          report.report.reportId,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      expect(
        (await runtime.admin.list(
          admin,
          { page: 1, pageSize: 20 },
        )).total,
      ).toBe(
        1,
      );
    },
  );
  it((
    "orders active work by priority then FIFO, regardless of recent " +
    "activity"
  ), async () => {
    let now = '2026-10-20T01:00:00Z';
    const runtime = createInMemoryReportRuntime({
      clock: {
        /** Resolves now for production queue duplicate. */
        now: () => now,
      },
    });
    const first = await runtime.service.execute(citizen, command);
    await runtime.admin.verify(admin, first.report.reportId, {
      categoryId: command.categoryId,
      priority: 'TINGGI',
    });
    now = '2026-10-20T02:00:00Z';
    const second = await runtime.service.execute(citizen, {
      ...command,
      idempotencyKey: 'second',
    });
    await runtime.admin.verify(admin, second.report.reportId, {
      categoryId: command.categoryId,
      priority: 'TINGGI',
    });
    now = '2026-10-20T03:00:00Z';
    const critical = await runtime.service.execute(citizen, {
      ...command,
      idempotencyKey: 'critical',
    });
    await runtime.admin.verify(admin, critical.report.reportId, {
      categoryId: command.categoryId,
      priority: 'DARURAT',
    });
    const result = await runtime.admin.list(admin, {
      page: 1,
      pageSize: 20,
      order: 'priority-fifo',
    });
    expect(result.items.map((r) => r.reportId)).toEqual([
      critical.report.reportId,
      first.report.reportId,
      second.report.reportId,
    ]);
  });
  it(
    'links a duplicate atomically and exposes only a safe status ' +
      'reference through tracking',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const target = await runtime.service.execute(citizen, command);
      const source = await runtime.service.execute(citizen, {
        ...command,
        idempotencyKey: 'duplicate',
      });
      await runtime.admin.verify(admin, target.report.reportId, {
        categoryId: command.categoryId,
        priority: 'SEDANG',
      });
      const reason =
        'Masalah yang sama sudah ditangani melalui laporan utama.';
      await expect(
        runtime.admin.linkDuplicate(
          { ...admin, role: 'SUPERVISOR' },
          source.report.reportId,
          target.report.reportId,
          reason,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      await expect(
        runtime.admin.linkDuplicate(
          admin,
          source.report.reportId,
          source.report.reportId,
          reason,
        ),
      ).rejects.toMatchObject({
        code: 'DUPLICATE_TARGET_INVALID',
      });
      await runtime.admin.linkDuplicate(
        admin,
        source.report.reportId,
        target.report.reportId,
        reason,
      );
      await runtime.admin.linkDuplicate(
        admin,
        source.report.reportId,
        target.report.reportId,
        reason,
      );
      const tracking = await runtime.publicTracking.execute(
        source.report.reportId,
      );
      expect(tracking.status).toBe('DITOLAK');
      expect(tracking.duplicateReference).toEqual({
        reportNumber: target.report.reportNumber,
        status: 'TERVERIFIKASI',
        updatedAt: expect.any(String),
        reason,
      });
      expect(
        JSON.stringify(tracking),
      ).not.toContain(command.reporter.email);
      expect(
        tracking.duplicateReference,
      ).not.toHaveProperty('reportId');
      await expect(
        runtime.admin.linkDuplicate(
          admin,
          target.report.reportId,
          source.report.reportId,
          reason,
        ),
      ).rejects.toMatchObject({
        code: 'DUPLICATE_TARGET_INVALID',
      });
      expect(
        (await runtime.unitOfWork.getAuditEntries()).filter(
          (e) => e.action === 'REPORT_DUPLICATE_LINKED',
        ),
      ).toHaveLength(1);
    },
  );
});
