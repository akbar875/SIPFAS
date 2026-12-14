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
import {
  AdminFeedbackController,
} from '../src/public-feedback.controller.js';

/** Requests with session. */
function requestWithSession(token: string): Request {
  return {
    /** Reads the requested HTTP header for validation or correlation. */
    header(name: string) {
      return name.toLowerCase() === 'cookie'
        ? `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`
        : undefined;
    },
  } as unknown as Request;
}

describe('AdminFeedbackController', () => {
  it(
    'awaits the summary and propagates denied access as a rejected request',
    async () => {
      const identity = createInMemoryIdentityRuntime({
        sessionSecret: 'controller-test-secret',
        users: [
          {
            id: 'admin-allowed',
            email: 'allowed@example.local',
            password: 'development-password',
            role: 'ADMIN',
            scope: 'GLOBAL',
          },
          {
            id: 'admin-denied',
            email: 'denied@example.local',
            password: 'development-password',
            role: 'ADMIN',
            scope: 'GLOBAL',
            permissions: [],
          },
        ],
      });
      const runtime = createInMemoryReportRuntime();
      const controller = new AdminFeedbackController(
        runtime.feedback,
        identity.service,
      );
      const allowed = await identity.service.login(
        'allowed@example.local',
        'development-password',
        'req-allowed',
      );
      const denied = await identity.service.login(
        'denied@example.local',
        'development-password',
        'req-denied',
      );

      await expect(
        controller.summary(requestWithSession(denied.token)),
      ).rejects.toMatchObject({
        code: 'ACCESS_FORBIDDEN',
      });
      await expect(
        controller.summary(requestWithSession(allowed.token)),
      ).resolves.toMatchObject({
        data: { totalRatings: 0, pendingModeration: 0 },
      });
    },
  );
});
