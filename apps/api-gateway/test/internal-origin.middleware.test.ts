import type { Request, Response } from 'express';
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  internalOriginMiddleware,
} from '../src/internal-origin.middleware.js';

/** Runs middleware. */
function runMiddleware(
  headers: Record<string, string>,
  method = 'POST',
  path = '/api/v1/admin/auth/login',
) {
  const request = {
    method,
    path,
    /** Reads the requested HTTP header for validation or correlation. */
    header: (name: string) => headers[name.toLowerCase()],
  } as unknown as Request;
  const response = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  } as unknown as Response;
  const next = vi.fn();
  internalOriginMiddleware(
    request,
    response,
    next,
  );
  return { response, next };
}

describe('internalOriginMiddleware', () => {
  it.each([
    '/api/v1/public/tracking/sessions',
    '/api/v1/public/tracking/feedback',
    '/api/v1/public/tracking/follow-ups',
    '/api/v1/ADMIN/auth/logout',
  ])('rejects hostile mutation origins on %s', (path) => {
    const { next, response } = runMiddleware(
      { origin: 'https://hostile.example' },
      'POST',
      path,
    );
    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
  });
  const originalAdminOrigin = process.env.ADMIN_ORIGIN;
  const originalWebOrigin = process.env.WEB_ORIGIN;

  afterEach(() => {
    if (originalAdminOrigin === undefined)
      delete process.env.ADMIN_ORIGIN;
    else process.env.ADMIN_ORIGIN = originalAdminOrigin;
    if (originalWebOrigin === undefined)
      delete process.env.WEB_ORIGIN;
    else process.env.WEB_ORIGIN = originalWebOrigin;
  });

  it(
    'allows the direct admin origin and the documented web proxy origin',
    () => {
      process.env.ADMIN_ORIGIN = 'http://localhost:3001';
      process.env.WEB_ORIGIN = 'http://localhost:3002';

      for (const origin of [
        'http://localhost:3001',
        'http://localhost:3002',
      ]) {
        const { next, response } = runMiddleware({ origin });
        expect(next).toHaveBeenCalledOnce();
        expect(response.status).not.toHaveBeenCalled();
      }
    },
  );

  it('rejects an untrusted origin', () => {
    process.env.ADMIN_ORIGIN = 'http://localhost:3001';
    process.env.WEB_ORIGIN = 'http://localhost:3002';

    const { next, response } = runMiddleware(
      { origin: 'http://evil.test' },
    );

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining(
        {
          error: expect.objectContaining(
            { code: 'ACCESS_FORBIDDEN' },
          ),
        },
      ),
    );
  });

  it((
    "still rejects cross-site fetches even when the origin header is " +
    "present"
  ), () => {
    process.env.ADMIN_ORIGIN = 'http://localhost:3001';
    process.env.WEB_ORIGIN = 'http://localhost:3002';

    const { next, response } = runMiddleware({
      origin: 'http://localhost:3002',
      'sec-fetch-site': 'cross-site',
    });

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
  });
});
