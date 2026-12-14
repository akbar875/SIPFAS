import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Request, Response } from 'express';
import type {
  AdminSessionService,
} from '@sipfas/identity-service';
import {
  heavyReadMiddleware,
} from '../src/heavy-read.middleware.js';

describe('expensive read rate limits', () => {
  it('limits an account across different IP addresses and resource IDs', () => {
    const middleware = heavyReadMiddleware({
      /** Checks the request’s credentials before it is handled. */
      authenticate: () => ({
        subject: 'account',
        role: 'ADMIN',
      }),
    } as unknown as AdminSessionService);
    const next = vi.fn(),
      response = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };
    for (let i = 0; i < 241; i++)
      middleware(
        {
          method: 'GET',
          path: `/api/v1/admin/reports/${i}`,
          /**
           * Reads the requested HTTP header for validation or correlation.
           */
          header: () => undefined,
          ip: `192.0.2.${i}`,
        } as unknown as Request,
        response as unknown as Response,
        next,
      );
    expect(next).toHaveBeenCalledTimes(240);
    expect(response.status).toHaveBeenCalledWith(429);
  });
});
