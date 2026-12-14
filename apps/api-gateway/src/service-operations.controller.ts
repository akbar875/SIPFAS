import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  AdminReportService,
  capacityWeek,
  DynamicAssignmentService,
  type WeeklyCapacityPolicy,
} from '@sipfas/report-service';
import {
  ForbiddenError,
  ValidationError,
  type ActorContext,
} from '@sipfas/shared-types';
import { OperationsStore } from './operations-store.js';
import { WorkflowDirectory } from './workflow-directory.js';
import { internalActor, readBodyRecord } from './admin-auth.js';

export interface MaintenancePlan {
  id: string;
  title: string;
  reportIds: string[];
  targetDate: string;
  ownerUserId: string;
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  evidence: string;
}
export interface ServiceOperations {
  capacity: WeeklyCapacityPolicy | null;
  plans: MaintenancePlan[];
}
export const emptyServiceOperations: ServiceOperations = {
  capacity: null,
  plans: [],
};
/** Validates text input used by service operations. */
function text(
  value: unknown,
  max: number,
  optional = false,
): string {
  if (
    typeof value !== 'string' ||
    value.length > max ||
    (!optional && !value.trim()) ||
    /[<>]|[^\P{Cc}\t\n\r]/u.test(value)
  )
    throw new ValidationError(
      'Teks rencana operasional tidak valid.',
    );
  return value.trim();
}
/** Validates integer input used by service operations. */
function integer(value: unknown, min = 0): number {
  if (
    !Number.isSafeInteger(value) || Number(value) < min ||
      Number(value) > 10000
  )
    throw new ValidationError(
      'Kapasitas harus berupa bilangan bulat yang valid.',
    );
  return Number(value);
}
/** Validates access input used by service operations. */
function access(
  actor: ActorContext,
  agencyId?: string,
): void {
  if (
    !['ADMIN', 'SUPERVISOR'].includes(actor.role) ||
    !actor.scope ||
    (agencyId && actor.scope !== 'GLOBAL' && actor.scope !== agencyId)
  )
    throw new ForbiddenError();
}
@Controller('internal/service-operations')
export class ServiceOperationsController {
  /** Provides the services used by the service operations endpoints. */
  constructor(
    private readonly identity: AdminSessionService,
    private readonly store: OperationsStore,
    private readonly directory: WorkflowDirectory,
    private readonly reports: AdminReportService,
    private readonly assignments: DynamicAssignmentService,
  ) {}
  /** Lists service operations through its HTTP endpoint. */
  @Get()
  async list(@Req() request: Request) {
    const actor = internalActor(request, this.identity);
    access(actor);
    const catalog = await this.directory.catalog();
    const departments = catalog.value.departments.filter(
      (item) => actor.scope === 'GLOBAL' || actor.scope === item.id,
    );
    const items = await Promise.all(
      departments.map(async (department) => ({
        department,
        ...(await this.store.get(
          `SERVICE_OPERATIONS:${department.id}`,
          emptyServiceOperations,
        )),
        usage: this.assignments
          .capacityUsage(department.id)
          .filter(
            (item) => item.week === capacityWeek(
              new Date().toISOString(),
            ),
          ),
        officers: this.identity
          .listActiveOfficers(department.id)
          .map((officer) => ({
            ...officer,
            label:
              this.assignments
                .listResources(actor, department.id)
                .find(
                  (resource) => resource.userId === officer.id,
                )?.displayName ??
              officer.label,
          })),
      })),
    );
    return {
      items,
      week: capacityWeek(new Date().toISOString()),
      canApproveSurge: actor.role === 'ADMIN' &&
        actor.scope === 'GLOBAL',
    };
  }
  /** Saves service operations through its HTTP endpoint. */
  @Put(':agencyId')
  async save(
    @Req() request: Request,
    @Param('agencyId') agencyId: string,
    @Body() input: unknown,
  ) {
    const actor = internalActor(request, this.identity);
    access(actor, agencyId);
    if (
      !(await this.directory.catalog()).value.departments.some(
        (item) => item.id === agencyId,
      )
    )
      throw new ValidationError('Dinas tidak ditemukan.');
    const body = readBodyRecord(input),
      value = readBodyRecord(body.value);
    if (
      !Number.isSafeInteger(body.version) || Number(body.version) < 0
    )
      throw new ValidationError(
        'Versi rencana operasional tidak valid.',
      );
    const version = Number(body.version);
    const existing = await this.store.get(
      `SERVICE_OPERATIONS:${agencyId}`,
      emptyServiceOperations,
    );
    const raw = value.capacity === null ? null : readBodyRecord(
      value.capacity,
    );
    const capacity: WeeklyCapacityPolicy | null = raw
      ? {
          weeklyUnits: integer(raw.weeklyUnits, 1),
          reserveP3: integer(raw.reserveP3, 1),
          reserveP4: integer(raw.reserveP4, 1),
          surgeUnits: integer(raw.surgeUnits),
          surgeUntil: raw.surgeUntil === null ? null : text(
            raw.surgeUntil,
            40,
          ),
          approvalReference: text(raw.approvalReference, 200),
        }
      : null;
    if (
      capacity &&
      (capacity.reserveP3 + capacity.reserveP4 > capacity.weeklyUnits ||
        (capacity.surgeUntil &&
          !Number.isFinite(Date.parse(capacity.surgeUntil))) ||
        (capacity.surgeUnits > 0 &&
          (!capacity.surgeUntil || Date.parse(
            capacity.surgeUntil,
          ) <= Date.now())))
    )
      throw new ValidationError(
        'Cadangan P3/P4 atau masa berlaku penambahan kapasitas tidak valid.',
      );
    const surgeChanged =
      JSON.stringify(
        [capacity?.surgeUnits ?? 0, capacity?.surgeUntil ?? null],
      ) !==
      JSON.stringify([
        existing.value.capacity?.surgeUnits ?? 0,
        existing.value.capacity?.surgeUntil ?? null,
      ]);
    if (
      (surgeChanged ||
        ((existing.value.capacity?.surgeUnits ?? 0) > 0 &&
          capacity?.approvalReference !==
            existing.value.capacity?.approvalReference)) &&
      (actor.role !== 'ADMIN' || actor.scope !== 'GLOBAL')
    )
      throw new ForbiddenError(
        'Penambahan kapasitas memerlukan persetujuan admin utama dan ' +
          'rujukan persetujuan resmi.',
      );
    if (!capacity && existing.value.capacity)
      throw new ValidationError(
        'Kebijakan kapasitas yang sudah ditetapkan tidak dapat dihapus.',
      );
    if (!Array.isArray(value.plans) || value.plans.length > 200)
      throw new ValidationError(
        'Maksimal 200 rencana pemeliharaan per dinas.',
      );
    const ids = new Set<string>();
    const plans: MaintenancePlan[] = [];
    for (const item of value.plans) {
      const plan = readBodyRecord(item);
      const id = text(plan.id, 80),
        status = text(plan.status, 20),
        targetDate = text(plan.targetDate, 10);
      if (
        !/^[a-zA-Z0-9-]{1,80}$/.test(id) ||
        ids.has(id) ||
        ![
          'PLANNED',
          'ACTIVE',
          'COMPLETED',
          'CANCELLED',
        ].includes(status) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(targetDate) ||
        !Number.isFinite(Date.parse(targetDate)) ||
        new Date(targetDate).toISOString().slice(0, 10) !== targetDate ||
        !Array.isArray(plan.reportIds) ||
        plan.reportIds.length > 100 ||
        plan.reportIds.some(
          (
            id: unknown,
          ) => typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id),
        )
      )
        throw new ValidationError(
          'Rencana, tanggal, atau rujukan laporan tidak valid.',
        );
      const ownerUserId = text(plan.ownerUserId, 100),
        evidence = text(
          plan.evidence,
          1000,
          !['COMPLETED', 'CANCELLED'].includes(status),
        );
      if (
        !this.identity
          .listActiveOfficers(agencyId)
          .some((officer) => officer.id === ownerUserId)
      )
        throw new ValidationError(
          'Penanggung jawab harus akun petugas aktif pada dinas yang sama.',
        );
      await this.reports.assertOperationalReports(
        actor,
        plan.reportIds as string[],
        agencyId,
      );
      ids.add(id);
      plans.push({
        id,
        title: text(plan.title, 160),
        reportIds: [...new Set(plan.reportIds as string[])],
        targetDate,
        ownerUserId,
        status: status as MaintenancePlan['status'],
        evidence,
      });
    }
    if (existing.value.plans.some((plan) => !ids.has(plan.id)))
      throw new ValidationError(
        (
          "Rencana tersimpan tidak boleh dihapus; gunakan status " +
          "dibatalkan dan isi alasan."
        ),
      );
    return this.store.put(
      `SERVICE_OPERATIONS:${agencyId}`,
      { capacity, plans },
      version,
      actor,
      'SERVICE_OPERATIONS_UPDATED',
    );
  }
}
