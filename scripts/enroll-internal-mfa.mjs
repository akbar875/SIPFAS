import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Secret, TOTP } from 'otpauth';

const [source, destination, enrollmentFile] = process.argv.slice(2);
assert(
  source && destination && enrollmentFile,
  'Gunakan: node scripts/enroll-internal-mfa.mjs IDENTITIES_INPUT ' +
    'IDENTITIES_OUTPUT PRIVATE_ENROLLMENT_OUTPUT',
);
const users = JSON.parse(readFileSync(source, 'utf8'));
assert(
  Array.isArray(users) && users.length,
  'Direktori identitas tidak valid.',
);
const enrollment = [];
for (const user of users) {
  if (!['ADMIN', 'SUPERVISOR'].includes(user.role)) continue;
  user.totpSecret ??= new Secret({ size: 20 }).base32;
  enrollment.push({
    userId: user.id,
    email: user.email,
    enrollmentUri: new TOTP({
      issuer: 'SIPFAS',
      label: user.email,
      secret: user.totpSecret,
    }).toString(),
  });
}
// Refuse overwrite. Enrollment material must be delivered privately by the
// operator.
writeFileSync(destination, JSON.stringify(users, null, 2), {
  flag: 'wx',
  mode: 0o600,
});
writeFileSync(enrollmentFile, JSON.stringify(enrollment, null, 2), {
  flag: 'wx',
  mode: 0o600,
});
console.log(
  (
    "MFA configuration and private enrollment material created. No secrets " +
    "were printed."
  ),
);
