import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, openSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { parseEnv } from 'node:util';
assert(
  process.argv[2] === '--config' && process.argv[3],
  'Gunakan --config PATH khusus rehearsal lokal.',
);
const configuration = parseEnv(readFileSync(process.argv[3], 'utf8'));
assert(
  new URL(configuration.DATABASE_URL).pathname.startsWith('/sipfas_pilot_test'),
  'Rehearsal hanya memakai database khusus sipfas_pilot_test.',
);
const http = process.argv.includes('--http-ui');
const origin = http ? 'http://localhost:3101' : 'https://localhost:3443';
const environment = {
  ...process.env,
  ...configuration,
  SIPFAS_ENVIRONMENT: http ? 'test' : 'production',
  WEB_ORIGIN: origin,
  ADMIN_ORIGIN: origin,
  PORT: '3100',
  HOST: '127.0.0.1',
  PUBLIC_REPORTS_ENABLED: 'false',
  TRUST_PROXY_SUBNETS: '127.0.0.1',
  RUN_DATABASE_MIGRATIONS: 'false',
};
for (const key of [
  'ADMIN_PASSWORD',
  'SUPERVISOR_PASSWORD',
  'OFFICER_PASSWORD',
  'ADMIN_PASSWORD_HASH',
  'SUPERVISOR_PASSWORD_HASH',
  'OFFICER_PASSWORD_HASH',
])
  delete environment[key];
mkdirSync('.tmp', { recursive: true });
const root = resolve('.').replaceAll('\\', '/');
let caddyfile = readFileSync('infra/Caddyfile.pilot', 'utf8')
  .replace('{$PILOT_DOMAIN}', origin)
  .replaceAll('/srv/admin', `${root}/apps/admin/dist`)
  .replaceAll('/srv/public', `${root}/apps/web/dist`)
  .replace('api:3000', '127.0.0.1:3100');
if (!http)
  caddyfile = caddyfile.replace(`${origin} {`, `${origin} {\n tls internal`);
caddyfile =
  '{\n admin off\n' +
  ' auto_https disable_redirects\n' +
  ' skip_install_trust\n}\n' +
  caddyfile;
writeFileSync('.tmp/Caddyfile.release', caddyfile);
const children = [];
/** Starts start release rehearsal data for the caller. */
const start = (executable, args, env, log) => {
  const output = openSync(log, 'a');
  const child = spawn(executable, args, {
    env,
    windowsHide: true,
    stdio: ['ignore', output, output],
  });
  children.push(child);
  child.on('error', () => {
    console.error('Rehearsal child failed; inspect private local logs.');
    stop();
  });
  child.on('exit', () => {
    if (!stopping) stop();
  });
  return child;
};
let stopping = false;
/** Stops start release rehearsal data for the caller. */
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
const api = start(
  process.execPath,
  ['apps/api-gateway/dist/main.js'],
  environment,
  '.tmp/rehearsal-api.log',
);
const caddy = start(
  configuration.CADDY_BIN ??
    (process.platform === 'win32' ? resolve('.tmp/caddy.exe') : 'caddy'),
  ['run', '--config', '.tmp/Caddyfile.release', '--adapter', 'caddyfile'],
  {
    ...process.env,
    XDG_DATA_HOME: resolve('.tmp/release-caddy-data'),
    XDG_CONFIG_HOME: resolve('.tmp/release-caddy-config'),
  },
  '.tmp/rehearsal-caddy.log',
);
writeFileSync(
  '.tmp/rehearsal-processes.json',
  JSON.stringify({
    parent: process.pid,
    api: api.pid,
    caddy: caddy.pid,
    origin,
    mode: http ? 'browser-test' : 'production-rehearsal',
  }),
);
console.log(
  'Local ' +
    `${http ? 'browser test' : 'production rehearsal'}` +
    ' starting at ' +
    `${origin}` +
    '; synthetic test database only. Stop with Ctrl+C.' +
    `${
      http
        ? ''
        : '\n' +
          'Local HTTPS uses a private test CA; do ' +
          'not bypass browser certificate warnings.'
    }`,
);
