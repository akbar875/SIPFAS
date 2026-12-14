import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import {
  createPostgreSqlReportRuntime,
  postgresSql,
} from '../apps/report-service/dist/index.js';
import { OperationsStore } from '../apps/api-gateway/dist/operations-store.js';
if (process.argv.length > 2) {
  if (process.argv.length !== 4 || process.argv[2] !== '--config')
    throw new Error(
      'Gunakan --config PATH untuk membaca konfigurasi privat.',
    );
  const configuration = parseEnv(readFileSync(process.argv[3], 'utf8'));
  process.env.TEST_DATABASE_URL = configuration.TEST_DATABASE_URL ?? '';
}
if (!process.env.TEST_DATABASE_URL)
  throw new Error(
    (
      "TEST_DATABASE_URL wajib menunjuk database PostgreSQL/PostGIS " +
      "pengujian terisolasi."
    ),
  );
const url = new URL(process.env.TEST_DATABASE_URL);
if (!url.pathname.startsWith('/sipfas_pilot_test'))
  throw new Error(
    'Nama database pengujian harus diawali sipfas_pilot_test. Jangan ' +
      'gunakan database operasional.',
  );
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.SIPFAS_ENVIRONMENT = 'test';
const secret = 'postgres-integration-contact-key';
let runtime;
/** Closes verify pilot postgres data for the caller. */
async function close() {
  if (!runtime) return;
  await runtime.writerLease.query('SELECT pg_advisory_unlock(741923601)');
  await runtime.writerLease.release();
  await runtime.dataSource.destroy();
  runtime = undefined;
}
const actor = {
  authenticated: true,
  subject: 'test-admin',
  role: 'ADMIN',
  scope: 'GLOBAL',
  requestId: randomUUID(),
};
try {
  runtime = await createPostgreSqlReportRuntime({
    contactLookupSecret: secret,
    runMigrations: true,
  });
  const sql = {
    /** Runs the supplied database query and returns the result. */
    query: (query, parameters = []) =>
      runtime.dataSource.query(postgresSql(query), [...parameters]),
  };
  let store = new OperationsStore(sql);
  const key = `TEST:${randomUUID()}`;
  const record = await store.put(
    key,
    { name: 'Durable catalog or profile' },
    0,
    actor,
    'TEST_CREATE',
  );
  assert.equal(record.version, 1);
  await assert.rejects(
    store.put(key, { name: 'stale' }, 0, actor, 'TEST_STALE'),
    {
      code: 'STATE_TRANSITION_CONFLICT',
    },
  );
  const concurrent = await Promise.allSettled([
    store.put(key, { name: 'first' }, 1, actor, 'TEST_UPDATE'),
    store.put(key, { name: 'second' }, 1, actor, 'TEST_UPDATE'),
  ]);
  assert.equal(
    concurrent.filter((result) => result.status === 'fulfilled').length,
    1,
  );
  assert.equal((await store.get(key, {})).version, 2);
  const command = {
    idempotencyKey: randomUUID(),
    categoryId: 'jalan-berlubang',
    description: 'Laporan untuk pengujian persistensi pilot.',
    address: 'Jalan Pengujian, Depok',
    latitude: -6.4,
    longitude: 106.8,
    reporter: {
      fullName: 'Penguji',
      phone: '08123456789',
      email: 'test@example.local',
    },
    mediaIds: ['test-media'],
  };
  const created = await runtime.service.execute(
    { ...actor, role: 'PUBLIC', authenticated: false, subject: null },
    command,
  );
  await runtime.admin.verify(actor, created.report.reportId, {
    categoryId: command.categoryId,
    priority: 'SEDANG',
  });
  const agencies = [
    { agencyId: 'pupr', agencyName: 'PUPR', divisionId: 'jalan' },
  ];
  const routed = await runtime.dynamicAssignment.route(
    actor,
    created.report.reportId,
    agencies,
    `${command.idempotencyKey}-route`,
  );
  const workstreamId = routed[0].workstreamId;
  await runtime.dynamicAssignment.assignInspection(
    { ...actor, role: 'SUPERVISOR' },
    workstreamId,
    ['resource-dimas'],
    `${command.idempotencyKey}-inspection`,
  );
  await close();
  runtime = await createPostgreSqlReportRuntime({
    contactLookupSecret: secret,
  });
  store = new OperationsStore(sql);
  assert.equal((await store.get(key, {})).version, 2);
  assert.equal(
    (await store.audit()).filter((event) => event.resourceId === key)
      .length,
    2,
  );
  const streams = runtime.dynamicAssignment.listWorkstreams(
    actor,
    created.report.reportId,
  );
  assert.equal(
    streams[0].inspectionAssignments[0].userId,
    'officer-dimas',
  );
  assert.equal(streams[0].workstreamId, workstreamId);
  const replayed = await runtime.dynamicAssignment.route(
    actor,
    created.report.reportId,
    agencies,
    `${command.idempotencyKey}-route`,
  );
  assert.equal(replayed[0].workstreamId, workstreamId);
  assert.equal(
    runtime.dynamicAssignment.listWorkstreams(
      actor,
      created.report.reportId,
    ).length,
    1,
  );
  assert.equal(
    (
      await runtime.admin.list(actor, {
        page: 1,
        pageSize: 20,
        search: created.report.reportNumber,
      })
    ).total,
    1,
  );
  await assert.rejects(
    createPostgreSqlReportRuntime({ contactLookupSecret: secret }),
    /satu proses API/,
  );
  process.stdout.write(
    'PostgreSQL verification passed: migrations, CAS concurrency, ' +
      'audit, report persistence, workflow restart and single-writer ' +
      'enforcement.\n',
  );
} finally {
  await close();
}
