import { randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { developmentDepartments } from
  '../apps/api-gateway/dist/workflow-directory.js';
import { defaultDynamicResources } from
  '../apps/report-service/dist/index.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const grouping = process.argv[2] ?? 'instansi';
if (!['instansi', 'bidang', 'total'].includes(grouping)) {
  throw new Error(
    'Gunakan: node scripts/create-demo-staff.mjs [instansi|bidang|total]',
  );
}

const target = 10;
const departmentGroups = developmentDepartments.map((department) => ({
  department,
  teams: department.teams,
  resources: defaultDynamicResources.filter(
    (resource) => resource.agencyId === department.id,
  ),
}));

const groups = grouping === 'bidang'
  ? departmentGroups.flatMap(({ department, teams, resources }) =>
      teams.map((team) => ({
        department,
        teams: [team],
        resources: resources.filter(
          (resource) => resource.organizationalUnitId === team.id,
        ),
      })),
    )
  : departmentGroups;

/** Fills a demo group by adding officers to its smallest field teams. */
function fillGroup({ department, teams, resources: existing }) {
  const resources = existing.slice(0, target);
  const teamSizes = new Map(teams.map((team) => [team.id, 0]));
  for (const resource of resources) {
    const team = resource.organizationalUnitId;
    teamSizes.set(team, teamSizes.get(team) + 1);
  }
  while (resources.length < target) {
    const team = teams.reduce((smallest, candidate) =>
      teamSizes.get(candidate.id) < teamSizes.get(smallest.id)
        ? candidate : smallest,
    );
    const template = existing.find(
      (resource) => resource.organizationalUnitId === team.id,
    );
    if (!template) {
      throw new Error(`Data contoh untuk bidang ${team.id} belum tersedia.`);
    }
    const number = String(teamSizes.get(team.id) + 1).padStart(2, '0');
    const id = `demo-${department.id}-${team.id}-${number}`;
    resources.push({
      ...template,
      resourceId: `resource-${id}`,
      userId: `officer-${id}`,
      displayName: `Petugas ${team.name} ${number}`,
    });
    teamSizes.set(team.id, teamSizes.get(team.id) + 1);
  }
  return resources;
}

const resources = grouping === 'total'
  ? Array.from({ length: target }, (_, index) => {
      const group = departmentGroups[index % departmentGroups.length];
      const position = Math.floor(index / departmentGroups.length);
      const resource = group.resources[position];
      if (!resource) throw new Error('Data contoh petugas belum cukup.');
      return resource;
    })
  : groups.flatMap(fillGroup);

const credentials = [];

/** Creates a private demo login and returns only its hash for the API. */
function createIdentity(id, role, scope) {
  const email = `${id}@demo.sipfas.test`;
  const password = randomBytes(24).toString('base64url');
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  credentials.push({ id, email, password, role, scope });
  return {
    id,
    email,
    role,
    scope,
    passwordHash: `${salt.toString('hex')}.${hash.toString('hex')}`,
  };
}

const users = [
  createIdentity('admin-demo', 'ADMIN', 'GLOBAL'),
  ...developmentDepartments.map(({ id }) =>
    createIdentity(`supervisor-${id}`, 'SUPERVISOR', id),
  ),
  ...resources.map(({ userId, agencyId }) =>
    createIdentity(userId, 'OFFICER', agencyId),
  ),
];

const privateRoot = join(root, '.data');
mkdirSync(privateRoot, { mode: 0o700, recursive: true });
const destination = mkdtempSync(join(privateRoot, 'demo-staff-'));
for (const [name, value] of Object.entries({
  'identities.json': users,
  'field-resources.json': resources,
  'credentials.json': credentials,
})) {
  writeFileSync(join(destination, name), JSON.stringify(value, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
}

console.log(
  `${resources.length} akun petugas demo dibuat. Direktori: ` +
    relative(root, destination),
);
