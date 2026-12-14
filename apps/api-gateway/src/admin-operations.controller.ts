import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  ForbiddenError,
  ValidationError,
  type ActorContext,
} from '@sipfas/shared-types';
import { internalActor, readBodyRecord } from './admin-auth.js';
import { OperationsStore } from './operations-store.js';
import { WorkflowDirectory } from './workflow-directory.js';
import type {
  RuntimeDependencyHealth,
} from './health.controller.js';
import { releaseGateIds } from './release-gates.js';

const gateIds = releaseGateIds;
type SecurityEntry = {
  id: string;
  kind: 'FINDING' | 'INCIDENT' | 'GATE';
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'IN_PROGRESS' | 'VERIFIED' | 'CLOSED';
  owner: string;
  evidence: string;
  updatedAt: string;
  expiresAt: string | null;
};
export const emptySecurity: { entries: SecurityEntry[] } = {
  entries: [],
};
/** Validates string input used by admin operations. */
function string(
  value: unknown,
  max: number,
  required = true,
  multiline = false,
): string {
  const forbidden = multiline
    ? /[<>]|[^\P{Cc}\t\n\r]/u
    : /[\p{Cc}<>]/u;
  if (
    typeof value !== 'string' ||
    value.length > max ||
    (required && !value.trim()) ||
    forbidden.test(value)
  )
    throw new ValidationError(
      'Teks tidak valid atau melebihi batas.',
    );
  return value.trim();
}
/** Validates version input used by admin operations. */
function version(value: unknown): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0)
    throw new ValidationError('Versi data wajib diisi.');
  return Number(value);
}
/** Provides an administrator actor with global scope for this test. */
function globalAdmin(actor: ActorContext) {
  if (
    actor.role !== 'ADMIN' || actor.scope !== 'GLOBAL'
  ) throw new ForbiddenError();
}

@Controller()
export class AdminOperationsController {
  /** Provides the services used by the admin operations endpoints. */
  constructor(
    private readonly identity: AdminSessionService,
    private readonly store: OperationsStore,
    private readonly directory: WorkflowDirectory,
    @Inject(
      'RUNTIME_HEALTH',
    ) private readonly runtime: RuntimeDependencyHealth,
  ) {}

  /** Returns master information for the admin operations endpoint. */
  @Get('admin/master')
  master(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    globalAdmin(actor);
    return this.directory.catalog();
  }

  /** Saves master. */
  @Put('admin/master')
  saveMaster(
    @Req() request: Request,
    @Body() input: unknown,
  ) {
    const actor = internalActor(request, this.identity);
    globalAdmin(actor);
    const body = readBodyRecord(input);
    return this.directory.save(
      actor,
      body.value,
      version(body.version),
    );
  }

  /**
   * Returns public catalog information for the admin operations endpoint.
   */
  @Get('public/catalog')
  async publicCatalog() {
    const { value } = await this.directory.catalog();
    if (!(await this.directory.intakeOpen()))
      return {
        categories: [],
        allowCustomCategories: false,
        pilot: value.pilot,
        intakeOpen: false,
      };
    return {
      categories: value.categories
        .filter(
          (item) =>
            item.active &&
            (!value.pilot?.categoryIds.length ||
              value.pilot.categoryIds.includes(item.id)),
        )
        .map(({ id, name }) => ({ id, name })),
      allowCustomCategories: value.allowCustomCategories &&
        !value.pilot?.categoryIds.length,
      pilot: value.pilot,
    };
  }

  /** Returns profile information for the admin operations endpoint. */
  @Get('internal/profile')
  async profile(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    const profile = await this.store.get(`PROFILE:${actor.subject}`, {
      displayName: actor.subject!,
      phone: '',
    });
    return {
      ...profile,
      account: this.identity.accountInfo(actor),
    };
  }

  /** Saves profile. */
  @Put('internal/profile')
  saveProfile(
    @Req() request: Request,
    @Body() input: unknown,
  ) {
    const actor = internalActor(request, this.identity);
    const body = readBodyRecord(input);
    if (
      Object.keys(body).some(
        (key) => !['displayName', 'phone', 'version'].includes(key),
      )
    )
      throw new ValidationError('Kolom profil tidak dikenali.');
    const displayName = string(body.displayName, 100);
    const phone = string(
      body.phone,
      30,
      false,
    );
    if (phone && !/^[+0-9 ()-]{8,30}$/.test(phone))
      throw new ValidationError('Nomor telepon tidak valid.');
    return this.store.put(
      `PROFILE:${actor.subject}`,
      { displayName, phone },
      version(body.version),
      actor,
      'PROFILE_UPDATED',
    );
  }

  /** Returns security information for the admin operations endpoint. */
  @Get('admin/security')
  async security(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    if (!['ADMIN', 'SUPERVISOR'].includes(actor.role) || !actor.scope)
      throw new ForbiddenError();
    const saved = await this.store.get(
      'SECURITY:main',
      emptySecurity,
    );
    const database = this.runtime.databaseConfigured &&
      (await this.runtime.database());
    const storage =
      this.runtime.objectStorageConfigured &&
        (await this.runtime.objectStorage());
    const now = Date.now();
    const gates = gateIds.map((id) => ({
      id,
      passed: saved.value.entries.some(
        (item) =>
          item.kind === 'GATE' &&
          item.id === id &&
          item.status === 'VERIFIED' &&
          item.evidence &&
          item.expiresAt &&
          Date.parse(item.expiresAt) > now,
      ),
    }));
    const blockers = saved.value.entries.filter(
      (item) =>
        item.status !== 'CLOSED' &&
        (item.kind === 'INCIDENT' ||
          (item.kind === 'FINDING' && [
            'CRITICAL',
            'HIGH',
          ].includes(item.severity))),
    );
    return {
      ...saved,
      gates,
      runtime: {
        database,
        storage,
        environment: this.runtime.configuration.environment,
      },
      releaseReady:
        database &&
        storage &&
        this.runtime.configuration.environment === 'production' &&
        gates.every((gate) => gate.passed) &&
        blockers.length === 0,
      canManage: actor.role === 'ADMIN' && actor.scope === 'GLOBAL',
    };
  }

  /** Returns sessions information for the admin operations endpoint. */
  @Get('admin/security/sessions')
  sessions(@Req() request: Request) {
    return {
      items: this.identity.listSessions(
        internalActor(request, this.identity),
      ),
    };
  }

  /** Revokes admin operations through its HTTP endpoint. */
  @Post('admin/security/sessions/:userId/revoke')
  async revoke(
    @Req() request: Request,
    @Param('userId') userId: string,
  ) {
    const actor = internalActor(request, this.identity);
    globalAdmin(actor);
    const count = await this.identity.revokeUserSessions(
      actor,
      string(userId, 100),
    );
    // Audit contains no tokens, hashes, profile contacts or passwords.
    const key = `SESSION_REVOCATION:${userId}`;
    const prior = await this.store.get(
      key,
      { revokedAt: '', count: 0 },
    );
    await this.store.put(
      key,
      { revokedAt: new Date().toISOString(), count },
      prior.version,
      actor,
      'USER_SESSIONS_REVOKED',
    );
    return { revoked: count };
  }

  /** Saves security. */
  @Put('admin/security/:entryId')
  async saveSecurity(
    @Req() request: Request,
    @Param('entryId') entryId: string,
    @Body() input: unknown,
  ) {
    const actor = internalActor(request, this.identity);
    globalAdmin(actor);
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(entryId))
      throw new ValidationError('ID register tidak valid.');
    const body = readBodyRecord(input);
    const kind = body.kind as SecurityEntry['kind'];
    const severity = body.severity as SecurityEntry['severity'];
    const status = body.status as SecurityEntry['status'];
    if (
      !['FINDING', 'INCIDENT', 'GATE'].includes(kind) ||
      ![
        'CRITICAL',
        'HIGH',
        'MEDIUM',
        'LOW',
      ].includes(severity) ||
      ![
        'OPEN',
        'IN_PROGRESS',
        'VERIFIED',
        'CLOSED',
      ].includes(status) ||
      (kind === 'GATE' && !gateIds.includes(
        entryId as (typeof gateIds)[number],
      ))
    )
      throw new ValidationError(
        'Jenis, severity, atau status tidak valid.',
      );
    const evidence = string(
      body.evidence,
      2000,
      false,
      true,
    );
    if (
      ['VERIFIED', 'CLOSED'].includes(status) && evidence.length < 10
    )
      throw new ValidationError(
        'Bukti verifikasi minimal 10 karakter wajib diisi.',
      );
    const expiresAt = body.expiresAt === null ? null : string(
      body.expiresAt,
      40,
    );
    if (
      expiresAt &&
      (!Number.isFinite(
        Date.parse(expiresAt),
      ) || Date.parse(expiresAt) <= Date.now())
    )
      throw new ValidationError(
        'Batas berlaku bukti harus di masa mendatang.',
      );
    if (kind === 'GATE' && status === 'VERIFIED' && !expiresAt)
      throw new ValidationError(
        'Gate wajib memiliki batas berlaku bukti.',
      );
    const current = await this.store.get(
      'SECURITY:main',
      emptySecurity,
    );
    const entry: SecurityEntry = {
      id: entryId,
      kind,
      title: string(body.title, 200),
      severity,
      status,
      owner: string(body.owner, 100),
      evidence,
      expiresAt,
      updatedAt: new Date().toISOString(),
    };
    const existing = current.value.entries.find(
      (item) => item.id === entryId,
    );
    if (existing && existing.kind !== kind)
      throw new ValidationError(
        'Jenis register tidak dapat diubah.',
      );
    if (!existing && current.value.entries.length >= 2000)
      throw new ValidationError(
        'Register penuh. Arsipkan melalui prosedur operasi.',
      );
    return this.store.put(
      'SECURITY:main',
      {
        entries: [
          ...current.value.entries.filter(
            (item) => item.id !== entryId,
          ),
          entry,
        ],
      },
      version(body.version),
      actor,
      `SECURITY_${kind}_${status}`,
    );
  }
}
