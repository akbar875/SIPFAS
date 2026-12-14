import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { TOTP } from 'otpauth';
import { createInMemoryIdentityRuntime } from '../src/index.js';

const secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
afterEach(() => vi.useRealTimers());
describe('MFA and idle sessions', () => {
  it((
    "requires a valid code and rejects replay without issuing another " +
    "session"
  ), async () => {
    const service = createInMemoryIdentityRuntime({
      email: 'mfa@example.test',
      password: 'correct-password',
      totpSecret: secret,
    }).service;
    await expect(
      service.login(
        'mfa@example.test',
        'wrong-password',
        'test',
      ),
    ).rejects.toMatchObject({ code: 'ADMIN_LOGIN_INVALID' });
    await expect(
      service.login(
        'mfa@example.test',
        'correct-password',
        'test',
      ),
    ).rejects.toMatchObject({ code: 'ADMIN_MFA_REQUIRED' });
    await expect(
      service.login(
        'mfa@example.test',
        'correct-password',
        'test',
        'invalid',
      ),
    ).rejects.toMatchObject({ code: 'ADMIN_LOGIN_INVALID' });
    const token = new TOTP({ secret }).generate();
    const login = await service.login(
      'mfa@example.test',
      'correct-password',
      'test',
      token,
    );
    expect(
      service.authenticate(login.token, 'test').role,
    ).toBe('ADMIN');
    await expect(
      service.login(
        'mfa@example.test',
        'correct-password',
        'test',
        token,
      ),
    ).rejects.toMatchObject({ code: 'ADMIN_LOGIN_INVALID' });
  });
  it((
    "expires after 30 minutes idle while enforcing the absolute 8 hour " +
    "limit"
  ), async () => {
    const service = createInMemoryIdentityRuntime({
      email: 'idle@example.test',
      password: 'correct-password',
    }).service;
    const login = await service.login(
      'idle@example.test',
      'correct-password',
      'test',
    );
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 30 * 60 * 1000 + 1);
    expect(
      () => service.authenticate(login.token, 'test'),
    ).toThrow();
    vi.useRealTimers();
    const active = await service.login(
      'idle@example.test',
      'correct-password',
      'test',
    );
    vi.useFakeTimers();
    const start = Date.now();
    for (let minutes = 20; minutes < 480; minutes += 20) {
      vi.setSystemTime(start + minutes * 60_000);
      service.authenticate(active.token, 'test');
    }
    vi.setSystemTime(start + 480 * 60_000 + 1);
    expect(
      () => service.authenticate(active.token, 'test'),
    ).toThrow();
  });
});
