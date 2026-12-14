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

const publicActor: ActorContext = {
  authenticated: false,
  subject: null,
  role: 'PUBLIC',
  scope: null,
  requestId: 'req_public',
};

const adminActor: ActorContext = {
  authenticated: true,
  subject: 'admin-001',
  role: 'ADMIN',
  scope: 'GLOBAL',
  requestId: 'req_admin',
};

const command: CreateReportCommand = {
  idempotencyKey: 'admin-flow-001',
  categoryId: 'jalan-berlubang',
  description: 'Lubang besar membahayakan pengendara di sisi jalan.',
  address: 'Jl. Margonda Raya',
  latitude: -6.4,
  longitude: 106.82,
  reporter: {
    fullName: 'Raka Pratama',
    phone: '081200002041',
    email: 'raka@example.com',
  },
  mediaIds: ['media-001'],
};

describe('AdminReportService', () => {
  it(
    'returns report markers inside the requested internal map viewport',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const created = await runtime.service.execute(publicActor, {
        ...command,
        idempotencyKey: 'admin-map-001',
      });

      const collection = await runtime.admin.mapForRole(adminActor, {
        west: 106.7,
        south: -6.5,
        east: 106.9,
        north: -6.3,
        zoom: 11,
      });

      expect(collection.features).toEqual([
        expect.objectContaining({
          geometry: {
            type: 'Point',
            coordinates: [106.82, -6.4],
          },
          properties: expect.objectContaining(
            { reportId: created.report.reportId },
          ),
        }),
      ]);
    },
  );

  it('moves an incoming report through the admin intake flow', async () => {
    const runtime = createInMemoryReportRuntime();
    const created = await runtime.service.execute(
      publicActor,
      command,
    );

    const verified = await runtime.admin.verify(
      adminActor,
      created.report.reportId,
      {
        categoryId: 'jalan-berlubang',
        priority: 'TINGGI',
      },
    );
    expect(verified.status).toBe('TERVERIFIKASI');

    const routed = await runtime.admin.route(
      adminActor,
      created.report.reportId,
      {
        departmentId: 'pupr',
        divisionId: 'jalan',
      },
    );
    expect(routed.status).toBe('DIALIHKAN_KE_INSTANSI');

    const assigned = await runtime.admin.assign(
      adminActor,
      created.report.reportId,
      {
        officerId: 'officer-001',
        targetCompletionAt: '2099-01-01T00:00:00.000Z',
        instructionNote: 'Periksa kondisi dan dokumentasikan pekerjaan.',
      },
    );
    expect(assigned.status).toBe('DIJADWALKAN');
    expect(assigned.assignedOfficerId).toBe('officer-001');
  });

  it('does not expose admin reports to a non-admin actor', async () => {
    const runtime = createInMemoryReportRuntime();
    await expect(
      runtime.admin.dashboard(publicActor),
    ).rejects.toMatchObject({
      code: 'ACCESS_FORBIDDEN',
    });
  });

  it('fails closed when an internal actor has no scope', async () => {
    const runtime = createInMemoryReportRuntime();
    const created = await runtime.service.execute(publicActor, {
      ...command,
      idempotencyKey: 'scope-null-001',
    });
    await expect(
      runtime.admin.get(
        { ...adminActor, scope: null },
        created.report.reportId,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
  });
});
