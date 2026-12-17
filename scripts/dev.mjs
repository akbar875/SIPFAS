import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const localEnvironmentFile = resolve(root, 'infra/.env');
if (existsSync(localEnvironmentFile)) loadEnvFile(localEnvironmentFile);
if (!process.env.DATABASE_URL) {
  console.warn(
    '\n' +
      'PERINGATAN: DATABASE_URL belum diatur. Data laporan dan rating ' +
      'memakai penyimpanan sementara dan hilang saat server berhenti. ' +
      'Aktifkan PostgreSQL sebelum menerima data penting.',
  );
}
const npmExecutable = process.env.npm_execpath
  ? process.execPath
  : process.platform === 'win32'
    ? (process.env.ComSpec ?? 'cmd.exe')
    : 'npm';
const npmPrefix = process.env.npm_execpath
  ? [process.env.npm_execpath]
  : process.platform === 'win32'
    ? ['/d', '/s', '/c', 'npm.cmd']
    : [];
const backendWorkspaces = [
  '@sipfas/shared-types',
  '@sipfas/event-contracts',
  '@sipfas/identity-service',
  '@sipfas/media-service',
  '@sipfas/notification-service',
  '@sipfas/tracking-service',
  '@sipfas/report-service',
  '@sipfas/api-gateway',
];
const devPorts = [3000, 3001, 3002];
const devHost = process.env.HOST ?? '127.0.0.1';
const demoStaffFlag = process.argv.indexOf('--demo-staff', 2);
const demoStaffPath = demoStaffFlag === -1
  ? undefined : process.argv[demoStaffFlag + 1];
const demoStaffDirectory = demoStaffPath
  ? resolve(root, demoStaffPath) : null;
if (demoStaffFlag !== -1) {
  const environment = process.env.SIPFAS_ENVIRONMENT ??
    process.env.NODE_ENV ?? 'development';
  if (
    !demoStaffDirectory || environment !== 'development' ||
    !['127.0.0.1', 'localhost'].includes(devHost) ||
    !['identities.json', 'field-resources.json'].every((file) =>
      existsSync(resolve(demoStaffDirectory, file)),
    )
  ) {
    throw new Error(
      '--demo-staff memerlukan direktori roster demo, mode development, ' +
        'dan host lokal.',
    );
  }
}
const startupTimeoutMs = readPositiveIntegerEnvironment(
  'DEV_STARTUP_TIMEOUT_MS',
  600_000,
);
const composeArgs = [
  'compose',
  ...(existsSync(localEnvironmentFile)
    ? ['--env-file', localEnvironmentFile]
    : []),
  '-f',
  resolve(root, 'infra/docker-compose.yml'),
];
const appUrls = [
  'http://127.0.0.1:3000/health/live',
  'http://127.0.0.1:3001/admin/login',
  'http://127.0.0.1:3002/',
];

/** Reads positive integer environment. */
function readPositiveIntegerEnvironment(key, fallback) {
  const value = process.env[key];
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    console.error(
      `${key} harus berupa bilangan bulat positif dalam milidetik.`,
    );
    process.exit(1);
  }
  return parsed;
}

/** Checks permission to listen on. */
function canListenOn(port) {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once('error', (error) => {
      if (error.code === 'EADDRINUSE' || error.code === 'EACCES')
        resolvePort(false);
      else reject(error);
    });
    // Probe the same address Nest and Vite use; a wildcard bind misses
    // loopback listeners on
    // Windows.
    probe.listen(port, devHost, () =>
      probe.close(() => resolvePort(true)),
    );
  });
}

/** Checks whether the input qualifies as local postgre SQL URL. */
function isLocalPostgreSqlUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

/** Runs docker. */
function runDocker(args, stdio = 'inherit') {
  return spawnSync('docker', args, {
    cwd: root,
    env: process.env,
    stdio,
    windowsHide: true,
    encoding: stdio === 'inherit' ? undefined : 'utf8',
  });
}

/** Checks whether the input qualifies as docker engine running. */
function isDockerEngineRunning() {
  return (
    runDocker(['info', '--format', '{{.ServerVersion}}'], 'ignore')
      .status === 0
  );
}

/** Waits for for docker engine. */
async function waitForDockerEngine() {
  const deadline = Date.now() + startupTimeoutMs;
  while (Date.now() < deadline) {
    if (isDockerEngineRunning()) return true;
    await new Promise((resolveWait) => setTimeout(resolveWait, 1000));
  }
  return false;
}

/** Ensures local postgre SQL. */
async function ensureLocalPostgreSql() {
  if (
    !isLocalPostgreSqlUrl(process.env.DATABASE_URL) ||
    process.env.DEV_AUTO_START_DATABASE === 'false'
  )
    return;

  const status = runDocker(
    [...composeArgs, 'ps', '--status', 'running', '-q', 'postgres'],
    'pipe',
  );
  if (status.status === 0 && status.stdout?.trim()) {
    console.log('PostgreSQL lokal sudah berjalan.');
    return;
  }

  if (!isDockerEngineRunning()) {
    if (process.platform !== 'win32') {
      throw new Error(
        (
          "Docker belum berjalan. Jalankan Docker Engine, lalu ulangi npm " +
          "run dev."
        ),
      );
    }
    console.log(
      'Menjalankan Docker Desktop untuk menyiapkan PostgreSQL lokal...',
    );
    const start = runDocker(['desktop', 'start']);
    if (start.error || start.status !== 0) {
      throw new Error(
        `Docker Desktop gagal dijalankan${
          start.error ? `: ${
          start.error.message
        }` : '.'
        }`,
      );
    }
    if (!(await waitForDockerEngine())) {
      throw new Error(
        `Docker Engine belum siap setelah ${startupTimeoutMs / 1000} detik.`,
      );
    }
  }

  console.log(
    'Menyiapkan PostgreSQL lokal (Compose menunggu sampai sehat)...',
  );
  const startDatabase = runDocker([
    ...composeArgs,
    'up',
    '--detach',
    '--wait',
    '--wait-timeout',
    String(Math.ceil(startupTimeoutMs / 1000)),
    'postgres',
  ]);
  if (startDatabase.error || startDatabase.status !== 0) {
    throw new Error(
      `PostgreSQL lokal gagal disiapkan${
        startDatabase.error ? `: ${startDatabase.error.message}` : '.'
      }`,
    );
  }
}

/** Checks whether the input qualifies as SIPFAS stack running. */
async function isSipfasStackRunning() {
  try {
    const responses = await Promise.all(
      appUrls.map((url) =>
        fetch(url, { signal: AbortSignal.timeout(1500) }),
      ),
    );
    if (responses.some((response) => !response.ok)) return false;
    const [health, admin, web] = await Promise.all(
      responses.map((response) => response.text()),
    );
    return (
      health.includes('"status":"ok"') &&
      admin.includes('<title>SIPFAS ADMIN</title>') &&
      web.includes('<title>SIPFAS')
    );
  } catch {
    return false;
  }
}

/** Rejects values that fail the development ports available check. */
async function assertDevelopmentPortsAvailable() {
  const availability = await Promise.all(
    devPorts.map(async (port) => [port, await canListenOn(port)]),
  );
  const occupied = availability
    .filter(([, available]) => !available)
    .map(([port]) => port);
  if (occupied.length > 0) {
    if (
      occupied.length === devPorts.length &&
      (await isSipfasStackRunning())
    ) {
      if (demoStaffDirectory) {
        throw new Error(
          'Hentikan server SIPFAS yang sedang berjalan untuk memakai ' +
            'roster demo ini.',
        );
      }
      console.log(
        'SIPFAS sudah berjalan di http://localhost:3001/admin/login',
      );
      console.log(
        'Gunakan terminal yang sudah menjalankan server untuk ' +
          'menghentikan atau menjalankan ulang aplikasi.',
      );
      process.exit(0);
    }
    console.error(`Port SIPFAS sedang dipakai: ${occupied.join(', ')}.`);
    console.error(
      'Hentikan proses yang memakai port tersebut sebelum menjalankan SIPFAS.',
    );
    process.exit(1);
  }
}

await assertDevelopmentPortsAvailable();

for (const workspace of backendWorkspaces) {
  const result = spawnSync(
    npmExecutable,
    [...npmPrefix, 'run', 'build', '--workspace', workspace],
    {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
    },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Another launcher may have started while TypeScript was building.
await assertDevelopmentPortsAvailable();
if (demoStaffDirectory) {
  console.log('Roster demo memakai penyimpanan sementara di localhost.');
  Object.assign(process.env, {
    DATABASE_URL: '',
    DATABASE_REQUIRED: 'false',
    OBJECT_STORAGE_REQUIRED: 'false',
    OBJECT_STORAGE_PATH: '',
    RUN_DATABASE_MIGRATIONS: 'false',
    INTERNAL_IDENTITIES_FILE: resolve(demoStaffDirectory, 'identities.json'),
    FIELD_RESOURCES_FILE: resolve(demoStaffDirectory, 'field-resources.json'),
  });
}
try {
  if (!demoStaffDirectory) await ensureLocalPostgreSql();
} catch (error) {
  const environment =
    process.env.SIPFAS_ENVIRONMENT ??
    process.env.NODE_ENV ??
    'development';
  if (
    environment !== 'development' ||
    process.env.DEV_ALLOW_IN_MEMORY_FALLBACK === 'false'
  ) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(
      'Pastikan Docker Desktop dapat dijalankan dan infra/.env berisi ' +
        'konfigurasi PostgreSQL lokal yang valid.',
    );
    process.exit(1);
  }

  console.warn(
    `\nPERINGATAN: PostgreSQL lokal tidak tersedia (${
      error instanceof Error ? error.message : String(error)
    }).`,
  );
  console.warn(
    'Development dilanjutkan dengan penyimpanan sementara; data ' +
      'laporan dan media akan hilang saat server berhenti.',
  );
  console.warn(
    'Untuk mewajibkan PostgreSQL, set ' +
      'DEV_ALLOW_IN_MEMORY_FALLBACK=false dan jalankan Docker Desktop.\n',
  );
  process.env.DATABASE_URL = '';
  process.env.DATABASE_REQUIRED = 'false';
  process.env.OBJECT_STORAGE_REQUIRED = 'false';
  process.env.OBJECT_STORAGE_PATH = '';
  process.env.RUN_DATABASE_MIGRATIONS = 'false';
}

const sharedEnv = {
  ...process.env,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? 'admin@depok.local',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? 'Admin123!',
  SUPERVISOR_EMAIL:
    process.env.SUPERVISOR_EMAIL ?? 'supervisor@depok.local',
  SUPERVISOR_PASSWORD:
    process.env.SUPERVISOR_PASSWORD ?? 'Supervisor123!',
  OFFICER_EMAIL: process.env.OFFICER_EMAIL ?? 'officer@depok.local',
  OFFICER_PASSWORD: process.env.OFFICER_PASSWORD ?? 'Officer123!',
  ADMIN_SESSION_SECRET:
    process.env.ADMIN_SESSION_SECRET ?? 'local-session-secret-change-me',
  TRACKING_TOKEN_HMAC_SECRET:
    process.env.TRACKING_TOKEN_HMAC_SECRET ??
    'local-tracking-secret-change-me',
  WEB_ORIGIN: process.env.WEB_ORIGIN ?? 'http://localhost:3002',
  ADMIN_ORIGIN: process.env.ADMIN_ORIGIN ?? 'http://localhost:3001',
  HOST: devHost,
};

const children = [];
const childErrors = new WeakMap();
let stopping = false;

/** Stops the child processes that make up the local development stack. */
function shutdown(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGTERM');
  }
}

/** Starts dev data for the caller. */
function start(label, script, args, cwd, env = sharedEnv) {
  const child = spawn(process.execPath, [script, ...args], {
    cwd,
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  child.on('error', (error) => {
    childErrors.set(child, error);
    console.error(`[${label}] ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(
        `[${
          label
        }] berhenti (${
          signal ?? `exit ${
          code
        }`
        }); menghentikan service lain.`,
      );
      shutdown(code || 1);
    }
  });
  children.push(child);
  return child;
}

/** Waits for for service. */
async function waitForService(
  url,
  label,
  timeoutMs = startupTimeoutMs,
  child,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(1000),
      });
      if (response.ok) return;
    } catch {
      // Service is still starting.
    }
    if (child) {
      const spawnError = childErrors.get(child);
      if (spawnError)
        throw new Error(
          `${label} gagal dijalankan: ${spawnError.message}`,
        );
      if (child.exitCode !== null || child.signalCode !== null) {
        const exit = child.signalCode
          ? `signal ${child.signalCode}`
          : `exit ${child.exitCode}`;
        throw new Error(`${label} berhenti sebelum siap (${exit}).`);
      }
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 200));
  }
  throw new Error(`${label} tidak siap dalam ${timeoutMs / 1000} detik.`);
}

for (const app of ['web', 'admin']) {
  const result = spawnSync(
    process.execPath,
    [resolve(root, `apps/${app}/scripts/copy-maplibre-worker.mjs`)],
    {
      cwd: resolve(root, `apps/${app}`),
      stdio: 'inherit',
    },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!existsSync(resolve(root, 'apps/api-gateway/dist/main.js'))) {
  console.error(
    (
      "API gateway build tidak ditemukan. Jalankan npm run build terlebih " +
      "dahulu."
    ),
  );
  process.exit(1);
}

process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
const apiProcess = start(
  'api',
  resolve(root, 'apps/api-gateway/dist/main.js'),
  [],
  root,
  {
    ...sharedEnv,
    PORT: '3000',
  },
);
try {
  console.log(
    `Menunggu API gateway (maksimal ${startupTimeoutMs / 1000} detik)...`,
  );
  await waitForService(
    'http://127.0.0.1:3000/health/live',
    'API gateway',
    startupTimeoutMs,
    apiProcess,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  if (
    childErrors.has(apiProcess) ||
    apiProcess.exitCode !== null ||
    apiProcess.signalCode !== null
  ) {
    console.error(
      'Periksa pesan error API di atas. Untuk PostgreSQL lokal, ' +
        'pastikan dependency berjalan dengan: docker compose --env-file ' +
        'infra/.env -f infra/docker-compose.yml up -d',
    );
    console.error(
      'Untuk demo tanpa database, hapus DATABASE_URL dan set ' +
        'DATABASE_REQUIRED=false serta OBJECT_STORAGE_REQUIRED=false di ' +
        'infra/.env.',
    );
  } else {
    console.error(
      'Proses API masih hidup tetapi belum merespons. Naikkan ' +
        'DEV_STARTUP_TIMEOUT_MS hanya jika startup dependency memang ' +
        'memerlukan waktu lebih lama.',
    );
  }
  shutdown(1);
  process.exit(1);
}
const webProcess = start(
  'web',
  resolve(root, 'node_modules/vite/bin/vite.js'),
  ['--host', sharedEnv.HOST, '--port', '3002'],
  resolve(root, 'apps/web'),
);
const adminProcess = start(
  'admin',
  resolve(root, 'node_modules/vite/bin/vite.js'),
  ['--host', sharedEnv.HOST, '--port', '3001'],
  resolve(root, 'apps/admin'),
);

try {
  await Promise.all([
    waitForService(
      'http://127.0.0.1:3002/',
      'Public web',
      startupTimeoutMs,
      webProcess,
    ),
    waitForService(
      'http://127.0.0.1:3001/admin/',
      'Portal admin',
      startupTimeoutMs,
      adminProcess,
    ),
  ]);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  shutdown(1);
  process.exit(1);
}

console.log('\nSIPFAS development stack:');
console.log('  Public web: http://localhost:3002/');
console.log('  Admin portal: http://localhost:3001/admin/');
console.log('  API gateway: http://localhost:3000/api/v1');
