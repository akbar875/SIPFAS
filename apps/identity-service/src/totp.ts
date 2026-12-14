import { TOTP } from 'otpauth';

/** Converts the supplied time to the current TOTP step counter. */
export function totpCounter(
  secret: string,
  token: string,
  now = Date.now(),
): number | null {
  if (!/^\d{6}$/.test(token)) return null;
  const totp = new TOTP(
    {
      secret,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    },
  );
  const delta = totp.validate({
    token,
    timestamp: now,
    window: 1,
  });
  return delta === null ? null : Math.floor(now / 30_000) + delta;
}
