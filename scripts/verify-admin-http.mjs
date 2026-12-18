import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import pg from 'pg';
import { verifyReadLoad } from './verify-read-load.mjs';
mkdirSync('.tmp', { recursive: true });
const portServer = createServer();
portServer.listen(0, '127.0.0.1');
await once(portServer, 'listening');
const port = portServer.address().port;
await new Promise((resolve) => portServer.close(resolve));
const environment = {
  ...process.env,
  PORT: String(port),
  HOST: '127.0.0.1',
  SIPFAS_ENVIRONMENT: 'test',
  NODE_ENV: 'test',
  DATABASE_REQUIRED: 'false',
  OBJECT_STORAGE_REQUIRED: 'false',
  IDENTITY_REQUIRED: 'false',
  TRACKING_REQUIRED: 'false',
  REDIS_REQUIRED: 'false',
  RABBITMQ_REQUIRED: 'false',
  ADMIN_EMAIL: 'admin@pilot.test',
  ADMIN_PASSWORD: 'AdminTest123!',
  ADMIN_SCOPE: 'GLOBAL',
  SUPERVISOR_EMAIL: 'supervisor@pilot.test',
  SUPERVISOR_PASSWORD: 'SupervisorTest123!',
  SUPERVISOR_SCOPE: 'pupr',
  OFFICER_EMAIL: 'officer@pilot.test',
  OFFICER_PASSWORD: 'OfficerTest123!',
  OFFICER_SCOPE: 'pupr',
  ADMIN_ORIGIN: `http://127.0.0.1:${port}`,
  WEB_ORIGIN: `http://127.0.0.1:${port}`,
  ADMIN_SESSION_SECRET: randomBytes(32).toString('hex'),
  TRACKING_TOKEN_HMAC_SECRET: randomBytes(32).toString('hex'),
};
for (const key of [
  'DATABASE_URL',
  'MEDIA_STORAGE',
  'OBJECT_STORAGE_PATH',
  'INTERNAL_IDENTITIES_FILE',
  'FIELD_RESOURCES_FILE',
  'ADMIN_PASSWORD_HASH',
  'SUPERVISOR_PASSWORD_HASH',
  'OFFICER_PASSWORD_HASH',
  'RECOVERY_LINK_DELIVERY_WEBHOOK_URL',
  'RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET',
])
  delete environment[key];
const databaseFlag = process.argv.indexOf('--postgres-config');
const postgres =
  databaseFlag !== -1 || process.argv.includes('--postgres');
const databaseMedia = process.argv.includes('--media-postgres');
assert(
  !databaseMedia || postgres,
  '--media-postgres membutuhkan verifikasi PostgreSQL.',
);
if (postgres) {
  const value =
    databaseFlag === -1
      ? process.env.TEST_DATABASE_URL
      : parseEnv(readFileSync(process.argv[databaseFlag + 1], 'utf8'))
          .TEST_DATABASE_URL;
  if (!value || !new URL(value).pathname.startsWith('/sipfas_pilot_test'))
    throw new Error(
      'HTTP PostgreSQL membutuhkan database khusus sipfas_pilot_test.',
    );
  Object.assign(environment, {
    DATABASE_URL: value,
    RUN_DATABASE_MIGRATIONS: 'true',
    DATABASE_REQUIRED: 'true',
    OBJECT_STORAGE_REQUIRED: 'true',
    OBJECT_STORAGE_PATH: mkdtempSync(
      join(tmpdir(), 'sipfas-http-media-'),
    ),
    CONTACT_LOOKUP_HMAC_SECRET: randomBytes(32).toString('hex'),
    RECOVERY_CODE_HMAC_SECRET: randomBytes(32).toString('hex'),
  });
  if (databaseMedia) environment.MEDIA_STORAGE = 'postgres';
  writeFileSync(
    '.tmp/http-postgres-runtime.env',
    `TEST_DATABASE_URL=${
      value
    }\nOBJECT_STORAGE_PATH=${environment.OBJECT_STORAGE_PATH.replaceAll(
      '\\',
      '/',
    )}\n`,
    { mode: 0o600 },
  );
}
const child = spawn(
  process.execPath,
  [
    '--input-type=module',
    '-e',
    "process.stdout.write('API child started\\n'); await " +
      "import('./apps/api-gateway/dist/main.js');",
  ],
  {
    env: environment,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  },
);
let log = '';
child.stdout.on('data', (data) => {
  log = (log + data).slice(-12000);
});
child.stderr.on('data', (data) => {
  log = (log + data).slice(-12000);
});
const base = `http://127.0.0.1:${port}`;
let checks = 0;
/** Resolves call for verify admin HTTP. */
async function call(
  path,
  {
    method = 'GET',
    body,
    cookie,
    status = 200,
    origin = environment.ADMIN_ORIGIN,
    idempotencyKey = randomUUID(),
  } = {},
) {
  const isMultipart = body instanceof FormData;
  const response = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: {
      ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
      Origin: origin,
      'Idempotency-Key': idempotencyKey,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: isMultipart ? body : JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(
    response.status,
    status,
    `${method} ${path}: ${await response.clone().text()}`,
  );
  checks++;
  return {
    value: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
    headers: response.headers,
  };
}

/** Verifies that the protected attachment is linked to SQL image bytes. */
async function verifyDatabasePhoto(reportId, mediaId, cookie) {
  const client = new pg.Client({
    connectionString: environment.DATABASE_URL,
  });
  await client.connect();
  try {
    const result = await client.query(
      'SELECT attached_report_id, size_bytes, image_bytes ' +
        'FROM media_objects WHERE media_id = $1',
      [mediaId],
    );
    const row = result.rows[0];
    assert.equal(row?.attached_report_id, reportId);
    assert(Buffer.isBuffer(row.image_bytes));
    assert.equal(row.image_bytes.length, Number(row.size_bytes));
    const response = await fetch(
      `${base}/api/v1/internal/media/reports/${reportId}/media/${mediaId}`,
      { headers: { Cookie: cookie }, signal: AbortSignal.timeout(5000) },
    );
    assert.equal(response.status, 200);
    const attachment = await response.json();
    assert.equal(attachment.mimeType, 'image/png');
    assert.deepEqual(
      Buffer.from(attachment.bytesBase64, 'base64'),
      row.image_bytes,
    );
    checks++;
  } finally {
    await client.end();
  }
}
try {
  let ready = false;
  for (let attempt = 0; attempt < 200; attempt++) {
    if (child.exitCode !== null) throw new Error(`API exited: ${log}`);
    try {
      const res = await fetch(`${base}/health/live`, {
        signal: AbortSignal.timeout(500),
      });
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert(ready, `API failed to start: ${log}`);
  await call('/admin/master', { status: 401 });
  const admin = await call('/admin/auth/login', {
    method: 'POST',
    body: {
      email: environment.ADMIN_EMAIL,
      password: environment.ADMIN_PASSWORD,
    },
    status: 201,
  });
  assert(admin.headers.get('set-cookie').includes('HttpOnly'));
  const cookie = admin.cookie;
  for (const payload of [
    "' OR 1=1 --",
    '<img src=x onerror=alert(1)>',
    '${7*7}',
    '../../etc/passwd',
  ]) {
    const result = await call(
      `/internal/reports?search=${encodeURIComponent(payload)}`,
      {
        cookie,
      },
    );
    assert.equal(result.value.total, 0);
  }
  for (const path of [
    '/internal/reports?search=x&search=y',
      '/admin/map/reports?west=106&south=-7&east=107&north=-6&zoom=12' +
        '&categoryId=x&categoryId=y',
    '/internal/reports?search[$ne]=x',
  ])
    await call(path, { cookie, status: 422 });
  await call('/admin/auth/logout', {
    cookie,
    method: 'POST',
    origin: 'https://hostile.example',
    status: 403,
  });
  const supervisor = await call('/admin/auth/login', {
    method: 'POST',
    body: {
      email: environment.SUPERVISOR_EMAIL,
      password: environment.SUPERVISOR_PASSWORD,
    },
    status: 201,
  });
  await call('/admin/master', { cookie: supervisor.cookie, status: 403 });
  const catalog = (await call('/admin/master', { cookie })).value;
  await call('/admin/master', { cookie, method: 'PUT', body: catalog });
  await call('/admin/master', {
    cookie,
    method: 'PUT',
    body: catalog,
    status: 409,
  });
  await call('/admin/master', {
    cookie,
    method: 'PUT',
    body: catalog,
    origin: 'https://hostile.example',
    status: 403,
  });
  await call('/internal/profile', {
    cookie,
    method: 'PUT',
    body: { displayName: 'Pengelola Pilot', phone: '', version: 0 },
  });
  assert.equal(
    (await call('/internal/profile', { cookie })).value.value.displayName,
    'Pengelola Pilot',
  );
  await call('/internal/profile', {
    cookie,
    method: 'PUT',
    body: {
      displayName: 'Pengelola Pilot',
      phone: '',
      version: 1,
      role: 'ADMIN',
    },
    status: 422,
  });
  assert.equal(
    (await call('/admin/security', { cookie })).value.releaseReady,
    false,
  );
  await call('/admin/security/finding-http', {
    cookie,
    method: 'PUT',
    body: {
      kind: 'FINDING',
      title: 'Temuan pengujian HTTP',
      severity: 'LOW',
      status: 'OPEN',
      owner: 'QA',
      evidence: '',
      expiresAt: null,
      version: 0,
    },
  });
  await call('/admin/security/finding-http', {
    cookie: supervisor.cookie,
    method: 'PUT',
    body: {},
    status: 403,
  });
  assert.equal(
    (await call('/public/catalog')).value.categories.length,
    catalog.value.categories.filter((c) => c.active).length,
  );
  await call('/internal/reports?page=1&pageSize=20&filter=overdue', {
    cookie,
  });
  await call('/internal/reports?page=NaN', { cookie, status: 422 });
  await call('/internal/recap?from=2026-10-31&to=2026-10-01', {
    cookie,
    status: 422,
  });
  await call('/internal/performance', { cookie });
  const audit = (await call('/admin/audit-log', { cookie })).value.items;
  assert(audit.some((event) => event.action === 'CATALOG_UPDATED'));
  assert(audit.some((event) => event.action === 'PROFILE_UPDATED'));
  const officer = await call('/admin/auth/login', {
    method: 'POST',
    body: {
      email: environment.OFFICER_EMAIL,
      password: environment.OFFICER_PASSWORD,
    },
    status: 201,
  });
  for (const actor of [admin, supervisor, officer]) {
    await call('/internal/profile', { cookie: actor.cookie });
    await call('/internal/reports?page=1&pageSize=20', {
      cookie: actor.cookie,
    });
  }
  for (const actor of [supervisor, officer])
    await call('/admin/security/sessions', {
      cookie: actor.cookie,
      status: 403,
    });
  await call('/internal/service-operations', {
    cookie: officer.cookie,
    status: 403,
  });
  const operation = (
    await call('/internal/service-operations', { cookie })
  ).value.items.find((item) => item.department.id === 'pupr');
  const operationValue = {
    capacity: {
      weeklyUnits: 10,
      reserveP3: 2,
      reserveP4: 2,
      surgeUnits: 0,
      surgeUntil: null,
      approvalReference: 'Persetujuan kapasitas khusus pengujian HTTP.',
    },
    plans: [],
  };
  await call('/internal/service-operations/pupr', {
    cookie,
    method: 'PUT',
    body: { value: operationValue, version: operation.version },
  });
  await call('/internal/service-operations/pupr', {
    cookie: supervisor.cookie,
    method: 'PUT',
    body: {
      value: {
        ...operationValue,
        capacity: {
          ...operationValue.capacity,
          surgeUnits: 5,
          surgeUntil: '2099-01-01T00:00:00Z',
        },
      },
      version: operation.version + 1,
    },
    status: 403,
  });
  const image =
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD' +
    '6AG1e1JrAAAAEUlEQVQImWPIbM7KbM5igFAAJXIFWT7e/tkAAAAASUVORK5CYII=';
  const initialPhoto = (
    await call('/public/media', {
      method: 'POST',
      status: 201,
      body: {
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/png',
        fileName: 'pilot.png',
        bytesBase64: image,
      },
    })
  ).value.mediaId;
  const created = (
    await call('/public/reports', {
      method: 'POST',
      status: 201,
      body: {
        categoryId: 'jalan-berlubang',
        description:
          'Jalan berlubang memerlukan perbaikan untuk uji HTTP.',
        reporter: {
          fullName: 'Pelapor Pengujian',
          phone: '08123456789',
          email: 'pelapor@pilot.test',
        },
        mediaIds: [initialPhoto],
        location: {
          latitude: -6.4,
          longitude: 106.8,
          fullAddress: 'Jalan Pengujian, Depok',
          locationDetail: 'Di depan kantor pengujian',
          geocodeStatus: 'MANUAL',
        },
      },
    })
  ).value;
  const reportId = created.report.reportId;
  await call(`/officer/tasks/${reportId}`, {
    cookie: officer.cookie,
    status: 403,
  });
  await call(`/admin/reports/${reportId}/verify`, {
    cookie: officer.cookie,
    method: 'POST',
    status: 401,
    body: { categoryId: 'jalan-berlubang', priority: 'TINGGI' },
  });
  await call(
    `/internal/media/reports/${reportId}/media/${initialPhoto}`,
    {
      status: 401,
    },
  );
  await call('/public/tracking/report', { status: 401 });
  if (databaseMedia) await verifyDatabasePhoto(reportId, initialPhoto, cookie);
  await call(`/admin/reports/${reportId}/verify`, {
    cookie,
    method: 'POST',
    status: 201,
    body: {
      categoryId: 'jalan-berlubang',
      priority: 'TINGGI',
      note: 'Validasi uji HTTP.',
    },
  });
  const streams = (
    await call(`/admin/reports/${reportId}/multi-routing`, {
      cookie,
      method: 'PUT',
      body: {
        agencies: [
          { agencyId: 'pupr', agencyName: 'PUPR', divisionId: 'jalan' },
        ],
      },
    })
  ).value;
  const workstreamId = streams[0].workstreamId;
  operationValue.plans.push({
    id: randomUUID(),
    title: 'Pemeliharaan permukaan jalan',
    reportIds: [reportId],
    ownerUserId: operation.officers[0].id,
    status: 'PLANNED',
    targetDate: '2099-01-01',
    evidence: '',
  });
  await call('/internal/service-operations/pupr', {
    cookie: supervisor.cookie,
    method: 'PUT',
    body: { value: operationValue, version: operation.version + 1 },
  });
  await call('/internal/service-operations/pupr', {
    cookie,
    method: 'PUT',
    body: { value: operationValue, version: operation.version },
    status: 409,
  });
  await call(`/internal/reports/${reportId}/escalation`, {
    cookie: officer.cookie,
    method: 'POST',
    status: 403,
    body: { note: 'Perlu koordinasi lintas unit.' },
  });
  await call(`/internal/reports/${reportId}/escalation`, {
    cookie: supervisor.cookie,
    method: 'POST',
    status: 201,
    body: { note: 'Perlu koordinasi anggaran internal pilot.' },
  });
  assert.equal(
    (await call('/internal/reports?focus=escalation', { cookie })).value
      .total,
    1,
  );
  await call(`/internal/reports/${reportId}/escalation/resolve`, {
    cookie,
    method: 'POST',
    status: 201,
    body: {
      note: 'Koordinasi selesai. Lanjutkan pekerjaan sesuai penugasan.',
    },
  });
  assert.equal(
    (await call('/internal/reports?focus=escalation', { cookie })).value
      .total,
    0,
  );
  await call(
    `/internal/supervisor/workstreams/${workstreamId}/inspection-assignments`,
    {
      cookie: supervisor.cookie,
      method: 'POST',
      status: 201,
      body: { resourceIds: ['resource-dimas'] },
    },
  );
  await call(
    `/internal/officer/workstreams/${workstreamId}/inspection/start`,
    {
      cookie: officer.cookie,
      method: 'POST',
      status: 201,
    },
  );
  await call(
    `/internal/officer/workstreams/${workstreamId}/inspection/assessment`,
    {
      cookie: officer.cookie,
      method: 'POST',
      status: 201,
      body: {
        requiredHeadcount: 1,
        estimatedDurationMinutes: 60,
        workZone: 'depok',
        equipmentNote: 'Perlu perbaikan permukaan.',
        requiredSkills: [
          {
            skillId: 'road_repair',
            minimumLevel: 'QUALIFIED',
            requiredCount: 1,
            required: true,
          },
        ],
      },
    },
  );
  const crew = (
    await call(
      `/internal/supervisor/workstreams/${workstreamId}/repair-crews`,
      {
        cookie: supervisor.cookie,
        method: 'POST',
        status: 201,
        body: {
          resourceIds: ['resource-dimas'],
          picResourceId: 'resource-dimas',
          instructionNote: 'Perbaiki dan dokumentasikan pekerjaan.',
          underStaffingReason: null,
        },
      },
    )
  ).value.crew;
  await call(
    `/internal/officer/repair-crews/${crew.crewId}/acknowledge`,
    {
      cookie: officer.cookie,
      method: 'POST',
      status: 201,
    },
  );
  await call(
    `/internal/officer/repair-crews/${crew.crewId}/participation/start`,
    {
      cookie: officer.cookie,
      method: 'POST',
      status: 201,
    },
  );
  await call(`/internal/officer/workstreams/${workstreamId}/work/start`, {
    cookie: officer.cookie,
    method: 'POST',
    status: 201,
  });
  await call(
    `/internal/officer/workstreams/${workstreamId}/work/process-slots/1`,
    {
      cookie: officer.cookie,
      method: 'PUT',
      status: 422,
      body: { mediaIds: [initialPhoto] },
    },
  );
  for (const [index, purpose] of [
    'WORK_BEFORE',
    'WORK_PROGRESS',
    'WORK_AFTER',
  ].entries()) {
    const photoBody = new FormData();
    photoBody.set('purpose', purpose);
    photoBody.set(
      'file',
      new Blob([Buffer.from(image, 'base64')], { type: 'image/png' }),
      `slot-${index + 1}.png`,
    );
    const photo = (
      await call('/internal/media', {
        cookie: officer.cookie,
        method: 'POST',
        status: 201,
        body: photoBody,
      })
    ).value;
    await call(
      `/internal/officer/workstreams/${
        workstreamId
      }/work/process-slots/${
        index + 1
      }`,
      {
        cookie: officer.cookie,
        method: 'PUT',
        body: { mediaIds: [photo.mediaId] },
      },
    );
  }
  await call(
    `/internal/officer/workstreams/${workstreamId}/work/complete`,
    {
      cookie: officer.cookie,
      method: 'POST',
      status: 201,
      body: { lateReason: null },
    },
  );
  assert.equal(
    (
      await call('/internal/reports?focus=verification', {
        cookie: supervisor.cookie,
      })
    ).value.total,
    1,
  );
  await call(`/internal/supervisor/workstreams/${workstreamId}/review`, {
    cookie: supervisor.cookie,
    method: 'POST',
    status: 201,
    body: {
      decision: 'APPROVE',
      note: 'Bukti pekerjaan telah diperiksa.',
    },
  });
  const tracking = await call('/public/tracking/sessions', {
    method: 'POST',
    status: 201,
    body: { trackingTicket: created.trackingTicket },
  });
  await call('/public/tracking/sessions', {
    method: 'POST',
    origin: 'https://hostile.example',
    status: 403,
    body: { trackingTicket: created.trackingTicket },
  });
  await call('/public/tracking/feedback', {
    cookie: tracking.cookie,
    method: 'POST',
    origin: 'https://hostile.example',
    status: 403,
    body: {
      rating: 1,
      comment: 'Tidak diizinkan',
      allowPublicDisplay: true,
    },
  });
  assert.equal(tracking.value.report.status, 'SELESAI');
  for (const suffix of ['', '/download']) {
    const photoResponse = await fetch(
      `${base}/api/v1/public/tracking/media/${initialPhoto}${suffix}`,
      {
        headers: {
          Cookie: tracking.cookie,
          Origin: environment.WEB_ORIGIN,
        },
        signal: AbortSignal.timeout(5000),
      },
    );
    assert.equal(photoResponse.status, 200);
    checks++;
    assert.equal(photoResponse.headers.get('content-type'), 'image/png');
    assert.equal(photoResponse.headers.get('cache-control'), 'no-store');
    assert(
      photoResponse.headers
        .get('content-disposition')
        .startsWith(suffix ? 'attachment;' : 'inline'),
    );
    assert.deepEqual(
      [...new Uint8Array(await photoResponse.arrayBuffer()).slice(0, 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
    );
  }
  assert(
    !JSON.stringify(tracking.value).includes('anggaran internal pilot'),
  );
  const feedback = (
    await call('/public/tracking/feedback', {
      cookie: tracking.cookie,
      method: 'POST',
      status: 201,
      body: {
        rating: 5,
        comment: 'Perbaikan membantu pengguna jalan.',
        allowPublicDisplay: true,
      },
    })
  ).value.data;
  assert.equal(
    (await call('/public/feedback/summary')).value.data.testimonials
      .length,
    0,
  );
  await call(
    `/internal/admin/feedback/${feedback.feedbackId}/moderation`,
    {
      cookie,
      method: 'POST',
      status: 201,
      body: { decision: 'PUBLISH', reason: null },
    },
  );
  const publicSummary = (await call('/public/feedback/summary')).value;
  assert.equal(publicSummary.data.testimonials.length, 1);
  assert(!JSON.stringify(publicSummary).includes('pelapor@pilot.test'));
  assert.equal(
    (await call('/internal/recap', { cookie })).value.completedReports,
    1,
  );
  assert.equal(
    (await call('/internal/performance', { cookie })).value.items[0]
      .completed,
    1,
  );
  const usage = (
    await call('/internal/service-operations', { cookie })
  ).value.items.find((item) => item.department.id === 'pupr').usage;
  assert.equal(
    usage.reduce((sum, item) => sum + item.units, 0),
    1,
  );
  const duplicatePhoto = (
    await call('/public/media', {
      method: 'POST',
      status: 201,
      body: {
        purpose: 'REPORT_INITIAL',
        mimeType: 'image/png',
        fileName: 'duplicate.png',
        bytesBase64: image,
      },
    })
  ).value.mediaId;
  const duplicate = (
    await call('/public/reports', {
      method: 'POST',
      status: 201,
      body: {
        categoryId: 'jalan-berlubang',
        description: 'Laporan duplikat pengujian pada lokasi yang sama.',
        reporter: {
          fullName: 'Pelapor Duplikat',
          phone: '08123456788',
          email: 'duplikat@pilot.test',
        },
        mediaIds: [duplicatePhoto],
        location: {
          latitude: -6.4,
          longitude: 106.8,
          fullAddress: 'Jalan Pengujian, Depok',
          locationDetail: 'Lokasi sama',
          geocodeStatus: 'MANUAL',
        },
      },
    })
  ).value;
  await call(`/public/tracking/media/${duplicatePhoto}`, {
    cookie: tracking.cookie,
    status: 404,
  });
  await call(`/admin/reports/${duplicate.report.reportId}/duplicate`, {
    cookie,
    method: 'POST',
    status: 201,
    body: {
      targetReportId: reportId,
      reason: 'Masalah yang sama telah ditangani pada laporan utama.',
    },
  });
  const duplicateTracking = (
    await call('/public/tracking/sessions', {
      method: 'POST',
      status: 201,
      body: { trackingTicket: duplicate.trackingTicket },
    })
  ).value.report;
  assert.equal(duplicateTracking.duplicateReference.status, 'SELESAI');
  assert.equal(
    duplicateTracking.duplicateReference.reportNumber,
    created.report.reportNumber,
  );
  assert(
    !JSON.stringify(duplicateTracking).includes('pelapor@pilot.test'),
  );
  assert(
    !JSON.stringify(duplicateTracking.duplicateReference).includes(
      reportId,
    ),
  );
  if (process.argv.includes('--load')) {
    const result = await verifyReadLoad(
      base,
      cookie,
      environment.ADMIN_ORIGIN,
    );
    writeFileSync(
      '.tmp/load-test-result.json',
      JSON.stringify(
        {
          ...result,
          adapter: postgres ? 'postgresql' : 'memory',
          createdAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
    process.stdout.write(
      `Read load verification passed: ${JSON.stringify(result)}\n`,
    );
  }
  await call('/admin/security/sessions/supervisor-development/revoke', {
    cookie,
    method: 'POST',
    status: 201,
  });
  await call('/admin/auth/me', {
    cookie: supervisor.cookie,
    status: 401,
  });
  await call('/admin/auth/logout', {
    cookie,
    method: 'POST',
    status: 201,
  });
  await call('/admin/auth/me', { cookie, status: 401 });
  process.stdout.write(
    `Admin HTTP verification passed: ${
      checks
    } requests plus response and audit assertions.\n`,
  );
} finally {
  child.kill();
  await Promise.race([
    once(child, 'exit'),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ]);
}
