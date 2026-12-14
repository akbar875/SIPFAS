import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  expiredSessionCookie,
  sessionCookie,
} from '../src/admin-auth.js';
import {
  trackingSessionCookie,
} from '../src/public-tracking.controller.js';

describe('session cookie security', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-27T00:00:00.000Z'));
    vi.stubEnv('SIPFAS_ENVIRONMENT', 'production');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it((
    "scopes the admin session cookie to API routes with production " +
    "protections"
  ), () => {
    const cookie = sessionCookie(
      'secret token',
      '2026-09-27T01:00:00.000Z',
    );

    expect(cookie).toContain('sipfas_admin_session=secret%20token');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/v1');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=3600');
    expect(cookie).toContain('Secure');
  });

  it('expires the admin cookie with the same restricted path', () => {
    const cookie = expiredSessionCookie();

    expect(cookie).toContain('Path=/api/v1');
    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('Secure');
  });

  it('scopes the public tracking session to tracking endpoints only', () => {
    const cookie = trackingSessionCookie({
      sessionId: 'track/session',
      reportId: 'report-1',
      createdAt: '2026-09-27T00:00:00.000Z',
      expiresAt: '2026-09-27T01:00:00.000Z',
    });

    expect(cookie).toContain(
      'sipfas_tracking_session=track%2Fsession',
    );
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/v1/public/tracking');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=3600');
    expect(cookie).toContain('Secure');
  });
});
