import assert from 'node:assert/strict';
import { readFile, writeFile, cp, readdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { resolve, join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { parseEnv } from 'node:util';
import pg from 'pg';

const root = resolve(process.argv[2]),
  archive = join(root, 'encrypted-backup');
const config = parseEnv(await readFile(join(root, 'backup.env'), 'utf8'));
assert(
  new URL(config.RESTORE_TEST_DATABASE_URL).pathname.startsWith(
    '/sipfas_pilot_test_restore_',
  ),
);
const client = new pg.Client({
  connectionString: config.RESTORE_TEST_DATABASE_URL,
});
await client.connect();
/** Counts verify encrypted backup guards data for the caller. */
const count = async () =>
  Number((await client.query('SELECT count(*) FROM reports')).rows[0].count);
const before = await count();
/** Resolves rejected for verify encrypted backup guards. */
async function rejected(configuration, directory, pattern) {
  const child = spawn(
    process.execPath,
    ['scripts/secure-backup.mjs', 'restore-test', configuration, directory],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  let error = '';
  child.stderr.on('data', (data) => (error += data));
  const [code] = await once(child, 'exit');
  assert.notEqual(code, 0);
  assert(pattern.test(error), 'Expected fail-closed guard did not trigger.');
  assert.equal(await count(), before);
}
try {
  const wrong = join(root, 'wrong-key.env');
  await writeFile(
    wrong,
    Object.entries({
      ...config,
      BACKUP_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    })
      .map(([key, value]) => `${key}=${value}`)
      .join('\n'),
    { flag: 'wx', mode: 0o600 },
  );
  await rejected(wrong, archive, /authenticate|Unsupported state/);
  const corrupted = join(root, 'corrupted-encrypted-backup');
  await cp(archive, corrupted, {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  const envelope = JSON.parse(
    await readFile(join(corrupted, 'encryption.json'), 'utf8'),
  );
  const path = join(corrupted, `${envelope.entries[0].path}.enc`),
    bytes = await readFile(path);
  bytes[0] ^= 1;
  await writeFile(path, bytes);
  await rejected(
    join(root, 'backup.env'),
    corrupted,
    /authenticate|Unsupported state/,
  );
  envelope.entries[0].path = '../outside';
  await writeFile(join(corrupted, 'encryption.json'), JSON.stringify(envelope));
  await rejected(join(root, 'backup.env'), corrupted, /Path arsip tidak valid/);
  assert(
    !(await readdir('.tmp')).some((name) => name.startsWith('secure-backup-')),
  );
  console.log(
    'Encrypted backup guards passed: wrong key, modified ciphertext, ' +
      'and path traversal rejected before database writes; temporary ' +
      'plaintext removed.',
  );
} finally {
  await client.end();
}
