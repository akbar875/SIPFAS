import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  requestIdMiddleware,
  type RequestWithId,
} from '../src/request-id.middleware.js';

/** Requests request ID data for the caller. */
function request(
  path: string,
  candidate?: string,
): RequestWithId {
  return {
    path,
    /** Reads the requested HTTP header for validation or correlation. */
    header: (
      name: string,
    ) => (name.toLowerCase() === 'x-request-id'
      ? candidate
      : undefined),
  } as unknown as RequestWithId;
}

describe('requestIdMiddleware', () => {
  it('keeps technical request ids out of public response headers', () => {
    const response = { setHeader: vi.fn() };
    const next = vi.fn();
    const publicRequest = request(
      '/api/v1/public/tracking/report',
      'public-client-id',
    );

    requestIdMiddleware(
      publicRequest,
      response as never,
      next,
    );

    expect(publicRequest.requestId).toBe('public-client-id');
    expect(response.setHeader).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it('continues exposing request ids to internal responses', () => {
    const response = { setHeader: vi.fn() };
    const next = vi.fn();
    const internalRequest = request(
      '/api/v1/admin/reports',
      'internal-client-id',
    );

    requestIdMiddleware(
      internalRequest,
      response as never,
      next,
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'X-Request-ID',
      'internal-client-id',
    );
    expect(next).toHaveBeenCalledOnce();
  });
});
