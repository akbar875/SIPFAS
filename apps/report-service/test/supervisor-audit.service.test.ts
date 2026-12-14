import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  Permission,
  type ActorContext,
  type CreateReportCommand,
} from '@sipfas/shared-types';
import {
  createInMemoryReportRuntime,
  toSupervisorAuditEntry,
  type AuditEntry,
} from '../src/index.js';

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

const supervisorActor: ActorContext = {
  authenticated: true,
  subject: 'supervisor-001',
  role: 'SUPERVISOR',
  scope: 'pupr',
  requestId: 'req-supervisor',
  permissions: [Permission.AUDIT_OPERATIONAL_READ],
};

/** Resolves command for supervisor audit. */
function command(idempotencyKey: string): CreateReportCommand {
  return {
    idempotencyKey,
    categoryId: 'jalan-berlubang',
    description: 'Lubang besar membahayakan pengendara di sisi jalan.',
    address: 'Jl. Margonda Raya, Depok',
    latitude: -6.4,
    longitude: 106.82,
    reporter: {
      fullName: 'Pelapor Uji',
      phone: '081234567890',
      email: 'pelapor@example.com',
    },
    mediaIds: [`${idempotencyKey}-media`],
  };
}

describe('SupervisorAuditService', () => {
  it((
    "returns only allow-listed events for reports inside the supervisor " +
    "scope"
  ), async () => {
    const runtime = createInMemoryReportRuntime({
      clock: {
        /** Resolves now for supervisor audit. */
        now: () => '2026-09-16T04:00:00.000Z',
      },
    });
    const inside = await runtime.service.execute(
      publicActor,
      command('inside'),
    );
    const outside = await runtime.service.execute(
      publicActor,
      command('outside'),
    );

    await runtime.admin.verify(adminActor, inside.report.reportId, {
      categoryId: 'jalan-berlubang',
      priority: 'TINGGI',
    });
    await runtime.admin.route(adminActor, inside.report.reportId, {
      departmentId: 'pupr',
      divisionId: 'jalan',
    });
    await runtime.admin.verify(adminActor, outside.report.reportId, {
      categoryId: 'jalan-berlubang',
      priority: 'TINGGI',
    });
    await runtime.admin.route(adminActor, outside.report.reportId, {
      departmentId: 'dishub',
      divisionId: 'transportasi',
    });

    const page = await runtime.audit.list(
      supervisorActor,
      { page: 1, pageSize: 20 },
    );

    expect(page.data.length).toBeGreaterThan(0);
    expect(
      page.data.every(
        (entry) => entry.reportNumber === inside.report.reportNumber,
      ),
    ).toBe(
      true,
    );
    expect(
      page.data.some((entry) => entry.eventCode === 'REPORT_ROUTED'),
    ).toBe(true);
    expect(
      page.data.some(
        (entry) => entry.eventCode === 'REPORT_CREATED',
      ),
    ).toBe(false);
    expect(page.meta.total).toBe(page.data.length);
  });

  it(
    'filters the server response by event code and report number',
    async () => {
      const runtime = createInMemoryReportRuntime({
        clock: {
          /** Resolves now for supervisor audit. */
          now: () => '2026-09-16T04:00:00.000Z',
        },
      });
      const created = await runtime.service.execute(
        publicActor,
        command('filter'),
      );
      await runtime.admin.verify(adminActor, created.report.reportId, {
        categoryId: 'jalan-berlubang',
        priority: 'TINGGI',
      });
      await runtime.admin.route(adminActor, created.report.reportId, {
        departmentId: 'pupr',
        divisionId: 'jalan',
      });

      const page = await runtime.audit.list(supervisorActor, {
        page: 1,
        pageSize: 20,
        eventCode: 'REPORT_ROUTED',
        reportNumber: created.report.reportNumber.toLowerCase(),
        from: '2026-09-15',
        to: '2026-09-16',
      });

      expect(page.data).toHaveLength(1);
      expect(page.data[0]).toMatchObject({
        eventCode: 'REPORT_ROUTED',
        reportNumber: created.report.reportNumber,
        previousState: 'TERVERIFIKASI',
        nextState: 'DIALIHKAN_KE_INSTANSI',
      });
    },
  );

  it('enforces supervisor role, permission, and a declared scope', async () => {
    const runtime = createInMemoryReportRuntime();
    await expect(
      runtime.audit.list(
        { ...supervisorActor, role: 'OFFICER' },
        { page: 1, pageSize: 20 },
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
    await expect(
      runtime.audit.list(
        { ...supervisorActor, permissions: [] },
        { page: 1, pageSize: 20 },
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
    await expect(
      runtime.audit.list(
        { ...supervisorActor, scope: null },
        { page: 1, pageSize: 20 },
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
  });

  it('redacts forbidden fields from the Supervisor projection', () => {
    const raw: AuditEntry = {
      eventId: 'audit-1',
      actorId: 'officer-1',
      actorRole: 'OFFICER',
      action: 'WORK_RESULT_APPROVED',
      resourceType: 'REPORT',
      resourceId: 'report-1',
      requestId: 'request-secret',
      createdAt: '2026-09-16T04:00:00.000Z',
      previousState: 'MENUNGGU_VERIFIKASI_HASIL',
      nextState: 'SELESAI',
      result: 'BERHASIL',
      reasonSummary: 'Hubungi pelapor@example.com untuk detail.',
      safeMetadata: {
        reporterEmail: 'pelapor@example.com',
        channel: 'internal',
      },
    };

    const projected = toSupervisorAuditEntry(raw, {
      id: 'report-1',
      reportNumber: 'LP-2026-000001',
    });

    expect(projected).not.toHaveProperty('requestId');
    expect(projected).not.toHaveProperty('actorId');
    expect(projected.reasonSummary).toBeNull();
    expect(projected.safeMetadata).toEqual({
      channel: 'internal',
    });
    expect(
      JSON.stringify(projected),
    ).not.toContain('pelapor@example.com');
  });
});
