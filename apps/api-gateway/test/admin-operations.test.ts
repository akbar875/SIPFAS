import {
  describe,
  expect,
  it,
} from 'vitest';
import type { Request } from 'express';
import {
  createInMemoryIdentityRuntime,
  ADMIN_SESSION_COOKIE,
} from '@sipfas/identity-service';
import { OperationsStore } from '../src/operations-store.js';
import {
  WorkflowDirectory,
  defaultCatalog,
} from '../src/workflow-directory.js';
import {
  AdminOperationsController,
} from '../src/admin-operations.controller.js';
import type {
  RuntimeDependencyHealth,
} from '../src/health.controller.js';
const runtime = {
  databaseConfigured: false,
  objectStorageConfigured: false,
  /** Provides the database operation used by this runtime or test. */
  database: async () => false,
  /** Resolves object storage for admin operations. */
  objectStorage: async () => false,
  configuration: { environment: 'test' },
} as RuntimeDependencyHealth;
/** Prepares admin operations data for the caller. */
async function setup() {
  const identity = createInMemoryIdentityRuntime({
    users: [
      {
        id: 'admin',
        email: 'admin@test.local',
        role: 'ADMIN',
        scope: 'GLOBAL',
        password: 'StrongTest123!',
      },
      {
        id: 'scoped',
        email: 'scoped@test.local',
        role: 'ADMIN',
        scope: 'pupr',
        password: 'StrongTest123!',
      },
      {
        id: 'supervisor',
        email: 'supervisor@test.local',
        role: 'SUPERVISOR',
        scope: 'pupr',
        password: 'StrongTest123!',
      },
      {
        id: 'officer',
        email: 'officer@test.local',
        role: 'OFFICER',
        scope: 'pupr',
        password: 'StrongTest123!',
      },
    ],
  });
  const store = new OperationsStore();
  const directory = new WorkflowDirectory(store);
  const controller = new AdminOperationsController(
    identity.service,
    store,
    directory,
    runtime,
  );
  /** Requests admin operations data for the caller. */
  const request = async (name: string) => {
    const session = await identity.service.login(
      `${name}@test.local`,
      'StrongTest123!',
      'request-test',
    );
    return {
      /** Reads the requested HTTP header for validation or correlation. */
      header: (name: string) =>
        name === 'cookie'
          ? `${ADMIN_SESSION_COOKIE}=${session.token}`
          : undefined,
    } as unknown as Request;
  };
  return {
    store,
    directory,
    controller,
    request,
  };
}
describe('admin operations authorization and persistence contract', () => {
  it(
    'protects global configuration from department admins, ' +
      'supervisors, officers and anonymous requests',
    async () => {
      const { controller, request } = await setup();
      for (const name of ['scoped', 'supervisor', 'officer']) {
        const req = await request(name);
        expect(() => controller.master(req)).toThrow();
        expect(() =>
          controller.saveMaster(
            req,
            { value: defaultCatalog, version: 0 },
          ),
        ).toThrow();
      }
      expect(() =>
        controller.master({
          /**
           * Reads the requested HTTP header for validation or correlation.
           */
          header: () => undefined,
        } as unknown as Request),
      ).toThrow();
    },
  );
  it('saves a master catalog with audit and rejects lost updates', async () => {
    const {
      controller,
      store,
      request,
    } = await setup();
    const req = await request('admin');
    const first = await controller.master(req);
    await controller.saveMaster(req, {
      value: first.value,
      version: first.version,
    });
    await expect(
      controller.saveMaster(
        req,
        { value: first.value, version: first.version },
      ),
    ).rejects.toMatchObject({
      code: 'STATE_TRANSITION_CONFLICT',
    });
    expect(
      (await store.audit()).map((event) => event.action),
    ).toEqual([
      'CATALOG_UPDATED',
    ]);
  });
  it(
    'enforces pilot bounds, enabled categories and catalog references',
    async () => {
      const {
        controller,
        directory,
        request,
      } = await setup();
      const value = structuredClone(defaultCatalog);
      value.pilot = {
        name: 'Pilot Depok',
        west: 106.7,
        east: 106.9,
        south: -6.5,
        north: -6.3,
        categoryIds: ['jalan-berlubang'],
      };
      await controller.saveMaster(
        await request('admin'),
        { value, version: 0 },
      );
      await expect(
        directory.assertSubmission(
          'jalan-berlubang',
          -6.4,
          106.8,
        ),
      ).resolves.toBeUndefined();
      await expect(
        directory.assertSubmission(
          'jalan-berlubang',
          -7,
          106.8,
        ),
      ).rejects.toThrow();
      await expect(
        directory.assertSubmission(
          'lampu-jalan',
          -6.4,
          106.8,
        ),
      ).rejects.toThrow();
      await expect(
        directory.assertRouting('pupr', 'penerangan'),
      ).rejects.toThrow();
    },
  );
  it((
    "stores only the authenticated user profile and rejects role " +
    "escalation"
  ), async () => {
    const { controller, request } = await setup();
    const officer = await request('officer');
    await controller.saveProfile(officer, {
      displayName: 'Petugas Uji',
      phone: '08123456789',
      version: 0,
    });
    expect(
      (await controller.profile(officer)).value.displayName,
    ).toBe(
      'Petugas Uji',
    );
    expect(
      (await controller.profile(
        await request('admin'),
      )).value.displayName,
    ).toBe('admin');
    expect(() =>
      controller.saveProfile(officer, {
        displayName: 'Nama',
        phone: '',
        version: 1,
        role: 'ADMIN',
      }),
    ).toThrow();
  });
  it(
    'requires verification evidence and never treats an empty ' +
      'register as release-ready',
    async () => {
      const { controller, request } = await setup();
      const req = await request('admin');
      expect(
        (await controller.security(req)).releaseReady,
      ).toBe(false);
      const input = {
        kind: 'GATE',
        title: 'Authorization',
        severity: 'HIGH',
        status: 'VERIFIED',
        owner: 'Tim penguji',
        evidence: '',
        expiresAt: null,
        version: 0,
      };
      await expect(
        controller.saveSecurity(
          req,
          'authorization',
          input,
        ),
      ).rejects.toThrow();
      await controller.saveSecurity(req, 'authorization', {
        ...input,
        evidence: 'Test run release SHA abc123, artifact internal 42',
        expiresAt: '2099-01-01T00:00:00Z',
      });
      expect(
        (await controller.security(req)).gates.find(
          (gate) => gate.id === 'authorization',
        )?.passed,
      ).toBe(true);
      await expect(
        controller.saveSecurity(
          await request('supervisor'),
          'authorization',
          input,
        ),
      ).rejects.toThrow();
    },
  );
  it(
    'revokes another account sessions without exposing tokens in audit',
    async () => {
      const {
        controller,
        request,
        store,
      } = await setup();
      const admin = await request('admin');
      const officer = await request('officer');
      await controller.revoke(admin, 'officer');
      await expect(controller.profile(officer)).rejects.toThrow();
      expect(
        JSON.stringify(await store.audit()),
      ).not.toContain('sessionHash');
      expect(
        (await store.audit()).at(-1)?.action,
      ).toBe('USER_SESSIONS_REVOKED');
    },
  );
});
