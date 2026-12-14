import assert from 'node:assert/strict';
import { randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import pg from 'pg';
import { Secret } from 'otpauth';
import {
  createReportDataSource,
} from '../apps/report-service/dist/infrastructure/persistence/data-source.js';
import {
  defaultDynamicResources,
  postgresSql,
} from '../apps/report-service/dist/index.js';
import { OperationsStore } from '../apps/api-gateway/dist/operations-store.js';
import {
  WorkflowDirectory,
} from '../apps/api-gateway/dist/workflow-directory.js';

assert(
  process.argv[2] === '--config' && process.argv[3],
  'Gunakan --config FILE untuk koneksi cluster PostgreSQL uji lokal.',
);
const source = parseEnv(readFileSync(process.argv[3], 'utf8'));
const adminUrl = new URL(source.TEST_DATABASE_URL);
assert(
  ['localhost', '127.0.0.1'].includes(adminUrl.hostname) &&
    adminUrl.pathname.startsWith('/sipfas_pilot_test'),
  'Hanya cluster uji lokal yang diperbolehkan.',
);
adminUrl.pathname = '/postgres';
const id = String(Date.now());
const root = resolve(`.tmp/verification-${id}`);
mkdirSync(root, { recursive: true, mode: 0o700 });
/** Saves prepare local verification data for the caller. */
const save = (name, value) =>
  writeFileSync(resolve(root, name), value, { mode: 0o600, flag: 'wx' });
/** Reads a text setting from the environment. */
const envText = (value) =>
  Object.entries(value)
    .map(([key, text]) => `${key}=${String(text).replaceAll('\\', '/')}`)
    .join('\n') + '\n';
const admin = new pg.Client({
  connectionString: adminUrl.toString(),
  connectionTimeoutMillis: 5000,
});
await admin.connect();
const role = `sipfas_verify_${id}`,
  password = randomBytes(24).toString('hex');
// Identifiers and password are generated locally from fixed
// prefixes/digits/hex.
await admin.query(
  `CREATE ROLE ${
    role
  } LOGIN PASSWORD '${
    password
  }' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION`,
);
const databases = {};
try {
  for (const kind of ['runtime', 'http', 'release', 'restore']) {
    const name =
      kind === 'restore'
        ? `sipfas_pilot_test_restore_${id}`
        : `sipfas_pilot_test_${kind}_${id}`;
    await admin.query(`CREATE DATABASE ${name}`);
    const migrationUrl = new URL(adminUrl);
    migrationUrl.pathname = `/${name}`;
    const runtimeUrl = new URL(migrationUrl);
    runtimeUrl.username = role;
    runtimeUrl.password = password;
    databases[kind] = runtimeUrl.toString();
    if (kind !== 'restore') {
      process.env.DATABASE_URL = migrationUrl.toString();
      process.env.SIPFAS_ENVIRONMENT = 'test';
      const ds = createReportDataSource();
      await ds.initialize();
      try {
        await ds.runMigrations({ transaction: 'all' });
        await ds.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
        await ds.query(
          'GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES ' +
            `IN SCHEMA public TO ${role}`,
        );
        await ds.query(
          `GRANT USAGE,SELECT,UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${
            role
          }`,
        );
      } finally {
        await ds.destroy();
      }
    }
  }
} finally {
  await admin.end();
}
save('runtime.env', envText({ TEST_DATABASE_URL: databases.runtime }));
save('http.env', envText({ TEST_DATABASE_URL: databases.http }));
const mediaPath = resolve(root, 'media');
mkdirSync(mediaPath, { mode: 0o700 });
const loginPassword = randomBytes(18).toString('base64url');
const users = [
  ['qa-admin', 'admin', 'ADMIN', 'GLOBAL'],
  ['qa-supervisor', 'supervisor', 'SUPERVISOR', 'pupr'],
  ['officer-dimas', 'officer', 'OFFICER', 'pupr'],
].map(([userId, label, userRole, scope]) => {
  const salt = randomBytes(16);
  return {
    id: userId,
    email: `${label}@verification.test`,
    role: userRole,
    scope,
    passwordHash: `${
      salt.toString('hex')
    }.${
      scryptSync(loginPassword, salt, 64).toString('hex')
    }`,
    ...(userRole !== 'OFFICER'
      ? { totpSecret: new Secret({ size: 20 }).base32 }
      : {}),
  };
});
save('identities.json', JSON.stringify(users, null, 2));
save(
  'browser-credentials.json',
  JSON.stringify(
    {
      password: loginPassword,
      users: users.map(({ passwordHash: _hash, ...user }) => user),
    },
    null,
    2,
  ),
);
const resource = structuredClone(
  defaultDynamicResources.find((item) => item.resourceId === 'resource-dimas'),
);
resource.displayName = 'Petugas Verifikasi';
save('field-resources.json', JSON.stringify([resource], null, 2));
const configuration = {
  SIPFAS_ENVIRONMENT: 'production',
  DATABASE_URL: databases.release,
  OBJECT_STORAGE_PATH: mediaPath,
  WEB_ORIGIN: 'https://localhost:3443',
  ADMIN_ORIGIN: 'https://localhost:3443',
  INTERNAL_IDENTITIES_FILE: resolve(root, 'identities.json'),
  FIELD_RESOURCES_FILE: resolve(root, 'field-resources.json'),
  PUBLIC_REPORTS_ENABLED: 'false',
  RUN_DATABASE_MIGRATIONS: 'false',
  ...Object.fromEntries(
    [
      'ADMIN_SESSION_SECRET',
      'TRACKING_TOKEN_HMAC_SECRET',
      'CONTACT_LOOKUP_HMAC_SECRET',
      'RECOVERY_CODE_HMAC_SECRET',
    ].map((key) => [key, randomBytes(32).toString('hex')]),
  ),
};
save('production.env', envText(configuration));
const client = new pg.Client({ connectionString: databases.release });
await client.connect();
try {
  const store = new OperationsStore({
    /** Runs the supplied database query and returns the result. */
    query: (sql, values = []) =>
      client.query(postgresSql(sql), values).then((result) => result.rows),
  });
  const directory = new WorkflowDirectory(store),
    catalog = await directory.catalog();
  const actor = {
    authenticated: true,
    role: 'ADMIN',
    subject: 'qa-admin',
    scope: 'GLOBAL',
    requestId: 'verification-setup',
  };
  catalog.value.allowCustomCategories = false;
  catalog.value.pilot = {
    name: 'Staging lokal verifikasi',
    west: 106.7,
    east: 106.9,
    south: -6.5,
    north: -6.3,
    categoryIds: ['jalan-berlubang'],
  };
  await directory.save(actor, catalog.value, catalog.version);
  await store.put(
    'SERVICE_OPERATIONS:pupr',
    {
      capacity: {
        weeklyUnits: 10,
        reserveP3: 2,
        reserveP4: 2,
        surgeUnits: 0,
        surgeUntil: null,
        approvalReference: 'Kapasitas data sintetis verifikasi lokal.',
      },
      plans: [],
    },
    0,
    actor,
    'VERIFICATION_SETUP',
  );
} finally {
  await client.end();
}
const restoreUrl = new URL(adminUrl);
restoreUrl.pathname = new URL(databases.restore).pathname;
save(
  'backup.env',
  envText({
    DATABASE_URL: databases.release,
    RESTORE_TEST_DATABASE_URL: restoreUrl.toString(),
    OBJECT_STORAGE_PATH: mediaPath,
    RESTORE_MEDIA_PATH: resolve(root, 'restored-media'),
    BACKUP_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    PG_WSL_ROOT: '/mnt/d/TugasMagang/.tmp/pgtools/root',
    PG_WSL_DISTRO: 'Ubuntu',
  }),
);
writeFileSync(
  '.tmp/current-verification.json',
  JSON.stringify({ root, preparedAt: new Date().toISOString() }, null, 2),
);
console.log(
  'Isolated verification prepared: ' +
    `${root}` +
    '. Credentials are stored privately; no operational database was ' +
    'modified.',
);
