import assert from 'node:assert/strict';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  writeFile,
  rm,
  lstat,
} from 'node:fs/promises';
import { resolve, relative, isAbsolute, dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { parseEnv } from 'node:util';

const [mode, configPath, archivePath] = process.argv.slice(2);
assert(
  ['backup', 'restore-test'].includes(mode) && configPath && archivePath,
  (
    "Gunakan: node scripts/secure-backup.mjs backup|restore-test CONFIG " +
    "ENCRYPTED_ARCHIVE"
  ),
);
const config = parseEnv(await readFile(configPath, 'utf8'));
const key = Buffer.from(config.BACKUP_ENCRYPTION_KEY ?? '', 'base64');
assert.equal(
  key.length,
  32,
  'BACKUP_ENCRYPTION_KEY wajib berisi kunci acak 32 byte dalam ' +
    'Base64, disimpan terpisah dari arsip.',
);
const archive = resolve(archivePath),
  temporaryRoot = resolve('.tmp');
await mkdir(temporaryRoot, { recursive: true });
const work = await mkdtemp(join(temporaryRoot, 'secure-backup-'));
/** Resolves inside for secure backup. */
function inside(root, path) {
  const rel = relative(root, path);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}
assert(inside(temporaryRoot, work));
/** Runs pilot. */
async function runPilot(path) {
  const child = spawn(
    process.execPath,
    ['scripts/pilot-backup.mjs', mode, configPath, path],
    {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  child.stdout.resume();
  child.stderr.resume();
  const [code] = await once(child, 'exit');
  assert.equal(
    code,
    0,
    (
      "Verifikasi backup/restore gagal; periksa konfigurasi privat dan " +
      "kesiapan database."
    ),
  );
}
/** Finds the files that need to be included in the backup operation. */
async function files(root, prefix = '') {
  const entries = [];
  for (const item of await readdir(resolve(root, prefix), {
    withFileTypes: true,
  })) {
    const rel = prefix ? `${prefix}/${item.name}` : item.name;
    assert(!item.isSymbolicLink(), 'Symlink tidak diizinkan.');
    if (item.isDirectory()) entries.push(...(await files(root, rel)));
    else {
      assert(item.isFile());
      entries.push(rel);
    }
  }
  return entries;
}
try {
  if (mode === 'backup') {
    const plaintext = join(work, 'plaintext');
    await runPilot(plaintext);
    await mkdir(archive, { recursive: false, mode: 0o700 });
    const entries = [];
    for (const path of await files(plaintext)) {
      const iv = randomBytes(12),
        cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(Buffer.from(path));
      const target = resolve(archive, `${path}.enc`);
      assert(inside(archive, target));
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      await pipeline(
        createReadStream(resolve(plaintext, path)),
        cipher,
        createWriteStream(target, { flags: 'wx', mode: 0o600 }),
      );
      entries.push({
        path,
        iv: iv.toString('base64'),
        tag: cipher.getAuthTag().toString('base64'),
      });
    }
    await writeFile(
      join(archive, 'encryption.json'),
      JSON.stringify(
        { version: 1, algorithm: 'AES-256-GCM', entries },
        null,
        2,
      ),
      { flag: 'wx', mode: 0o600 },
    );
    console.log(
      'Encrypted backup passed: ' +
        `${entries.length}` +
        ' files protected with AES-256-GCM; plaintext temporary copy ' +
        'removed on exit.',
    );
  } else {
    const envelope = JSON.parse(
      await readFile(join(archive, 'encryption.json'), 'utf8'),
    );
    assert(
      envelope.version === 1 &&
        envelope.algorithm === 'AES-256-GCM' &&
        Array.isArray(envelope.entries) &&
        envelope.entries.length > 0,
    );
    const plaintext = join(work, 'decrypted');
    await mkdir(plaintext, { mode: 0o700 });
    const seen = new Set();
    for (const entry of envelope.entries) {
      assert(typeof entry.path === 'string' && !seen.has(entry.path));
      seen.add(entry.path);
      const source = resolve(archive, `${entry.path}.enc`),
        target = resolve(plaintext, entry.path);
      assert(
        inside(archive, source) && inside(plaintext, target),
        'Path arsip tidak valid.',
      );
      assert(
        (await lstat(source)).isFile() &&
          !(await lstat(source)).isSymbolicLink(),
      );
      const iv = Buffer.from(entry.iv, 'base64'),
        tag = Buffer.from(entry.tag, 'base64');
      assert(iv.length === 12 && tag.length === 16);
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAAD(Buffer.from(entry.path));
      decipher.setAuthTag(tag);
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      await pipeline(
        createReadStream(source),
        decipher,
        createWriteStream(target, { flags: 'wx', mode: 0o600 }),
      );
    }
    // Database restoration starts only after every file's authentication tag
    // passes.
    await runPilot(plaintext);
    await writeFile(
      join(archive, 'restore-verification.json'),
      await readFile(join(plaintext, 'restore-verification.json')),
      { flag: 'wx', mode: 0o600 },
    );
    console.log(
      'Encrypted restore passed: authenticated decryption, database ' +
        'counts, and media checksums verified.',
    );
  }
} finally {
  key.fill(0);
  if (inside(temporaryRoot, work))
    await rm(work, { recursive: true, force: true });
}
