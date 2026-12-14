import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import {
  cp,
  mkdir,
  readdir,
  readFile,
  lstat,
  writeFile,
} from 'node:fs/promises';
import { resolve, join, relative, isAbsolute } from 'node:path';
import { parseEnv } from 'node:util';
import pg from 'pg';

// No passwords in command arguments or output. Backup folders contain
// sensitive data.
const [mode, configurationPath, archivePath] = process.argv.slice(2);
assert(
  ['backup', 'restore-test'].includes(mode) &&
    configurationPath &&
    archivePath,
  'Gunakan: node scripts/pilot-backup.mjs backup|restore-test CONFIG ARCHIVE',
);
const config = parseEnv(await readFile(configurationPath, 'utf8'));
const connectionString =
  mode === 'backup'
    ? (config.DATABASE_URL ?? config.TEST_DATABASE_URL)
    : config.RESTORE_TEST_DATABASE_URL;
assert(connectionString, 'Konfigurasi koneksi belum tersedia.');
const url = new URL(connectionString);
if (mode === 'restore-test')
  assert(
    /^\/sipfas_pilot_test_restore[a-zA-Z0-9_]*$/.test(url.pathname),
    'Restore hanya ke database khusus sipfas_pilot_test_restore…',
  );
const archive = resolve(archivePath);
const media = resolve(
  mode === 'backup'
    ? (config.OBJECT_STORAGE_PATH ?? '')
    : (config.RESTORE_MEDIA_PATH ?? ''),
);
assert(
  mode === 'backup'
    ? config.OBJECT_STORAGE_PATH
    : config.RESTORE_MEDIA_PATH,
  'Path media wajib diisi.',
);
/** Checks whether a path is contained within the specified directory. */
const contains = (parent, child) => {
  const path = relative(parent, child);
  return !path || (!path.startsWith('..') && !isAbsolute(path));
};
assert(
  !contains(archive, media) && !contains(media, archive),
  'Arsip dan media harus terpisah.',
);
const client = new pg.Client({
  connectionString,
  connectionTimeoutMillis: 10000,
  application_name: 'sipfas-backup-verification',
});
const started = Date.now();

/** Converts a Windows path to the equivalent path used by the Linux command. */
function linuxPath(path) {
  return path
    .replace(
      /^([a-z]):[\\/]/i,
      (_, drive) => `/mnt/${drive.toLowerCase()}/`,
    )
    .replaceAll('\\', '/');
}
/** Resolves the PostgreSQL executable used by the script. */
async function pgTool(name, args) {
  const environment = {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: url.searchParams.get('sslmode') || 'prefer',
  };
  let executable = join(config.PG_BIN ?? '', name),
    parameters = args;
  if (config.PG_WSL_ROOT) {
    environment.LD_LIBRARY_PATH = `${
      config.PG_WSL_ROOT
    }/usr/lib/x86_64-linux-gnu`;
    environment.WSLENV = [
      environment.WSLENV,
      ...[
        'PGHOST',
        'PGPORT',
        'PGDATABASE',
        'PGUSER',
        'PGPASSWORD',
        'PGSSLMODE',
        'LD_LIBRARY_PATH',
      ].map((key) => `${key}/u`),
    ]
      .filter(Boolean)
      .join(':');
    executable = 'wsl.exe';
    parameters = [
      '-d',
      config.PG_WSL_DISTRO ?? 'Ubuntu',
      '--',
      `${config.PG_WSL_ROOT}/usr/lib/postgresql/16/bin/${name}`,
      ...args.map(linuxPath),
    ];
  }
  const child = spawn(executable, parameters, {
    env: environment,
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  // Do not echo database errors: a connection error may contain private
  // endpoint details.
  child.stderr.resume();
  const [exit] = await once(child, 'exit');
  assert.equal(
    exit,
    0,
    `${
      name
    } gagal; periksa koneksi/izin dan versi alat PostgreSQL secara privat.`,
  );
}
/** Calculates checksums for the files in the backup directory. */
async function checksumTree(directory, prefix = '') {
  const result = {};
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name,
      path = join(directory, entry.name);
    assert(
      !entry.isSymbolicLink(),
      'Symlink tidak diperbolehkan pada arsip media.',
    );
    if (entry.isDirectory())
      Object.assign(result, await checksumTree(path, name));
    else {
      assert(entry.isFile(), 'Media harus berupa file biasa.');
      result[name] = createHash('sha256')
        .update(await readFile(path))
        .digest('hex');
    }
  }
  return result;
}
/** Resolves counts for pilot backup. */
async function counts() {
  const result = {};
  for (const table of [
    'reports',
    'media_objects',
    'operations_records',
    'operations_audit',
    'dynamic_assignment_state',
    'report_outbox',
  ]) {
    result[table] = Number(
      (await client.query(`SELECT count(*) AS count FROM ${table}`))
        .rows[0].count,
    );
  }
  return result;
}
let locked = false;
try {
  await client.connect();
  locked = (
    await client.query(
      'SELECT pg_try_advisory_lock(741923601) AS acquired',
    )
  ).rows[0].acquired;
  assert(
    locked,
    'Hentikan API terlebih dahulu. Backup/restore menolak writer aktif.',
  );
  if (mode === 'backup') {
    await mkdir(archive, { recursive: false, mode: 0o700 });
    assert(
      (await lstat(media)).isDirectory(),
      'Direktori media tidak tersedia.',
    );
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const snapshot = (
      await client.query('SELECT pg_export_snapshot() AS snapshot')
    ).rows[0].snapshot;
    await pgTool('pg_dump', [
      '--format=custom',
      '--no-owner',
      `--snapshot=${snapshot}`,
      '--file',
      join(archive, 'database.dump'),
    ]);
    const databaseCounts = await counts();
    await cp(media, join(archive, 'media'), {
      recursive: true,
      dereference: false,
      errorOnExist: true,
      force: false,
    });
    const mediaChecksums = await checksumTree(join(archive, 'media'));
    const dumpSha256 = createHash('sha256')
      .update(await readFile(join(archive, 'database.dump')))
      .digest('hex');
    await writeFile(
      join(archive, 'manifest.json'),
      JSON.stringify(
        {
          version: 1,
          createdAt: new Date().toISOString(),
          databaseCounts,
          mediaChecksums,
          dumpSha256,
        },
        null,
        2,
      ),
      { flag: 'wx', mode: 0o600 },
    );
    await client.query('COMMIT');
  } else {
    const manifest = JSON.parse(
      await readFile(join(archive, 'manifest.json'), 'utf8'),
    );
    assert.equal(manifest.version, 1);
    assert.equal(
      createHash('sha256')
        .update(await readFile(join(archive, 'database.dump')))
        .digest('hex'),
      manifest.dumpSha256,
      'Checksum dump tidak cocok.',
    );
    assert.deepEqual(
      await checksumTree(join(archive, 'media')),
      manifest.mediaChecksums,
      'Checksum media arsip tidak cocok.',
    );
    assert.equal(
      Number(
        (
          await client.query(
            (
              "SELECT count(*) AS count FROM pg_tables WHERE schemaname = " +
              "'public'"
            ),
          )
        ).rows[0].count,
      ),
      0,
      'Database restore harus kosong.',
    );
    await mkdir(media, { recursive: false, mode: 0o700 });
    await pgTool('pg_restore', [
      '--exit-on-error',
      '--single-transaction',
      '--no-owner',
      '--no-acl',
      '--dbname',
      decodeURIComponent(url.pathname.slice(1)),
      join(archive, 'database.dump'),
    ]);
    await cp(join(archive, 'media'), media, {
      recursive: true,
      dereference: false,
    });
    assert.deepEqual(
      await counts(),
      manifest.databaseCounts,
      'Jumlah record hasil restore berbeda.',
    );
    assert.deepEqual(
      await checksumTree(media),
      manifest.mediaChecksums,
      'Checksum media hasil restore berbeda.',
    );
    await writeFile(
      join(archive, 'restore-verification.json'),
      JSON.stringify(
        {
          verifiedAt: new Date().toISOString(),
          elapsedMs: Date.now() - started,
          databaseCounts: manifest.databaseCounts,
          mediaFiles: Object.keys(manifest.mediaChecksums).length,
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
  console.log(
    `${mode} passed in ${Date.now() - started}ms; database and media verified.`,
  );
} finally {
  if (locked)
    await client
      .query('SELECT pg_advisory_unlock(741923601)')
      .catch(() => {});
  await client.end();
}
