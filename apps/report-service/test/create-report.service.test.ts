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

const actor: ActorContext = {
  authenticated: false,
  subject: null,
  role: 'PUBLIC',
  scope: null,
  requestId: 'req_test',
};

const command: CreateReportCommand = {
  idempotencyKey: 'idem-001',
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

describe('CreateReportService', () => {
  it((
    "writes the report and critical event once for a repeated idempotency " +
    "key"
  ), async () => {
    const runtime = createInMemoryReportRuntime();
    const first = await runtime.service.execute(actor, command);
    const replay = await runtime.service.execute(actor, command);

    expect(replay.report.reportId).toBe(first.report.reportId);
    expect(runtime.unitOfWork.getOutboxEvents()).toHaveLength(1);
    expect(runtime.unitOfWork.getAuditEntries()).toHaveLength(1);
  });

  it('rejects an internal actor on the public create flow', async () => {
    const runtime = createInMemoryReportRuntime();
    await expect(
      runtime.service.execute(
        {
          ...actor,
          authenticated: true,
          role: 'ADMIN',
        },
        command,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
  });

  it(
    'rejects reusing an idempotency key with a different payload',
    async () => {
      const runtime = createInMemoryReportRuntime();
      await runtime.service.execute(actor, command);

      await expect(
        runtime.service.execute(actor, {
          ...command,
          description: 'Trotoar berubah total dan membahayakan warga sekitar.',
        }),
      ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
      expect(runtime.unitOfWork.getOutboxEvents()).toHaveLength(1);
      expect(runtime.unitOfWork.getAuditEntries()).toHaveLength(1);
    },
  );

  it((
    "rejects unsafe category input while keeping custom category text " +
    "supported"
  ), async () => {
    const runtime = createInMemoryReportRuntime();
    await expect(
      runtime.service.execute(
        actor,
        {
          ...command,
          categoryId: '<script>alert(1)</script>',
        },
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(
      runtime.service.execute(actor, {
        ...command,
        idempotencyKey: 'custom-category-001',
        categoryId: 'Tiang reklame miring',
      }),
    ).resolves.toMatchObject(
      { report: { categoryId: 'Tiang reklame miring' } },
    );
  });
});
