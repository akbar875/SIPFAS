import {
  describe,
  expect,
  it,
} from 'vitest';
import type { Request } from 'express';
import {
  ADMIN_SESSION_COOKIE,
  createInMemoryIdentityRuntime,
} from '@sipfas/identity-service';
import {
  createInMemoryReportRuntime,
} from '@sipfas/report-service';
import { Permission } from '@sipfas/shared-types';
import {
  SupervisorAuditController,
} from '../src/supervisor-audit.controller.js';

/** Requests with session. */
function requestWithSession(token?: string): Request {
  return {
    /** Reads the requested HTTP header for validation or correlation. */
    header(name: string) {
      if (name.toLowerCase() === 'cookie' && token)
        return `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`;
      return undefined;
    },
  } as unknown as Request;
}

describe('SupervisorAuditController', () => {
  it((
    "requires authentication and the Supervisor role at the gateway " +
    "boundary"
  ), async () => {
    const identity = createInMemoryIdentityRuntime({
      sessionSecret: 'controller-test-secret',
      users: [
        {
          id: 'supervisor-1',
          email: 'supervisor@example.local',
          password: 'development-password',
          role: 'SUPERVISOR',
          scope: 'pupr',
          permissions: [Permission.AUDIT_OPERATIONAL_READ],
        },
        {
          id: 'officer-1',
          email: 'officer@example.local',
          password: 'development-password',
          role: 'OFFICER',
          scope: 'pupr',
          permissions: [],
        },
      ],
    });
    const runtime = createInMemoryReportRuntime();
    const controller = new SupervisorAuditController(
      runtime.audit,
      identity.service,
    );
    const supervisor = await identity.service.login(
      'supervisor@example.local',
      'development-password',
      'req-supervisor',
    );
    const officer = await identity.service.login(
      'officer@example.local',
      'development-password',
      'req-officer',
    );

    await expect(
      controller.list(requestWithSession(supervisor.token)),
    ).resolves.toMatchObject({
      data: [],
      meta: { page: 1, pageSize: 20 },
    });
    await expect(
      controller.list(requestWithSession(officer.token)),
    ).rejects.toMatchObject({
      code: 'ACCESS_FORBIDDEN',
    });
    expect(() => controller.list(requestWithSession())).toThrowError(
      expect.objectContaining({
        code: 'AUTHENTICATION_REQUIRED',
      }),
    );
  });
});
