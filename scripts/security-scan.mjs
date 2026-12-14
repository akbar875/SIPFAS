import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const ignoredDirectories = new Set([
  '.git',
  '.pnpm-store',
  '.tmp',
  'node_modules',
  'dist',
  'deliverables',
]);
const roots = ['apps', 'packages', 'infra', 'scripts', 'md', '.github'];
let files = [
  'package.json',
  'README.md',
  'tsconfig.base.json',
  '.gitignore',
].filter(existsSync);

/** Collects security scan data for the caller. */
function collect(directory) {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name))
      continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) collect(path);
    else if (entry.isFile())
      files.push(relative('.', path).replaceAll('\\', '/'));
  }
}

for (const root of roots) collect(root);
// Local ignored environment files are expected on operators' machines. A
// tracked
// .env is still included by --cached, even if .gitignore would otherwise hide
// it.
const inventory = spawnSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8', windowsHide: true },
);
if (inventory.status === 0) {
  const candidates = new Set(inventory.stdout.split('\0'));
  files = files.filter((file) => candidates.has(file));
}
const forbiddenPaths = files.filter(
  (file) =>
    (/(^|\/)\.env(?:\.|$)/.test(file) &&
      !file.endsWith('.env.example')) ||
    /(^|\/)\.tmp-.*-cookies\.txt$/.test(file),
);
const patterns = [
  {
    name: 'private key',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
  },
  { name: 'AWS access key', pattern: /AKIA[0-9A-Z]{16}/ },
  { name: 'GitHub token', pattern: /gh[pousr]_[A-Za-z0-9_]{20,}/ },
  { name: 'OpenAI-style token', pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
];
const findings = forbiddenPaths.map(
  (file) => `${file}: file sensitif tidak boleh dilacak`,
);

for (const file of files) {
  if (file === 'scripts/security-scan.mjs') continue;
  if (/\.(?:png|jpe?g|gif|webp|pdf|docx|xlsx|zip|lock)$/i.test(file))
    continue;
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  for (const { name, pattern } of patterns) {
    if (pattern.test(content))
      findings.push(`${file}: pola ${name} terdeteksi`);
  }
}

if (findings.length > 0) {
  process.stderr.write(
    `Security scan gagal:\n${
      findings.map((finding) => `- ${
      finding
    }`).join('\n')
    }\n`,
  );
  process.exit(1);
}

process.stdout.write(
  `Security scan lulus untuk ${files.length} file sumber.\n`,
);
