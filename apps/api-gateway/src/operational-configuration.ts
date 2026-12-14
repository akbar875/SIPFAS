import { readFileSync } from 'node:fs';
import type {
  InternalIdentityUserConfig,
} from '@sipfas/identity-service';
import {
  ResourceAvailabilityStatus,
  ResourceSkillCatalog,
  type FieldResourceDto,
} from '@sipfas/shared-types';
const hashPattern = /^[a-f0-9]{32}\.[a-f0-9]{128}$/i;
/** Reads and parses the JSON file used by the runtime configuration. */
function fileJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}
/** Loads internal identities. */
export function loadInternalIdentities(
  path: string | undefined,
): InternalIdentityUserConfig[] | undefined {
  if (!path) return undefined;
  const users = fileJson(path) as InternalIdentityUserConfig[];
  if (!Array.isArray(users) || !users.length || users.length > 1000)
    throw new Error('Direktori akun internal tidak valid.');
  const ids = new Set<string>();
  const emails = new Set<string>();
  for (const user of users) {
    if (
      !user ||
      !/^[a-z0-9-]{1,100}$/.test(user.id) ||
      typeof user.email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email) ||
      !['ADMIN', 'SUPERVISOR', 'OFFICER'].includes(user.role) ||
      typeof user.scope !== 'string' ||
      !/^[a-zA-Z0-9-]{1,100}$/.test(user.scope) ||
      !hashPattern.test(user.passwordHash ?? '') ||
      user.password ||
      ids.has(user.id) ||
      emails.has(user.email.toLowerCase())
    )
      throw new Error(
        'Akun harus memiliki ID/email unik, role, scope, dan hash scrypt ' +
          'yang valid; password plaintext dilarang.',
      );
    ids.add(user.id);
    emails.add(user.email.toLowerCase());
    if (
      user.totpSecret !== undefined &&
      !/^[A-Z2-7]{32,128}$/.test(user.totpSecret)
    )
      throw new Error(
        'Secret MFA harus berupa Base32 minimal 160 bit.',
      );
    if (
      (process.env.SIPFAS_ENVIRONMENT ??
        process.env.NODE_ENV) === 'production' &&
      ['ADMIN', 'SUPERVISOR'].includes(user.role) &&
      !user.totpSecret
    )
      throw new Error(
        'Akun Admin dan Supervisor produksi wajib mempunyai MFA autentikator.',
      );
  }
  if (
    !users.some(
      (user) => user.role === 'ADMIN' && user.scope === 'GLOBAL',
    ) ||
    !users.some((user) => user.role === 'SUPERVISOR') ||
    !users.some((user) => user.role === 'OFFICER')
  )
    throw new Error(
      'Direktori wajib memiliki admin global, supervisor, dan petugas.',
    );
  return users;
}
/** Loads field resources. */
export function loadFieldResources(
  path: string | undefined,
): FieldResourceDto[] | undefined {
  if (!path) return undefined;
  const resources = fileJson(path) as FieldResourceDto[];
  if (
    !Array.isArray(resources) || !resources.length ||
      resources.length > 1000
  )
    throw new Error('Direktori resource lapangan tidak valid.');
  const ids = new Set<string>();
  const userIds = new Set<string>();
  for (const item of resources) {
    if (
      !item ||
      !/^[a-zA-Z0-9-]{1,100}$/.test(item.resourceId) ||
      !/^[a-zA-Z0-9-]{1,100}$/.test(item.userId) ||
      typeof item.displayName !== 'string' ||
      !item.displayName.trim() ||
      item.displayName.length > 100 ||
      typeof item.active !== 'boolean' ||
      typeof item.picEligible !== 'boolean' ||
      !Object.values(ResourceAvailabilityStatus).includes(
        item.availabilityStatus,
      ) ||
      (item.maxConcurrentAssignments !== null &&
        (!Number.isInteger(item.maxConcurrentAssignments) ||
          item.maxConcurrentAssignments < 1)) ||
      !Array.isArray(item.skills) ||
      item.skills.some(
        (skill) =>
          !ResourceSkillCatalog.some(
            (option) => option.id === skill.skillId,
          ) ||
          !['QUALIFIED', 'EXPERT'].includes(skill.skillLevel) ||
          ![
            'QUALIFIED',
            'EXPERT',
            'TEMPORARILY_SUSPENDED',
            'EXPIRED',
          ].includes(
            skill.qualificationStatus,
          ) ||
          !Number.isFinite(Date.parse(skill.validFrom)) ||
          (skill.validUntil !== null &&
            !Number.isFinite(Date.parse(skill.validUntil))),
      ) ||
      ids.has(item.resourceId) ||
      userIds.has(item.userId)
    )
      throw new Error(
        'Resource, keahlian, kapasitas, atau referensi akun tidak valid.',
      );
    if (
      item.skills.some(
        (skill) =>
          skill.validUntil !== null &&
          Date.parse(skill.validUntil) < Date.parse(skill.validFrom),
      )
    )
      throw new Error(
        'Akhir masa berlaku keahlian harus setelah awal masa berlaku.',
      );
    ids.add(item.resourceId);
    userIds.add(item.userId);
  }
  return resources;
}
