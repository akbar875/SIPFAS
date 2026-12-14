import {
  ForbiddenError,
  Permission,
  ValidationError,
  type SupervisorAuditActivitiesResponse,
  type SupervisorAuditEntryDto,
  type SupervisorAuditResult,
  type ActorContext,
} from '@sipfas/shared-types';
import type { AuditEntry, ReportUnitOfWork } from './ports.js';
import type { ReportSnapshot } from '../domain/report.js';

export const SUPERVISOR_OPERATIONAL_AUDIT_EVENT_ALLOWLIST = [
  'REPORT_VERIFIED',
  'REPORT_INFORMATION_REQUESTED',
  'REPORT_REJECTED',
  'REPORT_ROUTED',
  'OFFICER_ASSIGNED',
  'FIELD_INSPECTION_STARTED',
  'HANDLING_STARTED',
  'WORK_RESULT_SUBMITTED',
  'WORK_REPAIR_REQUESTED',
  'WORK_RESULT_RESUBMITTED',
  'WORK_APPROVED',
  'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
] as const;

export const SUPERVISOR_AUDIT_PAGE_SIZES = [20, 50, 100] as const;

const operationalEventDefinitions = {
  REPORT_VERIFIED: {
    eventCode: 'REPORT_VERIFIED',
    eventLabel: 'Laporan diverifikasi',
    actionCategory: 'Laporan',
  },
  REPORT_INFORMATION_REQUESTED: {
    eventCode: 'REPORT_INFORMATION_REQUESTED',
    eventLabel: 'Informasi tambahan diminta',
    actionCategory: 'Laporan',
  },
  REPORT_REJECTED: {
    eventCode: 'REPORT_REJECTED',
    eventLabel: 'Laporan ditolak',
    actionCategory: 'Laporan',
  },
  REPORT_ROUTED: {
    eventCode: 'REPORT_ROUTED',
    eventLabel: 'Laporan diarahkan ke instansi',
    actionCategory: 'Laporan',
  },
  REPORT_ASSIGNED: {
    eventCode: 'OFFICER_ASSIGNED',
    eventLabel: 'Petugas ditugaskan',
    actionCategory: 'Penugasan',
  },
  REPORT_REASSIGNED: {
    eventCode: 'OFFICER_ASSIGNED',
    eventLabel: 'Petugas ditugaskan',
    actionCategory: 'Penugasan',
  },
  FIELD_INSPECTION_STARTED: {
    eventCode: 'FIELD_INSPECTION_STARTED',
    eventLabel: 'Pemeriksaan dimulai',
    actionCategory: 'Pemeriksaan',
  },
  HANDLING_STARTED: {
    eventCode: 'HANDLING_STARTED',
    eventLabel: 'Penanganan dimulai',
    actionCategory: 'Penanganan',
  },
  WORK_RESULT_SUBMITTED: {
    eventCode: 'WORK_RESULT_SUBMITTED',
    eventLabel: 'Hasil pekerjaan dikirim',
    actionCategory: 'Hasil pekerjaan',
  },
  WORK_REPAIR_REQUESTED: {
    eventCode: 'WORK_REPAIR_REQUESTED',
    eventLabel: 'Perbaikan diminta',
    actionCategory: 'Hasil pekerjaan',
  },
  WORK_RESULT_RESUBMITTED: {
    eventCode: 'WORK_RESULT_RESUBMITTED',
    eventLabel: 'Hasil perbaikan dikirim',
    actionCategory: 'Hasil pekerjaan',
  },
  WORK_RESULT_APPROVED: {
    eventCode: 'WORK_APPROVED',
    eventLabel: 'Pekerjaan selesai',
    actionCategory: 'Hasil pekerjaan',
  },
  PUBLIC_REPORT_FOLLOW_UP_SUBMITTED: {
    eventCode: 'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
    eventLabel: 'Tindak lanjut publik dikirim',
    actionCategory: 'Tindak lanjut',
  },
} as const;

const allowedActorRoles = [
  'ADMIN',
  'SUPERVISOR',
  'OFFICER',
  'PUBLIC_TRACKING',
] as const;
const allowedResults: readonly SupervisorAuditResult[] = [
  'BERHASIL',
  'DITOLAK',
  'GAGAL',
];
const safeMetadataKeys = new Set(
  ['channel', 'reasonCode', 'workflowVersion'],
);

export interface SupervisorAuditActivitiesQuery {
  page: number;
  pageSize: number;
  from?: string;
  to?: string;
  reportNumber?: string;
  eventCode?: string;
  actorRole?: string;
  result?: SupervisorAuditResult;
}

export interface AuditEntryReader {
  getAuditEntries(): ReadonlyArray<AuditEntry> | Promise<
    ReadonlyArray<AuditEntry>
  >;
}

export class SupervisorAuditService {
  /**
   * Initializes the dependencies and starting state for supervisor audit.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly audit: AuditEntryReader,
  ) {}

  /** Lists supervisor audit data for the caller. */
  async list(
    actor: ActorContext,
    query: SupervisorAuditActivitiesQuery,
  ): Promise<SupervisorAuditActivitiesResponse> {
    assertSupervisorAuditAccess(actor);
    const normalizedQuery = normalizeQuery(query);
    const from = parseDateBoundary(
      normalizedQuery.from,
      'from',
      false,
    );
    const to = parseDateBoundary(
      normalizedQuery.to,
      'to',
      true,
    );
    if (from !== null && to !== null && from > to) {
      throw new ValidationError(
        'Rentang tanggal audit tidak valid.',
      );
    }

    return this.unitOfWork.execute(async (transaction) => {
      const reports = await transaction.reports.findAll();
      const reportById = new Map(
        reports.map((report) => [report.id, report.toSnapshot()]),
      );
      const entries = [...(await this.audit.getAuditEntries())]
        .filter((entry) =>
          isVisibleOperationalEntry(
            entry,
            actor.scope,
            reportById,
            normalizedQuery,
            from,
            to,
          ),
        )
        .sort(
          (left, right) =>
            right.createdAt.localeCompare(left.createdAt) ||
            right.eventId.localeCompare(left.eventId),
        );
      const start = (normalizedQuery.page - 1) * normalizedQuery.pageSize;
      const data = entries
        .slice(start, start + normalizedQuery.pageSize)
        .map((entry) =>
          toSupervisorAuditEntry(
            entry,
            reportById.get(entry.resourceId) ?? null,
          ),
        );

      return {
        data,
        meta: {
          page: normalizedQuery.page,
          pageSize: normalizedQuery.pageSize,
          total: entries.length,
          totalPages: Math.ceil(
            entries.length / normalizedQuery.pageSize,
          ),
        },
      };
    });
  }
}

/** Converts the input to supervisor audit entry. */
export function toSupervisorAuditEntry(
  entry: AuditEntry,
  report: Pick<ReportSnapshot, 'id' | 'reportNumber'> | null,
): SupervisorAuditEntryDto {
  const definition = eventDefinitionFor(entry.action);
  if (!definition)
    throw new ValidationError(
      'Event audit tidak didukung untuk Supervisor.',
    );

  return {
    id: entry.eventId,
    occurredAt: entry.createdAt,
    eventCode: definition.eventCode,
    eventLabel: definition.eventLabel,
    actionCategory: definition.actionCategory,
    reportNumber: report?.reportNumber ?? null,
    reportId: report?.id ?? null,
    actorRole: entry.actorRole,
    actorDisplayName: null,
    previousState: entry.previousState ?? null,
    nextState: entry.nextState ?? null,
    result: entry.result ?? null,
    reasonSummary: safeReasonSummary(entry.reasonSummary),
    safeMetadata: safeMetadata(entry.safeMetadata),
  };
}

/** Rejects values that fail the supervisor audit access check. */
function assertSupervisorAuditAccess(actor: ActorContext): void {
  if (!actor.authenticated) throw new ForbiddenError();
  if (actor.role !== 'SUPERVISOR')
    throw new ForbiddenError(
      'Anda tidak memiliki akses ke audit aktivitas ini.',
    );
  if (
    !actor.permissions?.includes(Permission.AUDIT_OPERATIONAL_READ)
  ) {
    throw new ForbiddenError(
      'Permission audit operasional belum diberikan.',
    );
  }
  if (!actor.scope) throw new ForbiddenError(
    'Scope Supervisor belum ditetapkan.',
  );
}

/** Normalizes query. */
function normalizeQuery(
  query: SupervisorAuditActivitiesQuery,
): SupervisorAuditActivitiesQuery {
  if (!Number.isInteger(query.page) || query.page < 1)
    throw new ValidationError('Parameter halaman tidak valid.');
  if (
    !SUPERVISOR_AUDIT_PAGE_SIZES.includes(
      query.pageSize as (typeof SUPERVISOR_AUDIT_PAGE_SIZES)[number],
    )
  ) {
    throw new ValidationError('Ukuran halaman audit tidak valid.');
  }
  if (
    query.eventCode !== undefined &&
    !SUPERVISOR_OPERATIONAL_AUDIT_EVENT_ALLOWLIST.includes(
      query.eventCode as (
        typeof SUPERVISOR_OPERATIONAL_AUDIT_EVENT_ALLOWLIST
      )[number],
    )
  ) {
    throw new ValidationError('Jenis aktivitas audit tidak valid.');
  }
  if (
    query.actorRole !== undefined &&
    !allowedActorRoles.includes(
      query.actorRole as (typeof allowedActorRoles)[number],
    )
  ) {
    throw new ValidationError('Role pelaku audit tidak valid.');
  }
  if (
    query.result !== undefined && !allowedResults.includes(
      query.result,
    )
  ) {
    throw new ValidationError('Status hasil audit tidak valid.');
  }
  const reportNumber = query.reportNumber?.trim().toLowerCase();
  const eventCode = query.eventCode?.trim();
  const actorRole = query.actorRole?.trim();
  return {
    page: query.page,
    pageSize: query.pageSize,
    ...(query.from?.trim() ? { from: query.from.trim() } : {}),
    ...(query.to?.trim() ? { to: query.to.trim() } : {}),
    ...(reportNumber ? { reportNumber } : {}),
    ...(eventCode ? { eventCode } : {}),
    ...(actorRole ? { actorRole } : {}),
    ...(query.result ? { result: query.result } : {}),
  };
}

/** Parses date boundary. */
function parseDateBoundary(
  value: string | undefined,
  field: string,
  end: boolean,
): number | null {
  if (!value?.trim()) return null;
  const normalized = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(normalized);
  const parsed = Date.parse(
    dateOnly ? `${normalized}T00:00:00+07:00` : normalized,
  );
  if (!Number.isFinite(parsed))
    throw new ValidationError(`Parameter ${field} tidak valid.`);
  if (end && dateOnly) return parsed + 86_400_000;
  return parsed;
}

/** Checks whether the input qualifies as visible operational entry. */
function isVisibleOperationalEntry(
  entry: AuditEntry,
  supervisorScope: string | null,
  reportById: ReadonlyMap<string, ReportSnapshot>,
  query: SupervisorAuditActivitiesQuery,
  from: number | null,
  to: number | null,
): boolean {
  const definition = eventDefinitionFor(entry.action);
  if (
    !definition ||
    !SUPERVISOR_OPERATIONAL_AUDIT_EVENT_ALLOWLIST.includes(
      definition.eventCode as (
        typeof SUPERVISOR_OPERATIONAL_AUDIT_EVENT_ALLOWLIST
      )[number],
    )
  )
    return false;
  if (
    entry.resourceType !== 'REPORT' || !entry.resourceId
  ) return false;
  const report = reportById.get(entry.resourceId);
  if (
    !report ||
    !supervisorScope ||
    (supervisorScope !== 'GLOBAL' &&
      report.departmentId !== supervisorScope)
  )
    return false;

  const occurredAt = Date.parse(entry.createdAt);
  if (
    !Number.isFinite(occurredAt) ||
    (from !== null && occurredAt < from) ||
    (to !== null && occurredAt >= to)
  )
    return false;
  if (
    query.reportNumber &&
    !report.reportNumber.toLowerCase().includes(query.reportNumber)
  )
    return false;
  if (
    query.eventCode && definition.eventCode !== query.eventCode
  ) return false;
  if (
    query.actorRole && entry.actorRole !== query.actorRole
  ) return false;
  if (query.result && entry.result !== query.result) return false;
  return true;
}

/** Finds the audit event definition for the requested activity. */
function eventDefinitionFor(action: string) {
  return operationalEventDefinitions[
    action as keyof typeof operationalEventDefinitions
  ];
}

/** Prepares a reason summary that can be included in the audit response. */
function safeReasonSummary(
  value: string | null | undefined,
): string | null {
  if (!value?.trim()) return null;
  const normalized = value.trim();
  if (normalized.length > 240)
    return `${normalized.slice(0, 237)}...`;
  if (
    new RegExp(
      '[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}|\\b(?:token|secret|password|' +
        'authorization|cookie|stack trace|select\\s+.+\\s+from)\\b|' +
        '\\b\\+?\\d[\\d ()-]{7,}\\d\\b',
      'i',
    ).test(normalized)
  )
    return null;
  return normalized;
}

/** Selects the metadata fields that can appear in the audit response. */
function safeMetadata(
  metadata: Record<string, unknown> | null | undefined,
): Record<string, string | number | boolean | null> | null {
  if (!metadata) return null;
  const projected = Object.entries(metadata).reduce<
    Record<string, string | number | boolean | null>
  >((result, [key, value]) => {
    if (!safeMetadataKeys.has(key)) return result;
    if (
      value === null || typeof value === 'number' ||
        typeof value === 'boolean'
    ) {
      result[key] = value;
      return result;
    }
    if (
      typeof value === 'string' &&
      !new RegExp(
        '[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}|\\b(?:token|secret|password|' +
          'authorization|cookie)\\b|\\b\\+?\\d[\\d ()-]{7,}\\d\\b',
        'i',
      ).test(value)
    ) {
      result[key] = value.slice(0, 120);
    }
    return result;
  }, {});
  return Object.keys(projected).length > 0 ? projected : null;
}
