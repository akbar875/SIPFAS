import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type AdminDashboardDto,
  type AdminRecapDto,
  type AdminReportDto,
  type AdminReportSummaryDto,
  type ActorContext,
  type ReportPriority,
  type ReportStatus,
  type DynamicWorkstreamDto,
} from '@sipfas/shared-types';
import { EventType } from '@sipfas/event-contracts';
import {
  Report,
  type ReportSnapshot,
} from '../domain/report.js';
import type {
  Clock,
  IdGenerator,
  ReportUnitOfWork,
  ReportTransaction,
} from './ports.js';
import type {
  PublicFeedbackService,
} from './public-feedback.service.js';

export interface AdminReportsQuery {
  order?: 'attention' | 'priority-fifo';
  page: number;
  pageSize: number;
  search?: string;
  status?: ReportStatus;
  filter?: 'all' | 'active' | 'done' | 'overdue' | 'incoming';
  focus?: 'high-priority' | 'escalation' | 'verification' | 'history';
}

export interface AdminReportsPage {
  items: AdminReportSummaryDto[];
  page: number;
  pageSize: number;
  total: number;
}

export interface AdminMapQuery {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
  status?: ReportStatus;
  priority?: ReportPriority;
  departmentId?: string;
  categoryId?: string;
  overdue?: boolean;
}

export interface InternalMapFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: {
    reportId: string;
    reportNumber: string;
    categoryId: string;
    status: ReportStatus;
    priority: ReportPriority | null;
    isOverdue: boolean;
    departmentId: string | null;
    updatedAt: string;
  };
}

export interface InternalMapFeatureCollection {
  type: 'FeatureCollection';
  features: InternalMapFeature[];
  truncated: boolean;
}

export interface RoutingInput {
  departmentId: string;
  divisionId?: string | null;
}

export interface VerificationInput {
  categoryId: string;
  priority: ReportPriority;
  note?: string | null;
}

export interface AssignmentInput {
  officerId: string;
  targetCompletionAt: string;
  instructionNote?: string | null;
}

const allowedPriorities: readonly ReportPriority[] = [
  'DARURAT',
  'TINGGI',
  'SEDANG',
  'RENDAH',
];
const terminalStatuses: readonly ReportStatus[] = [
  'SELESAI',
  'DITOLAK',
];

/** Rejects values that fail the admin check. */
function assertAdmin(actor: ActorContext): void {
  if (
    !actor.authenticated || actor.role !== 'ADMIN'
  ) throw new ForbiddenError();
}

/** Rejects values that fail the valid priority check. */
function assertValidPriority(priority: ReportPriority): void {
  if (!allowedPriorities.includes(priority)) {
    throw new ValidationError('Priority laporan tidak dikenali.');
  }
}

/** Rejects values that fail the scope check. */
function assertScope(
  actor: ActorContext,
  report: ReportSnapshot,
  departmentId?: string,
): void {
  if (actor.scope === 'GLOBAL') return;
  if (!actor.scope) throw new ForbiddenError(
    'Scope Admin belum ditetapkan.',
  );
  const targetDepartmentId = departmentId ?? report.departmentId;
  if (targetDepartmentId !== actor.scope) {
    throw new ForbiddenError('Laporan berada di luar scope Admin.');
  }
}

/** Checks whether the searchable fields match the requested search term. */
function matchesSearch(
  report: ReportSnapshot,
  search: string | undefined,
): boolean {
  if (!search) return true;
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return (
    report.reportNumber.toLowerCase().includes(needle) ||
    report.categoryId.toLowerCase().includes(needle) ||
    report.description.toLowerCase().includes(needle) ||
    report.address?.toLowerCase().includes(needle) === true
  );
}

export class AdminReportService {
  /** Initializes the dependencies and starting state for admin report. */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly feedback?: PublicFeedbackService,
    private readonly hasAdditionalReadScope?: (
      actor: ActorContext,
      reportId: string,
    ) => boolean,
    private readonly workstreams?: (
      actor: ActorContext,
      reportId: string,
    ) => DynamicWorkstreamDto[],
  ) {}

  /** Reads all. */
  private async readAll(
    transaction: ReportTransaction,
    actor: ActorContext,
  ): Promise<Report[]> {
    const now = this.clock.now();
    return (await transaction.reports.findAll()).map((report) => {
      const snapshot = report.toSnapshot();
      const streams = this.workstreams?.(actor, report.id) ?? [];
      if (
        streams.length && !terminalStatuses.includes(snapshot.status)
      ) {
        snapshot.updatedAt = [
          snapshot.updatedAt,
          ...streams.map((stream) => stream.updatedAt)
        ]
          .sort()
          .at(-1)!;
        snapshot.adminAttentionAt = [
          snapshot.adminAttentionAt,
          snapshot.updatedAt,
        ]
          .sort()
          .at(-1)!;
        const phases: Array<[string, ReportStatus]> = [
          ['WAITING_RESULT_REVIEW', 'MENUNGGU_VERIFIKASI_HASIL'],
          ['REPAIR_REQUIRED', 'PERLU_PERBAIKAN'],
          ['WORK_IN_PROGRESS', 'SEDANG_DITANGANI'],
          ['INSPECTION_IN_PROGRESS', 'PEMERIKSAAN_LAPANGAN'],
          ['WAITING_REPAIR_CREW', 'DIJADWALKAN'],
          ['REPAIR_CREW_ASSIGNED', 'DIJADWALKAN'],
          ['INSPECTION_ASSIGNED', 'DIJADWALKAN'],
          ['WAITING_INSPECTION_ASSIGNMENT', 'DIALIHKAN_KE_INSTANSI'],
        ];
        snapshot.status =
          phases.find(
            ([phase]) => streams.some(
              (stream) => stream.phase === phase,
            ),
          )?.[1] ??
          snapshot.status;
        const deadlines = streams
          .filter(
            (stream) =>
              stream.phase !== 'APPROVED' &&
              stream.crew?.workStartedAt &&
              stream.resourceRequirement,
          )
          .map((stream) =>
            new Date(
              Date.parse(stream.crew!.workStartedAt!) +
                stream.resourceRequirement!.estimatedDurationMinutes * 60000,
            ).toISOString(),
          );
        if (deadlines.length)
          snapshot.targetCompletionAt = deadlines.sort()[0]!;
      }
      if (
        snapshot.escalation &&
        !snapshot.escalation.resolvedAt &&
        !terminalStatuses.includes(snapshot.status) &&
        (actor.scope === 'GLOBAL' ||
          actor.scope === snapshot.escalation.departmentId)
      )
        snapshot.status = 'PERLU_ESKALASI';
      return Report.rehydrate(snapshot, now);
    });
  }

  /** Checks permission to read report. */
  private canReadReport(
    actor: ActorContext,
    report: ReportSnapshot,
  ): boolean {
    try {
      assertScope(actor, report);
      return true;
    } catch {
      return this.hasAdditionalReadScope?.(
        actor,
        report.id,
      ) === true;
    }
  }

  /** Links duplicate. */
  async linkDuplicate(
    actor: ActorContext,
    reportId: string,
    targetReportId: string,
    reason: string,
  ) {
    assertAdmin(actor);
    if (
      typeof reason !== 'string' ||
      reason.trim().length < 10 ||
      reason.length > 500 ||
      /[<>]|[^\P{Cc}\t\n\r]/u.test(reason)
    )
      throw new ValidationError(
        'Alasan publik duplikat harus berisi 10–500 karakter.',
      );
    return this.unitOfWork.execute(async (transaction) => {
      const source = await this.findReport(
        transaction.reports,
        reportId,
      );
      const target = await this.findReport(
        transaction.reports,
        targetReportId,
      );
      assertScope(actor, source.toSnapshot());
      assertScope(actor, target.toSnapshot());
      const existing = source.toSnapshot().duplicateOf;
      if (
        existing?.reportId === targetReportId &&
          existing.reason === reason.trim()
      )
        return {
          reportId,
          targetReportNumber: target.reportNumber,
        };
      if (
        source.toSnapshot().categoryId !== target.toSnapshot().categoryId
      )
        throw new ValidationError(
          (
            "Laporan duplikat harus memiliki kategori yang sama dengan " +
            "laporan utama."
          ),
        );
      const now = this.clock.now();
      source.linkDuplicate(
        target.toSnapshot(),
        reason.trim(),
        now,
      );
      await transaction.reports.save(source);
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: actor.subject,
        actorRole: actor.role,
        action: 'REPORT_DUPLICATE_LINKED',
        resourceType: 'REPORT',
        resourceId: reportId,
        requestId: actor.requestId,
        createdAt: now,
        result: 'BERHASIL',
        safeMetadata: { targetReportId },
      });
      await transaction.timeline.append({
        eventId: this.ids.next(),
        reportId,
        sequenceNo: await transaction.timeline.nextSequence(reportId),
        type: 'REPORT_DUPLICATE_LINKED',
        label: 'Laporan dihubungkan ke penanganan utama',
        note: reason.trim(),
        occurredAt: now,
      });
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType: 'report.duplicate.linked.v1',
        occurredAt: now,
        source: 'report-service',
        correlationId: actor.requestId,
        data: {
          reportId,
          reportNumber: source.reportNumber,
          targetReportId,
          departmentId: target.departmentId,
        },
      });
      return {
        reportId,
        targetReportNumber: target.reportNumber,
      };
    });
  }

  /** Rejects values that fail the operational reports check. */
  async assertOperationalReports(
    actor: ActorContext,
    reportIds: string[],
    agencyId: string,
  ): Promise<void> {
    if (
      !actor.authenticated ||
      !['ADMIN', 'SUPERVISOR'].includes(actor.role) ||
      !actor.scope ||
      (actor.scope !== 'GLOBAL' && actor.scope !== agencyId)
    )
      throw new ForbiddenError();
    await this.unitOfWork.execute(async (transaction) => {
      for (const id of reportIds) {
        const report = await this.findReport(
          transaction.reports,
          id,
        );
        if (
          !this.canReadReport(actor, report.toSnapshot()) ||
          (report.departmentId !== agencyId &&
            !this.workstreams?.(actor, id).some(
              (stream) => stream.agencyId === agencyId,
            ))
        )
          throw new ForbiddenError(
            'Rujukan pemeliharaan harus berada pada dinas yang sama.',
          );
      }
    });
  }

  /** Validates escalation input used by admin report. */
  async escalation(actor: ActorContext, reportId: string) {
    if (
      !actor.authenticated || ![
        'ADMIN',
        'SUPERVISOR',
      ].includes(actor.role) || !actor.scope
    )
      throw new ForbiddenError();
    return this.unitOfWork.execute(async (transaction) => {
      const report = await this.findReport(
        transaction.reports,
        reportId,
      );
      if (
        !this.canReadReport(actor, report.toSnapshot())
      ) throw new ForbiddenError();
      const escalation = report.toSnapshot().escalation ?? null;
      return {
        escalation,
        canResolve: Boolean(
          escalation &&
          !escalation.resolvedAt &&
          (actor.scope === 'GLOBAL' ||
            actor.scope === escalation.departmentId),
        ),
      };
    });
  }

  /** Changes escalation. */
  async changeEscalation(
    actor: ActorContext,
    reportId: string,
    note: string,
    resolve: boolean,
  ) {
    if (
      !actor.authenticated || ![
        'ADMIN',
        'SUPERVISOR',
      ].includes(actor.role) || !actor.scope
    )
      throw new ForbiddenError();
    if (
      typeof note !== 'string' ||
      note.trim().length < 10 ||
      note.length > 500 ||
      /[<>]|[^\P{Cc}\t\n\r]/u.test(note)
    )
      throw new ValidationError(
        'Alasan atau keputusan eskalasi harus berisi 10–500 karakter.',
      );
    return this.unitOfWork.execute(async (transaction) => {
      const report = await this.findReport(
        transaction.reports,
        reportId,
      );
      const before = report.toSnapshot();
      if (!this.canReadReport(
        actor,
        before,
      )) throw new ForbiddenError();
      if (
        resolve &&
        before.escalation &&
        actor.scope !== 'GLOBAL' &&
        actor.scope !== before.escalation.departmentId
      )
        throw new ForbiddenError(
          (
            "Hanya dinas pengaju atau Admin global yang dapat " +
            "menyelesaikan eskalasi."
          ),
        );
      const now = this.clock.now();
      const action = resolve
        ? 'REPORT_ESCALATION_RESOLVED'
        : 'REPORT_ESCALATED';
      if (resolve) report.resolveEscalation(note.trim(), now);
      else
        report.raiseEscalation(
          note.trim(),
          actor.subject!,
          actor.scope === 'GLOBAL'
            ? report.departmentId
            : actor.scope,
          now,
        );
      await transaction.reports.save(report);
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: actor.subject,
        actorRole: actor.role,
        action,
        resourceType: 'REPORT',
        resourceId: report.id,
        requestId: actor.requestId,
        createdAt: now,
        result: 'BERHASIL',
        reasonSummary: note.trim(),
      });
      await transaction.timeline.append({
        eventId: this.ids.next(),
        reportId: report.id,
        sequenceNo: await transaction.timeline.nextSequence(report.id),
        type: action,
        label: resolve
          ? 'Keputusan eskalasi dicatat'
          : 'Laporan dieskalasi',
        note: note.trim(),
        occurredAt: now,
      });
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType: resolve
          ? 'report.escalation.resolved.v1'
          : 'report.escalation.raised.v1',
        occurredAt: now,
        source: 'report-service',
        correlationId: actor.requestId,
        data: {
          reportId: report.id,
          reportNumber: report.reportNumber,
          departmentId: report.toSnapshot().escalation?.departmentId,
        },
      });
      return { escalation: report.toSnapshot().escalation! };
    });
  }

  /** Resolves dashboard for admin report. */
  async dashboard(actor: ActorContext): Promise<AdminDashboardDto> {
    assertAdmin(actor);
    const dashboard = await this.dashboardForRole(actor);
    if (!this.feedback) return dashboard;
    try {
      const feedback = await this.feedback.getAdminSummary(actor);
      return {
        ...dashboard,
        feedback: {
          averageRating: feedback.averageRating,
          totalRatings: feedback.totalRatings,
          pendingModeration: feedback.pendingModeration,
        },
      };
    } catch {
      // Feedback analytics must not make the operational Admin KPI
      // unavailable.
      return dashboard;
    }
  }

  /** Validates dashboard for role input used by admin report. */
  async dashboardForRole(actor: ActorContext): Promise<AdminDashboardDto> {
    if (
      !actor.authenticated || actor.role === 'PUBLIC'
    ) throw new ForbiddenError();
    return this.unitOfWork.execute(async (transaction) => {
      const reports = await this.readAll(transaction, actor);
      const scopedReports = reports.filter((report) => {
        if (
          actor.role === 'OFFICER' &&
          report.assignedOfficerId !== actor.subject &&
          !this.hasAdditionalReadScope?.(actor, report.id)
        )
          return false;
        return this.canReadReport(actor, report.toSnapshot());
      });
      const snapshots = scopedReports.map(
        (report) => report.toSnapshot(),
      );
      const now = this.clock.now();
      /**
       * Formats the date in Western Indonesian Time for report operations.
       */
      const wibDate = (value: string) =>
        new Date(
          Date.parse(value) + 7 * 3_600_000,
        ).toISOString().slice(0, 10);
      const today = wibDate(now);
      const currentMonth = new Date(
        `${today.slice(0, 7)}-01T00:00:00Z`,
      );
      const monthly = Array.from({
        length: 6,
      }, (_, index) => ({
        month: new Date(
          Date.UTC(
            currentMonth.getUTCFullYear(),
            currentMonth.getUTCMonth() - 5 + index,
            1,
          ),
        )
          .toISOString()
          .slice(0, 7),
        count: 0,
      }));
      const categories = new Map<string, number>();
      const statuses = new Map<ReportStatus, number>();
      for (const snapshot of snapshots) {
        const month = monthly.find(
          (item) => item.month === wibDate(
            snapshot.createdAt,
          ).slice(0, 7),
        );
        if (month) month.count++;
        categories.set(
          snapshot.categoryId,
          (categories.get(snapshot.categoryId) ?? 0) + 1,
        );
        statuses.set(
          snapshot.status,
          (statuses.get(snapshot.status) ?? 0) + 1,
        );
      }
      const completed = snapshots.filter(
        (report) => report.status === 'SELESAI',
      );
      const withDeadline = completed.filter(
        (report) => report.completedAt && report.targetCompletionAt,
      );
      const completionDays = completed
        .filter((report) => report.completedAt)
        .map(
          (report) =>
            Math.max(
              0,
              Date.parse(
                report.completedAt!,
              ) - Date.parse(report.createdAt),
            ) /
            86_400_000,
        );
      return {
        waitingVerification: scopedReports.filter(
          (report) => report.status === 'MENUNGGU_VERIFIKASI',
        ).length,
        unassigned: scopedReports.filter(
          (report) =>
            report.assignedOfficerId === null &&
            !this.workstreams?.(actor, report.id).some(
              (stream) => stream.inspectionAssignments.length ||
                stream.crew,
            ) &&
            !terminalStatuses.includes(report.status),
        ).length,
        overdue: scopedReports.filter(
          (report) => report.toSnapshot().isOverdue,
        ).length,
        totalReports: scopedReports.length,
        priorityHigh: scopedReports.filter(
          (report) =>
            report.toSnapshot().priority === 'TINGGI' ||
            report.toSnapshot().priority === 'DARURAT',
        ).length,
        needsEscalation: scopedReports.filter(
          (report) => report.status === 'PERLU_ESKALASI',
        )
          .length,
        waitingResult: scopedReports.filter(
          (report) => report.status === 'MENUNGGU_VERIFIKASI_HASIL',
        ).length,
        activeTasks: scopedReports.filter(
          (report) => !terminalStatuses.includes(report.status),
        )
          .length,
        analytics: {
          generatedAt: now,
          reportsToday: snapshots.filter(
            (report) => wibDate(report.createdAt) === today,
          )
            .length,
          handling: statuses.get('SEDANG_DITANGANI') ?? 0,
          completed: completed.length,
          rejected: statuses.get('DITOLAK') ?? 0,
          routed: statuses.get('DIALIHKAN_KE_INSTANSI') ?? 0,
          pendingTasks: snapshots.filter((report) =>
            [
              'DIJADWALKAN',
              'PERLU_PERBAIKAN',
              'DIBUKA_KEMBALI',
            ].includes(report.status),
          ).length,
          historyTasks: snapshots.filter(
            (report) => terminalStatuses.includes(report.status),
          )
            .length,
          emergency: snapshots.filter(
            (report) =>
              report.priority === 'DARURAT' && !terminalStatuses.includes(
                report.status,
              ),
          ).length,
          reopened: statuses.get('DIBUKA_KEMBALI') ?? 0,
          onTimePercent: withDeadline.length
            ? Math.round(
                (withDeadline.filter(
                  (report) => report.completedAt! <= report.targetCompletionAt!,
                ).length /
                  withDeadline.length) *
                  100,
              )
            : null,
          averageCompletionDays: completionDays.length
            ? Number(
                (
                  completionDays.reduce(
                    (sum, days) => sum + days,
                    0,
                  ) / completionDays.length
                ).toFixed(1),
              )
            : null,
          monthly,
          categories: [...categories]
            .map(([categoryId, count]) => ({
              categoryId,
              count,
            }))
            .sort(
              (a, b) => b.count - a.count || a.categoryId.localeCompare(
                b.categoryId,
              ),
            )
            .slice(0, 5),
          statuses: [...statuses].map(
            ([status, count]) => ({ status, count }),
          ),
          latestReports: [...scopedReports]
            .sort(
              (a, b) =>
                b.toSnapshot().createdAt.localeCompare(
                  a.toSnapshot().createdAt,
                ) ||
                b.id.localeCompare(a.id),
            )
            .slice(0, 5)
            .map((report) => report.toAdminSummaryDto()),
        },
      };
    });
  }

  /** Lists admin report data for the caller. */
  async list(
    actor: ActorContext,
    query: AdminReportsQuery,
  ): Promise<AdminReportsPage> {
    assertAdmin(actor);
    return this.listForRole(actor, query);
  }

  /** Returns the IDs of reports the current actor may access. */
  async accessibleReportIds(
    actor: ActorContext,
    reportIds: string[],
  ): Promise<Set<string>> {
    if (
      !actor.authenticated || actor.role === 'PUBLIC'
    ) throw new ForbiddenError();
    const candidates = new Set(reportIds);
    if (candidates.size === 0) return new Set();
    return this.unitOfWork.execute(
      async (transaction) =>
        new Set(
          (await transaction.reports.findAll())
            .filter((report) => candidates.has(report.id))
            .filter(
              (report) =>
                actor.role !== 'OFFICER' ||
                report.assignedOfficerId === actor.subject ||
                this.hasAdditionalReadScope?.(actor, report.id),
            )
            .filter(
              (report) => this.canReadReport(
                actor,
                report.toSnapshot(),
              ),
            )
            .map((report) => report.id),
        ),
    );
  }

  /** Loads the aggregated results shown in the recap. */
  async recap(
    actor: ActorContext,
    range: { from?: string; to?: string } = {},
  ): Promise<AdminRecapDto> {
    if (
      !actor.authenticated || actor.role === 'PUBLIC'
    ) throw new ForbiddenError();
    return this.unitOfWork.execute(async (transaction) => {
      const reports = (await this.readAll(
        transaction,
        actor,
      )).filter((report) => {
        const snapshot = report.toSnapshot();
        if (
          actor.role === 'OFFICER' &&
          snapshot.assignedOfficerId !== actor.subject &&
          !this.hasAdditionalReadScope?.(actor, snapshot.id)
        )
          return false;
        return (
          this.canReadReport(actor, snapshot) &&
          (!range.from || snapshot.createdAt >= range.from) &&
          (!range.to || snapshot.createdAt < range.to)
        );
      });
      const categories = new Map<string, number>();
      for (const report of reports)
        categories.set(
          report.toSnapshot().categoryId,
          (categories.get(report.toSnapshot().categoryId) ?? 0) + 1,
        );
      const averageResponseDays =
        reports.length === 0
          ? 0
          : await (async () => {
              const responses: number[] = [];
              for (const report of reports) {
                const timeline =
                  await transaction.timeline.findByReportId(report.id);
                const first = timeline
                  .filter((event) =>
                    [
                      'REPORT_VERIFIED',
                      'REPORT_INFORMATION_REQUESTED',
                      'REPORT_REJECTED',
                    ].includes(event.type),
                  )
                  .sort(
                    (a, b) => a.occurredAt.localeCompare(
                      b.occurredAt,
                    ),
                  )[0];
                if (first)
                  responses.push(
                    Math.max(
                      0,
                      Date.parse(first.occurredAt) - Date.parse(
                        report.toSnapshot().createdAt,
                      ),
                    ) / 86_400_000,
                  );
              }
              return responses.length
                ? responses.reduce(
                  (a, b) => a + b,
                  0,
                ) / responses.length
                : 0;
            })();
      return {
        totalReports: reports.length,
        completedReports: reports.filter(
          (report) => report.status === 'SELESAI',
        ).length,
        overdueReports: reports.filter(
          (report) => report.toSnapshot().isOverdue,
        ).length,
        averageResponseDays: Number(averageResponseDays.toFixed(1)),
        categories: [...categories.entries()]
          .map(([categoryId, count]) => ({
            categoryId,
            count,
          }))
          .sort((left, right) => right.count - left.count),
      };
    });
  }

  /** Lists admin report entries visible to the role. */
  async listForRole(
    actor: ActorContext,
    query: AdminReportsQuery,
  ): Promise<AdminReportsPage> {
    if (
      !actor.authenticated || actor.role === 'PUBLIC'
    ) throw new ForbiddenError();
    if (
      !Number.isSafeInteger(query.page) ||
      !Number.isSafeInteger(query.pageSize) ||
      query.page < 1 ||
      query.pageSize < 1
    )
      throw new ValidationError('Parameter halaman tidak valid.');
    const page = Math.max(1, Math.floor(query.page));
    const pageSize = Math.min(
      100,
      Math.max(1, Math.floor(query.pageSize)),
    );

    return this.unitOfWork.execute(async (transaction) => {
      const filtered = (await this.readAll(transaction, actor))
        .filter((report) => {
          const snapshot = report.toSnapshot();
          if (
            actor.role === 'OFFICER' &&
            snapshot.assignedOfficerId !== actor.subject &&
            !this.hasAdditionalReadScope?.(actor, snapshot.id)
          )
            return false;
          return this.canReadReport(actor, snapshot);
        })
        .filter(
          (report) => !query.status || report.status === query.status,
        )
        .filter((report) => {
          const snapshot = report.toSnapshot();
          if (
            query.filter === 'incoming' &&
            ![
              'MENUNGGU_VERIFIKASI',
              'MENUNGGU_INFORMASI',
            ].includes(snapshot.status)
          )
            return false;
          if (
            query.filter === 'active' && terminalStatuses.includes(
              snapshot.status,
            )
          )
            return false;
          if (
            query.filter === 'done' && snapshot.status !== 'SELESAI'
          ) return false;
          if (
            query.filter === 'overdue' && !snapshot.isOverdue
          ) return false;
          if (
            query.focus === 'high-priority' &&
            !['TINGGI', 'DARURAT'].includes(snapshot.priority ?? '')
          )
            return false;
          if (
            query.focus === 'escalation' &&
              snapshot.status !== 'PERLU_ESKALASI'
          )
            return false;
          if (
            query.focus === 'verification' &&
              snapshot.status !== 'MENUNGGU_VERIFIKASI_HASIL'
          )
            return false;
          if (
            query.focus === 'history' && ![
              'SELESAI',
              'DITOLAK',
            ].includes(snapshot.status)
          )
            return false;
          return true;
        })
        .filter(
          (report) => matchesSearch(
            report.toSnapshot(),
            query.search,
          ),
        )
        .sort((left, right) => {
          const leftSnapshot = left.toSnapshot();
          const rightSnapshot = right.toSnapshot();
          if (
            query.order === 'priority-fifo' &&
            query.filter !== 'done' &&
            query.focus !== 'history'
          ) {
            /**
             * Assigns a relative order to items in the administrative
             * report view.
             */
            const rank = (snapshot: ReportSnapshot) =>
              terminalStatuses.includes(snapshot.status)
                ? 6
                : ({
                  DARURAT: 0,
                  TINGGI: 1,
                  SEDANG: 2,
                  RENDAH: 3,
                }[
                    snapshot.priority ?? 'SEDANG'
                  ] ?? 4);
            return (
              rank(leftSnapshot) - rank(rightSnapshot) ||
              leftSnapshot.createdAt.localeCompare(
                rightSnapshot.createdAt,
              ) ||
              leftSnapshot.id.localeCompare(rightSnapshot.id)
            );
          }
          return (
            rightSnapshot.adminAttentionAt.localeCompare(
              leftSnapshot.adminAttentionAt,
            ) ||
            rightSnapshot.createdAt.localeCompare(
              leftSnapshot.createdAt,
            ) ||
            rightSnapshot.id.localeCompare(leftSnapshot.id)
          );
        });
      const start = (page - 1) * pageSize;
      return {
        items: filtered
          .slice(start, start + pageSize)
          .map((report) => report.toAdminSummaryDto()),
        page,
        pageSize,
        total: filtered.length,
      };
    });
  }

  /** Validates performance input used by admin report. */
  async performance(actor: ActorContext) {
    if (
      !actor.authenticated || ![
        'ADMIN',
        'SUPERVISOR',
      ].includes(actor.role) || !actor.scope
    )
      throw new ForbiddenError();
    return this.unitOfWork.execute(async (transaction) => {
      const metrics = new Map<
        string,
        {
          officerId: string;
          assigned: number;
          active: number;
          completed: number;
          onTime: number;
          withDeadline: number;
          overdue: number;
        }
      >();
      for (const report of await this.readAll(transaction, actor)) {
        const s = report.toSnapshot();
        if (!this.canReadReport(actor, s)) continue;
        const ids = new Set([
          ...(s.assignedOfficerId ? [s.assignedOfficerId] : []),
          ...(this.workstreams?.(
            actor,
            report.id,
          ) ?? []).flatMap((stream) => [
            ...stream.inspectionAssignments.map(
              (item) => item.userId,
            ),
            ...(stream.crew?.members.map(
              (item) => item.userId,
            ) ?? []),
          ]),
        ]);
        for (const officerId of ids) {
          const metric = metrics.get(officerId) ?? {
            officerId,
            assigned: 0,
            active: 0,
            completed: 0,
            onTime: 0,
            withDeadline: 0,
            overdue: 0,
          };
          metric.assigned++;
          if (!terminalStatuses.includes(s.status))
            metric.active++;
          if (s.status === 'SELESAI') {
            metric.completed++;
            if (s.targetCompletionAt && s.completedAt) {
              metric.withDeadline++;
              if (
                s.completedAt <= s.targetCompletionAt
              ) metric.onTime++;
            }
          }
          if (
            s.isOverdue && !terminalStatuses.includes(s.status)
          ) metric.overdue++;
          metrics.set(officerId, metric);
        }
      }
      return {
        generatedAt: this.clock.now(),
        items: [...metrics.values()].map((item) => ({
          ...item,
          onTimePercent: item.withDeadline
            ? Math.round((item.onTime / item.withDeadline) * 100)
            : null,
        })),
      };
    });
  }

  /** Maps for role. */
  async mapForRole(
    actor: ActorContext,
    query: AdminMapQuery,
  ): Promise<InternalMapFeatureCollection> {
    if (
      !actor.authenticated || actor.role === 'PUBLIC'
    ) throw new ForbiddenError();
    const bounds = [
      query.west,
      query.south,
      query.east,
      query.north,
    ].every(Number.isFinite);
    if (
      !bounds ||
      query.west < -180 ||
      query.east > 180 ||
      query.south < -90 ||
      query.north > 90 ||
      query.west >= query.east ||
      query.south >= query.north
    ) {
      throw new ValidationError('Viewport peta tidak valid.');
    }
    return this.unitOfWork.execute(async (transaction) => {
      const scoped = (await this.readAll(transaction, actor))
        .map((report) => report.toSnapshot())
        .filter((report) => {
          if (
            actor.role === 'OFFICER' &&
            report.assignedOfficerId !== actor.subject &&
            !this.hasAdditionalReadScope?.(actor, report.id)
          )
            return false;
          if (!this.canReadReport(actor, report)) return false;
          if (
            report.longitude < query.west ||
            report.longitude > query.east ||
            report.latitude < query.south ||
            report.latitude > query.north
          )
            return false;
          if (
            query.status && report.status !== query.status
          ) return false;
          if (
            query.priority && report.priority !== query.priority
          ) return false;
          if (
            query.departmentId &&
              report.departmentId !== query.departmentId
          ) return false;
          if (
            query.categoryId && report.categoryId !== query.categoryId
          ) return false;
          if (
            query.overdue !== undefined &&
              report.isOverdue !== query.overdue
          ) return false;
          return true;
        })
        .sort(
          (left, right) => right.updatedAt.localeCompare(
            left.updatedAt,
          ),
        );
      const features = scoped.slice(0, 2_000).map(
        (report): InternalMapFeature => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [report.longitude, report.latitude],
          },
          properties: {
            reportId: report.id,
            reportNumber: report.reportNumber,
            categoryId: report.categoryId,
            status: report.status,
            priority: report.priority,
            isOverdue: report.isOverdue,
            departmentId: report.departmentId,
            updatedAt: report.updatedAt,
          },
        }),
      );
      return {
        type: 'FeatureCollection',
        features,
        truncated: scoped.length > features.length,
      };
    });
  }

  /** Returns admin report data for the caller. */
  async get(
    actor: ActorContext,
    reportId: string,
  ): Promise<AdminReportDto> {
    assertAdmin(actor);
    return this.getForRole(actor, reportId);
  }

  /** Returns for role. */
  private async getForRole(
    actor: ActorContext,
    reportId: string,
  ): Promise<AdminReportDto> {
    assertAdmin(actor);
    return this.unitOfWork.execute(async (transaction) => {
      const report = await this.findReport(
        transaction.reports,
        reportId,
      );
      const snapshot = report.toSnapshot();
      assertScope(actor, snapshot);
      const publicFollowUps =
        await transaction.publicFollowUps.findByReportId(reportId);
      const timeline = await transaction.timeline.findByReportId(reportId);
      const workSubmissions =
        await transaction.workSubmissions.findByReportId(reportId);
      return {
        ...report.toAdminDto(),
        timeline: timeline.map(
          ({ reportId: _reportId, ...event }) => event,
        ),
        workSubmissions: workSubmissions.map(
          (submission) => submission.toDto(),
        ),
        publicFollowUps: publicFollowUps.map(
          (followUp) => followUp.toAdminDto(),
        ),
      };
    });
  }

  /** Verifies admin report data for the caller. */
  async verify(
    actor: ActorContext,
    reportId: string,
    input: VerificationInput,
  ): Promise<AdminReportDto> {
    assertValidPriority(input.priority);
    return this.mutate(
      actor,
      reportId,
      (report, now) => report.verify(
        actor.role,
        input.categoryId,
        input.priority,
        now,
      ),
      'REPORT_VERIFIED',
      input.note ?? null,
    );
  }

  /** Rejects admin report data for the caller. */
  async reject(
    actor: ActorContext,
    reportId: string,
    reason: string,
  ): Promise<AdminReportDto> {
    return this.mutate(
      actor,
      reportId,
      (report, now) => report.reject(
        actor.role,
        reason,
        now,
      ),
      'REPORT_REJECTED',
      reason,
    );
  }

  /** Requests information. */
  async requestInformation(
    actor: ActorContext,
    reportId: string,
    note: string,
  ): Promise<AdminReportDto> {
    return this.mutate(
      actor,
      reportId,
      (report, now) => report.requestInformation(
        actor.role,
        note,
        now,
      ),
      'REPORT_INFORMATION_REQUESTED',
      note,
    );
  }

  /** Selects the destination for the admin report request. */
  async route(
    actor: ActorContext,
    reportId: string,
    input: RoutingInput,
  ): Promise<AdminReportDto> {
    return this.mutate(
      actor,
      reportId,
      (report, now) => {
        assertScope(
          actor,
          report.toSnapshot(),
          input.departmentId,
        );
        report.route(
          actor.role,
          input.departmentId,
          input.divisionId ?? null,
          now,
        );
      },
      'REPORT_ROUTED',
    );
  }

  /** Sets priority. */
  async setPriority(
    actor: ActorContext,
    reportId: string,
    priority: ReportPriority,
  ): Promise<AdminReportDto> {
    assertValidPriority(priority);
    return this.mutate(
      actor,
      reportId,
      (report, now) => report.setPriority(
        actor.role,
        priority,
        now,
      ),
      'REPORT_PRIORITY_CHANGED',
    );
  }

  /** Assigns admin report data for the caller. */
  async assign(
    actor: ActorContext,
    reportId: string,
    input: AssignmentInput,
  ): Promise<AdminReportDto> {
    return this.mutate(
      actor,
      reportId,
      (report, now) =>
        report.assign(
          actor.role,
          input.officerId,
          input.targetCompletionAt,
          input.instructionNote ?? null,
          now,
        ),
      'REPORT_ASSIGNED',
      input.instructionNote ?? null,
    );
  }

  /**
   * Transfers an existing report assignment to a different officer or unit.
   */
  async reassign(
    actor: ActorContext,
    reportId: string,
    input: AssignmentInput,
  ): Promise<AdminReportDto> {
    return this.mutate(
      actor,
      reportId,
      (report, now) =>
        report.reassign(
          actor.role,
          input.officerId,
          input.targetCompletionAt,
          input.instructionNote ?? null,
          now,
        ),
      'REPORT_REASSIGNED',
      input.instructionNote ?? null,
    );
  }

  /**
   * Applies the requested administrative report change and returns the
   * result.
   */
  private async mutate(
    actor: ActorContext,
    reportId: string,
    change: (report: Report, now: string) => void,
    action: string,
    note: string | null = null,
  ): Promise<AdminReportDto> {
    assertAdmin(actor);
    return this.unitOfWork.execute(async (transaction) => {
      const report = await this.findReport(
        transaction.reports,
        reportId,
      );
      assertScope(actor, report.toSnapshot());
      const now = this.clock.now();
      const previousState = report.status;
      change(report, now);
      await transaction.reports.save(report);
      const timelineEventId = this.ids.next();
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType: eventTypeForAction(action),
        occurredAt: now,
        source: 'report-service',
        correlationId: actor.requestId,
        data: {
          reportId: report.id,
          reportNumber: report.reportNumber,
          status: report.status,
          notificationEventId: timelineEventId,
          departmentId: report.departmentId,
          assignedOfficerId: report.assignedOfficerId,
        },
      });
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: actor.subject,
        actorRole: actor.role,
        action,
        resourceType: 'REPORT',
        resourceId: report.id,
        requestId: actor.requestId,
        createdAt: now,
        previousState,
        nextState: report.status,
        result: auditResult(action),
        reasonSummary: note,
      });
      await transaction.timeline.append({
        eventId: timelineEventId,
        reportId: report.id,
        sequenceNo: await transaction.timeline.nextSequence(report.id),
        type: action,
        label: timelineLabel(action),
        note,
        occurredAt: now,
      });
      const timeline = await transaction.timeline.findByReportId(report.id);
      const workSubmissions =
        await transaction.workSubmissions.findByReportId(report.id);
      return {
        ...report.toAdminDto(),
        timeline: timeline.map(
          ({ reportId: _reportId, ...event }) => event,
        ),
        workSubmissions: workSubmissions.map(
          (submission) => submission.toDto(),
        ),
      };
    });
  }

  /** Looks up report. */
  private async findReport(
    repository: { findById(id: string): Promise<Report | null> },
    reportId: string,
  ): Promise<Report> {
    const report = await repository.findById(reportId);
    if (!report)
      throw new NotFoundError('Laporan tidak ditemukan.');
    return report;
  }
}

/** Formats timeline for display. */
function timelineLabel(action: string): string {
  return (
    {
      REPORT_VERIFIED: 'Laporan diverifikasi',
      REPORT_REJECTED: 'Laporan ditolak',
      REPORT_INFORMATION_REQUESTED: 'Informasi tambahan diminta',
      REPORT_ROUTED: 'Laporan diarahkan ke instansi',
      REPORT_PRIORITY_CHANGED: 'Prioritas laporan diperbarui',
      REPORT_ASSIGNED: 'Petugas ditugaskan',
      REPORT_REASSIGNED: 'Petugas diganti',
    }[action] ?? 'Laporan diperbarui'
  );
}

/** Selects the event type for the requested report action. */
function eventTypeForAction(action: string): string {
  switch (action) {
    case 'REPORT_VERIFIED':
      return EventType.REPORT_VERIFIED;
    case 'REPORT_REJECTED':
      return EventType.REPORT_REJECTED;
    case 'REPORT_ROUTED':
      return EventType.REPORT_ROUTED;
    case 'REPORT_PRIORITY_CHANGED':
      return EventType.REPORT_PRIORITY_CHANGED;
    case 'REPORT_ASSIGNED':
      return EventType.ASSIGNMENT_CREATED;
    case 'REPORT_REASSIGNED':
      return EventType.ASSIGNMENT_REASSIGNED;
    case 'REPORT_INFORMATION_REQUESTED':
      return EventType.REPORT_INFORMATION_REQUESTED;
    default:
      return 'report.report.updated.v1';
  }
}

/** Collects the outcome fields needed for the audit log. */
function auditResult(action: string): 'BERHASIL' | 'DITOLAK' {
  return action === 'REPORT_REJECTED' ? 'DITOLAK' : 'BERHASIL';
}
