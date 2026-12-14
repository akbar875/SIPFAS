import assert from 'node:assert/strict';
import {
  readFile,
  mkdir,
  writeFile,
  unlink,
  lstat,
} from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import {
  validateRuntimeConfiguration,
} from '../apps/api-gateway/dist/runtime-configuration.js';
import {
  loadInternalIdentities,
  loadFieldResources,
} from '../apps/api-gateway/dist/operational-configuration.js';
import {
  createReportDataSource,
} from
  '../apps/report-service/dist/infrastructure/persistence/data-source.js';

assert(
  process.argv[2] === '--config' && process.argv[3],
  'Gunakan --config PATH menuju environment produksi privat.',
);
const configuration = parseEnv(await readFile(process.argv[3], 'utf8'));
assert.equal(
  configuration.SIPFAS_ENVIRONMENT,
  'production',
  'Preflight memerlukan konfigurasi mode production.',
);
Object.assign(process.env, configuration);
validateRuntimeConfiguration(process.env);
const users = loadInternalIdentities(
  process.env.INTERNAL_IDENTITIES_FILE,
);
const resources = loadFieldResources(process.env.FIELD_RESOURCES_FILE);
assert(
  users && resources?.length,
  'Gunakan direktori identitas dan resource nyata.',
);
for (const resource of resources.filter((item) => item.active))
  assert(
    users.some(
      (user) =>
        user.id === resource.userId &&
        user.role === 'OFFICER' &&
        user.scope === resource.agencyId,
    ),
    'Resource aktif harus mempunyai akun petugas pada dinas yang sama.',
  );
assert(
  (await lstat(configuration.OBJECT_STORAGE_PATH)).isDirectory(),
  'Direktori media belum tersedia.',
);
const probe = join(
  configuration.OBJECT_STORAGE_PATH,
  `.preflight-${randomUUID()}`,
);
try {
  await writeFile(probe, 'storage probe', { flag: 'wx', mode: 0o600 });
} finally {
  await unlink(probe).catch(() => {});
}
const dataSource = createReportDataSource();
try {
  await dataSource.initialize();
  assert.equal(
    await dataSource.showMigrations(),
    false,
    'Migrasi belum seluruhnya diterapkan.',
  );
  await dataSource.query('SELECT postgis_lib_version()');
  const role = (
    await dataSource.query(
      (
        "SELECT rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE " +
        "rolname=current_user"
      ),
    )
  )[0];
  assert(
    role && !role.rolsuper && !role.rolcreatedb && !role.rolcreaterole,
    'Gunakan akun runtime database berhak terbatas, terpisah dari migrasi.',
  );
  const records = await dataSource.query(
    `
        SELECT key, value, version
        FROM operations_records
        WHERE key = 'CATALOG:main' OR key = 'SECURITY:main'
        OR key LIKE 'SERVICE_OPERATIONS:%'
    `,
  );
  const catalog = records.find((item) => item.key === 'CATALOG:main');
  assert(
    catalog?.version > 0 && catalog.value.pilot,
    'Tetapkan dan simpan wilayah/kategori pilot terlebih dahulu.',
  );
  const activeAgencies = new Set(
    catalog.value.categories
      .filter(
        (category) =>
          category.active &&
          (!catalog.value.pilot.categoryIds.length ||
            catalog.value.pilot.categoryIds.includes(category.id)),
      )
      .map((category) => category.departmentId),
  );
  assert(
    activeAgencies.size > 0,
    'Sedikitnya satu kategori pilot harus aktif.',
  );
  for (const agencyId of activeAgencies) {
    const policy = records.find(
      (item) => item.key === `SERVICE_OPERATIONS:${agencyId}`,
    )?.value.capacity;
    assert(
      policy &&
        policy.weeklyUnits >= policy.reserveP3 + policy.reserveP4 &&
        policy.reserveP3 > 0 &&
        policy.reserveP4 > 0,
      'Setiap dinas pilot memerlukan kapasitas dasar dan cadangan P3/P4.',
    );
    assert(
      resources.some(
        (resource) => resource.active && resource.agencyId === agencyId,
      ),
      'Setiap dinas pilot memerlukan petugas aktif.',
    );
    assert(
      users.some(
        (user) => user.role === 'SUPERVISOR' && user.scope === agencyId,
      ),
      'Setiap dinas pilot memerlukan supervisor pada scope dinas.',
    );
  }
  const entries =
    records.find((item) => item.key === 'SECURITY:main')?.value.entries ??
    [];
  const gates = [
    'authorization',
    'upload',
    'dependency-scan',
    'secret-scan',
    'backup-restore',
    'uat',
    'load-test',
    'rollback',
  ];
  const pendingGates = gates.filter(
    (id) =>
      !entries.some(
        (entry) =>
          entry.id === id &&
          entry.kind === 'GATE' &&
          entry.status === 'VERIFIED' &&
          entry.owner &&
          entry.evidence &&
          Date.parse(entry.expiresAt ?? '') > Date.now(),
      ),
  );
  const blockers = entries.filter(
    (entry) =>
      entry.status !== 'CLOSED' &&
      (entry.kind === 'INCIDENT' ||
        ['HIGH', 'CRITICAL'].includes(entry.severity)),
  );
  const result = {
    checkedAt: new Date().toISOString(),
    technicalChecksPassed: true,
    releaseApproved: pendingGates.length === 0 && blockers.length === 0,
    pendingGates,
    openBlockers: blockers.length,
    intakeEnabled: configuration.PUBLIC_REPORTS_ENABLED === 'true',
    note:
      'Persetujuan gate harus berdasarkan bukti kandidat rilis dan UAT ' +
      'petugas; preflight tidak membuat bukti atau persetujuan ' +
      'otomatis.',
  };
  await mkdir('.tmp', { recursive: true });
  await writeFile(
    '.tmp/production-preflight.json',
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result));
  if (process.argv.includes('--require-release-approval'))
    assert(
      result.releaseApproved,
      'Gate rilis belum seluruhnya disetujui.',
    );
} finally {
  if (dataSource.isInitialized) await dataSource.destroy();
}
