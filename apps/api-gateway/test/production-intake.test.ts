import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Request } from 'express';
import type {
  ValidateAndStoreMediaService,
} from '@sipfas/media-service';
import {
  PublicMediaController,
} from '../src/public-media.controller.js';
import {
  ObservabilityMetrics,
} from '../src/observability/observability.metrics.js';
import {
  WorkflowDirectory,
  defaultCatalog,
} from '../src/workflow-directory.js';
import { OperationsStore } from '../src/operations-store.js';
import { releaseGateIds } from '../src/release-gates.js';
afterEach(() => vi.unstubAllEnvs());
describe('production public intake', () => {
  it(
    'also closes intake when production is selected through NODE_ENV',
    async () => {
      vi.stubEnv('SIPFAS_ENVIRONMENT', undefined);
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PUBLIC_REPORTS_ENABLED', 'false');
      await expect(
        new WorkflowDirectory().intakeOpen(),
      ).resolves.toBe(false);
    },
  );
  it((
    "rejects initial uploads before allocating storage when intake is " +
    "closed"
  ), async () => {
    vi.stubEnv('SIPFAS_ENVIRONMENT', 'production');
    vi.stubEnv('PUBLIC_REPORTS_ENABLED', 'false');
    const execute = vi.fn();
    const controller = new PublicMediaController(
      { execute } as unknown as ValidateAndStoreMediaService,
      new ObservabilityMetrics(),
    );
    await expect(
      controller.upload({} as Request, {}),
    ).rejects.toMatchObject({
      code: 'PUBLIC_INTAKE_CLOSED',
    });
    expect(execute).not.toHaveBeenCalled();
  });
  it(
    'requires explicit opening and saved pilot scope before ' +
      'accepting submissions',
    async () => {
      vi.stubEnv('SIPFAS_ENVIRONMENT', 'production');
      vi.stubEnv('PUBLIC_REPORTS_ENABLED', 'true');
      const store = new OperationsStore();
      const directory = new WorkflowDirectory(store);
      await expect(
        directory.assertSubmission(
          'jalan-berlubang',
          -6.4,
          106.8,
        ),
      ).rejects.toMatchObject({
        code: 'PUBLIC_INTAKE_CLOSED',
      });
      const catalog = structuredClone(defaultCatalog);
      catalog.pilot = {
        name: 'Pilot',
        west: 106.7,
        east: 106.9,
        south: -6.5,
        north: -6.3,
        categoryIds: ['jalan-berlubang'],
      };
      await directory.save(
        {
          authenticated: true,
          role: 'ADMIN',
          scope: 'GLOBAL',
          subject: 'admin',
          requestId: 'intake-test',
        },
        catalog,
        0,
      );
      await expect(
        directory.assertSubmission(
          'jalan-berlubang',
          -6.4,
          106.8,
        ),
      ).rejects.toMatchObject({
        code: 'PUBLIC_INTAKE_CLOSED',
      });
      // Synthetic evidence verifies the guard contract only; it is never a
      // real UAT approval.
      await store.put(
        'SECURITY:main',
        {
          entries: releaseGateIds.map((id) => ({
            id,
            kind: 'GATE',
            status: 'VERIFIED',
            severity: 'LOW',
            owner: 'test',
            evidence: 'synthetic unit fixture',
            expiresAt: '2099-01-01T00:00:00Z',
          })),
        },
        0,
        {
          authenticated: true,
          role: 'ADMIN',
          scope: 'GLOBAL',
          subject: 'test',
          requestId: 'unit-test',
        },
        'TEST_FIXTURE',
      );
      await expect(
        directory.assertSubmission(
          'jalan-berlubang',
          -6.4,
          106.8,
        ),
      ).resolves.toBeUndefined();
      vi.stubEnv('PUBLIC_REPORTS_ENABLED', 'false');
      await expect(
        directory.assertSubmission(
          'jalan-berlubang',
          -6.4,
          106.8,
        ),
      ).rejects.toMatchObject({
        code: 'PUBLIC_INTAKE_CLOSED',
      });
    },
  );
});
