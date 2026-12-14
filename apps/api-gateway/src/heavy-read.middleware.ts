import type {
  NextFunction,
  Request,
  Response,
} from 'express';
import type {
  AdminSessionService,
} from '@sipfas/identity-service';
import { internalActor } from './admin-auth.js';
import {
  requestClientKey,
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';

/**
 * Limits repeated calls to expensive read endpoints by account or client
 * IP.
 */
export function heavyReadMiddleware(identity: AdminSessionService) {
  const limiter = new SlidingWindowRateLimiter(240, 60_000);
  return (
    request: Request,
    response: Response,
    next: NextFunction,
  ): void => {
    if (request.method !== 'GET') return next();
    const group = request.path.match(
      new RegExp(
        '^\\/api\\/v1\\/.*\\/(reports|tasks|map|recap|performance|' +
          'audit-log|resources|crew-recommendations|' +
          'inspection-candidates)(?:\\/|$)',
        'i',
      ),
    )?.[1];
    if (!group) return next();
    let client = `ip:${requestClientKey(request)}`;
    try {
      client = `account:${internalActor(request, identity).subject}`;
    } catch {
      /* The controller still rejects an unauthenticated request. */
    }
    if (!limiter.consume(`${group.toLowerCase()}:${client}`)) {
      response.status(429).json({
        error: {
          code: 'REQUEST_RATE_LIMITED',
          message: 'Terlalu banyak permintaan. Coba lagi beberapa saat.',
        },
      });
      return;
    }
    next();
  };
}
