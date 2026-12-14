import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOTP } from 'otpauth';
const root = process.argv[2];
const credentials = JSON.parse(
  readFileSync(`${root}/browser-credentials.json`, 'utf8'),
);
const base = 'https://localhost:3443/api/v1';
let checks = 0;
/** Resolves call for verify production auth. */
async function call(
  path,
  { body, cookie, status = 200, origin = 'https://localhost:3443' } = {},
) {
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(origin ? { Origin: origin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(
    response.status,
    status,
    `${path}: unexpected HTTP status`,
  );
  checks++;
  return {
    response,
    value: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}
const admin = credentials.users.find((user) => user.role === 'ADMIN');
await call('/admin/auth/login', {
  body: { email: admin.email, password: 'WrongPassword123!' },
  status: 401,
});
const missing = await call('/admin/auth/login', {
  body: { email: admin.email, password: credentials.password },
  status: 401,
});
assert.equal(missing.value.error.code, 'ADMIN_MFA_REQUIRED');
assert(!missing.cookie);
const code = new TOTP({ secret: admin.totpSecret }).generate();
const login = await call('/admin/auth/login', {
  body: { email: admin.email, password: credentials.password, otp: code },
  status: 201,
});
assert(login.response.headers.get('set-cookie').includes('Secure'));
assert(login.response.headers.get('set-cookie').includes('HttpOnly'));
await call('/admin/auth/login', {
  body: { email: admin.email, password: credentials.password, otp: code },
  status: 401,
});
await call('/admin/auth/logout', {
  body: {},
  cookie: login.cookie,
  origin: null,
  status: 403,
});
await call('/admin/auth/logout', {
  body: {},
  cookie: login.cookie,
  origin: 'https://hostile.example',
  status: 403,
});
await call('/admin/auth/me', { cookie: login.cookie });
await call('/admin/auth/logout', {
  body: {},
  cookie: login.cookie,
  status: 201,
});
await call('/admin/auth/me', { cookie: login.cookie, status: 401 });
for (const role of ['SUPERVISOR', 'OFFICER']) {
  const user = credentials.users.find((item) => item.role === role);
  const session = await call('/admin/auth/login', {
    body: {
      email: user.email,
      password: credentials.password,
      ...(user.totpSecret
        ? { otp: new TOTP({ secret: user.totpSecret }).generate() }
        : {}),
    },
    status: 201,
  });
  assert.equal(session.value.role, role);
  await call('/internal/profile', { cookie: session.cookie });
  await call('/admin/master', { cookie: session.cookie, status: 403 });
  await call('/admin/auth/logout', {
    body: {},
    cookie: session.cookie,
    status: 201,
  });
}
assert(!(await call('/public/catalog')).value.categories.length);
console.log(
  'Production HTTPS auth passed: ' +
    `${checks}` +
    ' requests; MFA required/replay blocked, Secure HttpOnly cookies,' +
    ' CSRF, role boundaries, logout revocation, closed public intake.',
);
