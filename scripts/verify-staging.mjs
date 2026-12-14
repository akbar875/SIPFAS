import assert from 'node:assert/strict';
// Read-only checks; no login attempts, uploads or operational data writes.
const url = new URL(process.argv[2] ?? '');
assert(
  url.protocol === 'https:' &&
    url.pathname === '/' &&
    !url.username &&
    !url.password,
  'Gunakan HTTPS origin staging tanpa path/kredensial.',
);
/** Fetches path. */
const fetchPath = (path) =>
  fetch(new URL(path, url), {
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
  });
for (const path of ['/', '/admin/', '/api/v1/public/catalog']) {
  const response = await fetchPath(path);
  assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
  for (const header of [
    'strict-transport-security',
    'content-security-policy',
    'x-content-type-options',
    'x-frame-options',
    'referrer-policy',
  ])
    assert(response.headers.get(header), `${path}: ${header} belum tersedia.`);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  if (path.includes('/api/'))
    assert.equal(response.headers.get('cache-control'), 'no-store');
  else
    assert(
      (await response.text()).includes('<html'),
      `${path}: dokumen frontend tidak tersedia.`,
    );
}
for (const path of ['/metrics', '/health/ready', '/health/live'])
  assert.equal(
    (await fetchPath(path)).status,
    404,
    `${path} tidak boleh dibuka proxy publik.`,
  );
assert.equal(
  (await fetchPath('/api/v1/admin/master')).status,
  401,
  'Master harus memerlukan autentikasi.',
);
assert.equal(
  (await fetchPath('/api/v1/internal/profile')).status,
  401,
  'Profil harus memerlukan autentikasi.',
);
console.log(
  'Staging HTTPS headers, frontend, public catalog, private ' +
    'endpoint isolation and anonymous authorization passed.',
);
