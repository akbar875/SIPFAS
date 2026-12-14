import {
  DomainError,
  ForbiddenError,
  NotFoundError,
  QualificationStatus,
  ResourceAvailabilityStatus,
  DynamicWorkstreamPhase,
  ParticipationStatus,
  type ActorContext,
  type CrewCandidateDto,
  type CrewRecommendationResponseDto,
  type DynamicWorkstreamDto,
  type FieldResourceDto,
  type InspectionAssignmentDto,
  type PicRecommendationDto,
  type RepairCrewDto,
  type RepairCrewMemberDto,
  type ResourceRequirementDto,
  type ResourceRequirementSkillDto,
  type ResourceSkillDto,
  type ResourceSkillLevel,
  type AssignmentParticipationDto,
  ResourceSkillCatalog,
  type ReportPriority,
} from '@sipfas/shared-types';
import type {
  Clock,
  IdGenerator,
  ReportUnitOfWork,
} from '../application/ports.js';
import { WorkSubmission } from './report-workflow.js';

export interface DynamicRouteAgencyInput {
  agencyId: string;
  agencyName: string;
  divisionId: string;
}

export interface FieldAssessmentInput {
  requiredHeadcount: number;
  estimatedDurationMinutes: number;
  workZone: string | null;
  requiredSkills: ResourceRequirementSkillDto[];
  equipmentNote: string | null;
}

export interface FormCrewInput {
  resourceIds: string[];
  picResourceId: string;
  instructionNote: string | null;
  underStaffingReason: string | null;
}

interface DynamicInspectionAssignment extends InspectionAssignmentDto {
  reportId: string;
}

interface DynamicCrewMember extends RepairCrewMemberDto {
  reportId: string;
}

interface DynamicCrew extends RepairCrewDto {
  reportId: string;
  members: DynamicCrewMember[];
}

interface DynamicReviewState {
  decision: 'APPROVE' | 'REQUEST_REPAIR' | null;
  note: string | null;
  reviewedAt: string | null;
}

interface DynamicWorkstream extends DynamicWorkstreamDto {
  priority: ReportPriority | null;
  reportId: string;
  inspectionAssignments: DynamicInspectionAssignment[];
  crew: DynamicCrew | null;
  review: DynamicReviewState;
  /**
   * Dynamic work is kept in the assignment aggregate, but public feedback
   * and
   * the legacy tracking projection use the same work-submission contract.
   * The
   * reference lets both flows share the approval/feedback rules without
   * exposing internal dynamic state in the DTO.
   */
  workSubmissionId: string | null;
  workSubmissionVersion: number;
}

export interface PublicDynamicWorkEvidence {
  workstreamId: string;
  agencyName: string;
  divisionId: string;
  submittedAt: string;
  decision: DynamicReviewState['decision'];
  note: string | null;
  reviewedAt: string | null;
  media: {
    before: string[];
    process: string[];
    after: string[]
  };
}

interface MutationReplay {
  fingerprint: string;
  result: unknown;
}

const levelRank: Record<ResourceSkillLevel, number> = {
  QUALIFIED: 1,
  EXPERT: 2,
};
const availableResourceStatuses: readonly string[] = [
  ResourceAvailabilityStatus.AVAILABLE,
  ResourceAvailabilityStatus.BUSY,
];
const validQualificationStatuses: readonly string[] = [
  QualificationStatus.QUALIFIED,
  QualificationStatus.EXPERT,
];

export const defaultDynamicResources: FieldResourceDto[] = [
  resource(
    'resource-andi',
    'officer-andi',
    'Andi Pratama',
    'pupr',
    'jalan',
    true,
    ['ROAD_REPAIR:EXPERT', 'STRUCTURAL_INSPECTION:QUALIFIED'],
  ),
  resource(
    'resource-dimas',
    'officer-dimas',
    'Dimas Saputra',
    'pupr',
    'jalan',
    true,
    ['ROAD_REPAIR:QUALIFIED', 'DRAINAGE_REPAIR:QUALIFIED'],
  ),
  resource(
    'resource-rizky',
    'officer-rizky',
    'Rizky Nugraha',
    'pupr',
    'jalan',
    true,
    ['ROAD_REPAIR:QUALIFIED', 'HEAVY_EQUIPMENT_OPERATOR:QUALIFIED'],
  ),
  resource(
    'resource-sari-pupr',
    'officer-sari-pupr',
    'Sari Wulandari',
    'pupr',
    'jalan',
    true,
    ['ROAD_REPAIR:QUALIFIED', 'STRUCTURAL_INSPECTION:QUALIFIED'],
  ),
  resource(
    'resource-hendra-pupr',
    'officer-hendra-pupr',
    'Hendra Kurniawan',
    'pupr',
    'jalan',
    true,
    ['ROAD_REPAIR:EXPERT'],
  ),
  resource(
    'resource-fikri',
    'officer-fikri',
    'Fikri Ramadhan',
    'pupr',
    'drainase',
    true,
    ['DRAINAGE_REPAIR:EXPERT'],
  ),
  resource(
    'resource-nadia-pupr',
    'officer-nadia-pupr',
    'Nadia Permata',
    'pupr',
    'drainase',
    true,
    ['DRAINAGE_REPAIR:QUALIFIED'],
  ),
  resource(
    'resource-yoga-pupr',
    'officer-yoga-pupr',
    'Yoga Pratama',
    'pupr',
    'drainase',
    true,
    [
      'DRAINAGE_REPAIR:QUALIFIED',
      'HEAVY_EQUIPMENT_OPERATOR:QUALIFIED',
    ],
  ),
  resource(
    'resource-budi',
    'officer-budi',
    'Budi Santoso',
    'dishub',
    'rambu',
    true,
    ['TRAFFIC_EQUIPMENT:QUALIFIED'],
  ),
  resource(
    'resource-arif-dishub',
    'officer-arif-dishub',
    'Arif Setiawan',
    'dishub',
    'rambu',
    true,
    ['TRAFFIC_EQUIPMENT:EXPERT'],
  ),
  resource(
    'resource-citra-dishub',
    'officer-citra-dishub',
    'Citra Lestari',
    'dishub',
    'rambu',
    true,
    ['TRAFFIC_EQUIPMENT:QUALIFIED'],
  ),
  resource(
    'resource-reza',
    'officer-reza',
    'Reza Maulana',
    'dishub',
    'penerangan',
    true,
    ['TRAFFIC_EQUIPMENT:EXPERT'],
  ),
  resource(
    'resource-farhan-dishub',
    'officer-farhan-dishub',
    'Farhan Maulana',
    'dishub',
    'penerangan',
    true,
    ['TRAFFIC_EQUIPMENT:QUALIFIED'],
  ),
  resource(
    'resource-sinta-dishub',
    'officer-sinta-dishub',
    'Sinta Maharani',
    'dishub',
    'penerangan',
    true,
    ['TRAFFIC_EQUIPMENT:QUALIFIED'],
  ),
  resource(
    'resource-lestari-dlh',
    'officer-lestari-dlh',
    'Lestari Ayuningtyas',
    'dlh',
    'taman',
    true,
    ['PARK_MAINTENANCE:EXPERT'],
  ),
  resource(
    'resource-bagas-dlh',
    'officer-bagas-dlh',
    'Bagas Saputra',
    'dlh',
    'taman',
    true,
    ['PARK_MAINTENANCE:QUALIFIED'],
  ),
  resource(
    'resource-deni-dlh',
    'officer-deni-dlh',
    'Deni Kurniawan',
    'dlh',
    'kebersihan',
    true,
    ['WASTE_MANAGEMENT:EXPERT'],
  ),
  resource(
    'resource-ayu-dlh',
    'officer-ayu-dlh',
    'Ayu Wulandari',
    'dlh',
    'kebersihan',
    true,
    ['WASTE_MANAGEMENT:QUALIFIED'],
  ),
  resource(
    'resource-joko-bpbd',
    'officer-joko-bpbd',
    'Joko Pranoto',
    'bpbd',
    'darurat',
    true,
    ['EMERGENCY_RESPONSE:EXPERT'],
  ),
  resource(
    'resource-maya-bpbd',
    'officer-maya-bpbd',
    'Maya Salsabila',
    'bpbd',
    'darurat',
    true,
    ['EMERGENCY_RESPONSE:QUALIFIED'],
  ),
  resource(
    'resource-rangga-bpbd',
    'officer-rangga-bpbd',
    'Rangga Wijaya',
    'bpbd',
    'darurat',
    true,
    ['EMERGENCY_RESPONSE:QUALIFIED'],
  ),
];

/** Resolves resource for dynamic assignment. */
function resource(
  resourceId: string,
  userId: string,
  displayName: string,
  agencyId: string,
  organizationalUnitId: string,
  picEligible: boolean,
  skills: string[],
): FieldResourceDto {
  return {
    resourceId,
    userId,
    displayName,
    agencyId,
    organizationalUnitId,
    active: true,
    picEligible,
    maxConcurrentAssignments: 4,
    workZone: 'depok',
    availabilityStatus: ResourceAvailabilityStatus.AVAILABLE,
    activeAssignmentCount: 0,
    activeEstimatedMinutes: 0,
    assignmentsLast30Days: 0,
    picAssignmentsLast30Days: 0,
    lastAssignedAt: null,
    skills: skills.map((value): ResourceSkillDto => {
      const [skillCode, level] = value.split(':') as [
        string,
        ResourceSkillLevel,
      ];
      return {
        skillId: skillCode.toLowerCase(),
        skillCode,
        qualificationStatus:
          level === 'EXPERT'
            ? QualificationStatus.EXPERT
            : QualificationStatus.QUALIFIED,
        skillLevel: level,
        validFrom: '2026-01-01T00:00:00.000Z',
        validUntil: null,
      };
    }),
  };
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  matchedSkills: Array<{ skillId: string; level: ResourceSkillLevel }>;
}

/** Evaluates resource eligibility. */
export function evaluateResourceEligibility(
  resource: FieldResourceDto,
  requirement: ResourceRequirementDto,
  agencyId: string,
  now = Date.now(),
): EligibilityResult {
  const reasons: string[] = [];
  const matchedSkills: Array<{
    skillId: string;
    level: ResourceSkillLevel
  }> = [];
  if (!resource.active) reasons.push('resource tidak aktif');
  if (resource.agencyId !== agencyId) reasons.push(
    'di luar scope Dinas',
  );
  if (!availableResourceStatuses.includes(
    resource.availabilityStatus,
  ))
    reasons.push('resource tidak tersedia');
  if (
    resource.maxConcurrentAssignments !== null &&
    resource.activeAssignmentCount >= resource.maxConcurrentAssignments
  )
    reasons.push('batas assignment tercapai');
  if (
    requirement.workZone &&
    resource.workZone &&
    requirement.workZone !== resource.workZone
  )
    reasons.push('work zone tidak sesuai');

  for (const required of requirement.requiredSkills.filter(
    (skill) => skill.required,
  )) {
    const match = resource.skills.find(
      (skill) =>
        skill.skillId === required.skillId &&
        validQualificationStatuses.includes(
          skill.qualificationStatus,
        ) &&
        levelRank[skill.skillLevel] >= levelRank[required.minimumLevel] &&
        Date.parse(skill.validFrom) <= now &&
        (!skill.validUntil || Date.parse(skill.validUntil) >= now),
    );
    if (match)
      matchedSkills.push(
        { skillId: required.skillId, level: match.skillLevel },
      );
  }
  if (
    requirement.requiredSkills.some((skill) => skill.required) &&
    matchedSkills.length === 0
  )
    reasons.push('tidak memiliki required skill yang sesuai');
  return {
    eligible: reasons.length === 0,
    reasons,
    matchedSkills,
  };
}

/** Checks for skill coverage. */
function hasSkillCoverage(
  resources: FieldResourceDto[],
  requirement: ResourceRequirementDto,
  now: number,
): boolean {
  return requirement.requiredSkills
    .filter((skill) => skill.required)
    .every((required) => {
      const count = resources.filter((resource) =>
        resource.skills.some(
          (skill) =>
            skill.skillId === required.skillId &&
            validQualificationStatuses.includes(
              skill.qualificationStatus,
            ) &&
            Date.parse(skill.validFrom) <= now &&
            (!skill.validUntil || Date.parse(
              skill.validUntil,
            ) >= now) &&
            levelRank[skill.skillLevel] >= levelRank[required.minimumLevel],
        ),
      ).length;
      return count >= required.requiredCount;
    });
}

/** Determines the order of recommended field resources. */
function recommendationOrder(
  left: CrewCandidateDto,
  right: CrewCandidateDto,
): number {
  const leftResource = left.resource;
  const rightResource = right.resource;
  return (
    Number(right.eligible) - Number(left.eligible) ||
    right.matchedSkills.length - left.matchedSkills.length ||
    leftResource.activeEstimatedMinutes -
      rightResource.activeEstimatedMinutes ||
    leftResource.activeAssignmentCount - rightResource.activeAssignmentCount ||
    leftResource.assignmentsLast30Days - rightResource.assignmentsLast30Days ||
    leftResource.picAssignmentsLast30Days -
      rightResource.picAssignmentsLast30Days ||
    (leftResource.lastAssignedAt ?? '').localeCompare(
      rightResource.lastAssignedAt ?? '',
    ) ||
    leftResource.displayName.localeCompare(rightResource.displayName)
  );
}

/** Rejects values that fail the authenticated check. */
function assertAuthenticated(actor: ActorContext): void {
  if (!actor.authenticated || actor.role === 'PUBLIC' || !actor.scope)
    throw new ForbiddenError();
}

/** Rejects values that fail the role check. */
function assertRole(
  actor: ActorContext,
  role: ActorContext['role'],
): void {
  assertAuthenticated(actor);
  if (actor.role !== role) throw new ForbiddenError();
}

/** Rejects values that fail the scope check. */
function assertScope(
  actor: ActorContext,
  agencyId: string,
): void {
  if (actor.scope === 'GLOBAL') return;
  if (!actor.scope || actor.scope !== agencyId)
    throw new ForbiddenError(
      'Workstream berada di luar scope Dinas actor.',
    );
}

/** Rejects values that fail the idempotency key check. */
function assertIdempotencyKey(key: string): void {
  if (!key.trim() || key.length > 100)
    throw new DomainError(
      'VALIDATION_ERROR',
      'Idempotency-Key wajib diisi dan maksimal 100 karakter.',
    );
}

import {
  capacityWeek,
  reserveWeeklyCapacity,
  type CapacityBooking,
  type WeeklyCapacityPolicy,
} from './weekly-capacity.js';

/**
 * Copies dynamic assignment data so callers can modify their copy
 * independently.
 */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class DynamicAssignmentService {
  private readonly resources = new Map<string, FieldResourceDto>();
  private readonly workstreams = new Map<string, DynamicWorkstream>();
  private committedWorkstreams = new Map<string, DynamicWorkstream>();
  private readonly crewToWorkstream = new Map<string, string>();
  private readonly mutationReplays = new Map<string, MutationReplay>();
  private mutationTail: Promise<void> = Promise.resolve();
  private stateGeneration = 0;
  private capacityBookings: CapacityBooking[] = [];
  private committedCapacityBookings: CapacityBooking[] = [];
  private capacityPolicy:
    | ((agencyId: string) => Promise<WeeklyCapacityPolicy | null>)
    | undefined;

  /** Configures capacity policy. */
  configureCapacityPolicy(
    provider: (agencyId: string) => Promise<WeeklyCapacityPolicy | null>,
  ): void {
    this.capacityPolicy = provider;
  }
  /**
   * Returns the field capacity already allocated for the requested scope.
   */
  capacityUsage(agencyId: string): CapacityBooking[] {
    return clone(
      this.committedCapacityBookings.filter(
        (item) => item.agencyId === agencyId,
      ),
    );
  }

  /** Reserves capacity. */
  private async bookCapacity(
    workstream: DynamicWorkstream,
    units: number,
    now: string,
  ): Promise<void> {
    if (!this.capacityPolicy) return;
    const policy = await this.capacityPolicy(workstream.agencyId);
    if (!policy && process.env.SIPFAS_ENVIRONMENT === 'production')
      throw new DomainError(
        'CAPACITY_POLICY_REQUIRED',
        (
          "Tetapkan kapasitas mingguan dan cadangan P3/P4 sebelum " +
          "membentuk crew."
        ),
      );
    if (policy)
      reserveWeeklyCapacity(
        this.capacityBookings,
        policy,
        {
          agencyId: workstream.agencyId,
          workstreamId: workstream.workstreamId,
          priority: workstream.priority ?? 'SEDANG',
          units,
        },
        now,
      );
  }

  /**
   * Initializes the dependencies and starting state for dynamic assignment.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    resourceSeeds: readonly FieldResourceDto[] = defaultDynamicResources,
  ) {
    for (const seed of resourceSeeds)
      this.resources.set(seed.resourceId, clone(seed));
  }

  /** Loads dynamic assignment data for the caller. */
  async hydrate(): Promise<void> {
    await this.unitOfWork.execute(async (transaction) => {
      if (transaction.dynamicState)
        this.restore(await transaction.dynamicState.load());
      this.publishCommittedState();
    });
  }

  /** Configures resources. */
  configureResources(resources: readonly FieldResourceDto[]): void {
    this.resources.clear();
    for (const item of resources) this.resources.set(
      item.resourceId,
      clone(item),
    );
  }

  /** Publishes committed state. */
  private publishCommittedState(): void {
    this.committedCapacityBookings = clone(this.capacityBookings);
    this.committedWorkstreams = new Map(
      [...this.workstreams].map(([id, value]) => [id, clone(value)]),
    );
  }

  /** Reads workstream. */
  private readWorkstream(id: string): DynamicWorkstream {
    const workstream = this.committedWorkstreams.get(id);
    if (!workstream) throw new NotFoundError(
      'Workstream tidak ditemukan.',
    );
    return workstream;
  }

  /** Returns the field resources currently available to the workflow. */
  private currentResources(): FieldResourceDto[] {
    const recent = Date.parse(this.clock.now()) - 30 * 86400000;
    return [...this.resources.values()].map((resource) => {
      const assigned = [...this.committedWorkstreams.values()].filter(
        (stream) =>
          stream.inspectionAssignments.some(
            (item) => item.resourceId === resource.resourceId,
          ) ||
          stream.crew?.members.some(
            (item) => item.resourceId === resource.resourceId,
          ),
      );
      const active = assigned.filter(
        (stream) =>
          stream.phase !== 'APPROVED' &&
          ((['INSPECTION_ASSIGNED', 'INSPECTION_IN_PROGRESS'].includes(
            stream.phase,
          ) &&
            stream.inspectionAssignments.some(
              (item) => item.resourceId === resource.resourceId &&
                !item.endedAt,
            )) ||
            stream.crew?.members.some(
              (item) =>
                item.resourceId === resource.resourceId &&
                item.membershipStatus === 'ACTIVE' &&
                ![
                  'COMPLETED',
                  'UNAVAILABLE',
                  'REMOVED',
                  'REPLACED',
                ].includes(
                  item.participation.status,
                ),
            )),
      );
      const times = assigned.flatMap((stream) => [
        ...stream.inspectionAssignments
          .filter((item) => item.resourceId === resource.resourceId)
          .map((item) => item.assignedAt),
        ...(stream.crew?.members.some(
          (item) => item.resourceId === resource.resourceId,
        )
          ? [stream.crew.formedAt]
          : []),
      ]);
      return {
        ...clone(resource),
        activeAssignmentCount: active.length,
        activeEstimatedMinutes: active.reduce(
          (total, stream) =>
            total +
              (stream.resourceRequirement?.estimatedDurationMinutes ??
                0),
          0,
        ),
        assignmentsLast30Days: assigned.filter(
          (stream) => Date.parse(stream.updatedAt) >= recent,
        ).length,
        picAssignmentsLast30Days: assigned.filter(
          (stream) =>
            stream.crew?.picResourceId === resource.resourceId &&
            Date.parse(stream.crew.formedAt) >= recent,
        ).length,
        lastAssignedAt: times.sort().at(-1) ?? null,
      };
    });
  }

  /**
   * Returns the current workflow data as a snapshot for downstream
   * consumers.
   */
  private snapshot() {
    return clone({
      workstreams: [...this.workstreams.values()],
      replays: [...this.mutationReplays.entries()],
      capacityBookings: this.capacityBookings,
    });
  }
  /** Restores dynamic assignment data for the caller. */
  private restore(value: unknown): void {
    const snapshot = value as {
      workstreams: DynamicWorkstream[];
      replays: Array<[string, MutationReplay]>;
      capacityBookings?: CapacityBooking[];
    };
    this.capacityBookings = clone(
      snapshot.capacityBookings ??
        snapshot.workstreams
          .filter((item) => item.crew)
          .map((item) => ({
            agencyId: item.agencyId,
            week: capacityWeek(item.crew!.formedAt),
            workstreamId: item.workstreamId,
            priority: item.priority ?? 'SEDANG',
            units: item.crew!.members.length,
          })),
    );
    this.workstreams.clear();
    this.crewToWorkstream.clear();
    this.mutationReplays.clear();
    for (const workstream of snapshot.workstreams) {
      this.workstreams.set(
        workstream.workstreamId,
        clone(workstream),
      );
      if (workstream.crew)
        this.crewToWorkstream.set(
          workstream.crew.crewId,
          workstream.workstreamId,
        );
    }
    for (const [key, replay] of snapshot.replays)
      this.mutationReplays.set(key, clone(replay));
  }

  /** Lists resources. */
  listResources(
    actor: ActorContext,
    agencyId?: string,
  ): FieldResourceDto[] {
    assertAuthenticated(actor);
    if (!actor.scope) throw new ForbiddenError(
      'Scope actor belum ditetapkan.',
    );
    const requestedAgency =
      agencyId ?? (actor.scope !== 'GLOBAL'
        ? actor.scope
        : undefined);
    if (
      requestedAgency &&
      actor.scope &&
      actor.scope !== 'GLOBAL' &&
      requestedAgency !== actor.scope
    )
      throw new ForbiddenError();
    return this.currentResources()
      .filter(
        (
          resource,
        ) => !requestedAgency || resource.agencyId === requestedAgency,
      )
      .map((resource) => clone(resource));
  }

  /** Selects the destination for the dynamic assignment request. */
  async route(
    actor: ActorContext,
    reportId: string,
    agencies: readonly DynamicRouteAgencyInput[],
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto[]> {
    assertRole(actor, 'ADMIN');
    assertIdempotencyKey(idempotencyKey);
    if (agencies.length < 1)
      throw new DomainError(
        'AGENCY_REQUIRED',
        'Minimal satu Dinas harus dipilih.',
      );
    const unique = new Set(
      agencies.map((agency) => agency.agencyId),
    );
    if (unique.size !== agencies.length)
      throw new DomainError(
        'AGENCY_DUPLICATE',
        'Dinas yang sama tidak boleh dipilih dua kali.',
      );
    for (const agency of agencies) {
      if (!agency.agencyId.trim() || !agency.divisionId.trim())
        throw new DomainError(
          'AGENCY_INVALID',
          'Dinas dan bidang wajib diisi.',
        );
      if (
        actor.scope !== 'GLOBAL' &&
        (!actor.scope || actor.scope !== agency.agencyId)
      )
        throw new ForbiddenError();
    }
    return this.idempotent(
      actor,
      'route',
      idempotencyKey,
      JSON.stringify({ reportId, agencies }),
      async () =>
        this.unitOfWork.execute(async (transaction) => {
          const report = await transaction.reports.findById(reportId);
          if (!report) throw new NotFoundError(
            'Laporan tidak ditemukan.',
          );
          if (
            ![
              'TERVERIFIKASI',
              'DIALIHKAN_KE_INSTANSI',
            ].includes(report.status)
          )
            throw new DomainError(
              'STATE_TRANSITION_CONFLICT',
              'Laporan belum siap untuk routing multi-Dinas.',
            );
          const existing = [...this.workstreams.values()].filter(
            (item) => item.reportId === reportId,
          );
          if (existing.length > 0)
            throw new DomainError(
              'ROUTING_ALREADY_COMMITTED',
              'Routing multi-Dinas untuk laporan ini sudah tersimpan.',
            );
          const now = this.clock.now();
          if (report.status === 'TERVERIFIKASI') {
            report.route(
              'ADMIN',
              agencies[0]!.agencyId,
              agencies[0]!.divisionId,
              now,
            );
            await transaction.reports.save(report);
          }
          const reportSnapshot = report.toSnapshot();
          const created = agencies.map(
            (agency): DynamicWorkstream => ({
              workstreamId: this.ids.next(),
              reportId,
              reportNumber: reportSnapshot.reportNumber,
              categoryId: reportSnapshot.categoryId,
              priority: reportSnapshot.priority,
              agencyId: agency.agencyId,
              agencyName: agency.agencyName,
              divisionId: agency.divisionId,
              phase: DynamicWorkstreamPhase.WAITING_INSPECTION_ASSIGNMENT,
              inspectionAssignments: [],
              resourceRequirement: null,
              crew: null,
              review: emptyDynamicReview(),
              workSubmissionId: null,
              workSubmissionVersion: 0,
              updatedAt: now,
            }),
          );
          for (const workstream of created)
            this.workstreams.set(
              workstream.workstreamId,
              workstream,
            );
          await transaction.timeline.append({
            eventId: this.ids.next(),
            reportId,
            sequenceNo: await transaction.timeline.nextSequence(reportId),
            type: 'REPORT_MULTI_ROUTED',
            label: 'Laporan diarahkan ke beberapa Dinas',
            note: agencies.map(
              (agency) => agency.agencyName,
            ).join(', '),
            occurredAt: now,
          });
          await transaction.audit.append({
            eventId: this.ids.next(),
            actorId: actor.subject,
            actorRole: actor.role,
            action: 'REPORT_MULTI_ROUTED',
            resourceType: 'REPORT',
            resourceId: reportId,
            requestId: actor.requestId,
            createdAt: now,
            previousState: report.status,
            nextState: report.status,
            result: 'BERHASIL',
            safeMetadata: { agencyCount: agencies.length },
          });
          return created.map((item) => this.toDto(item));
        }),
    );
  }

  /** Lists workstreams. */
  listWorkstreams(
    actor: ActorContext,
    reportId: string,
  ): DynamicWorkstreamDto[] {
    assertAuthenticated(actor);
    return [...this.committedWorkstreams.values()]
      .filter((item) => item.reportId === reportId)
      .filter((item) =>
        actor.role === 'ADMIN' || actor.role === 'SUPERVISOR'
          ? this.inScope(actor, item.agencyId)
          : this.hasOfficerAssignment(actor, item),
      )
      .map((item) => this.toDto(item));
  }

  /** Checks for scoped report access. */
  hasScopedReportAccess(
    actor: ActorContext,
    reportId: string,
  ): boolean {
    if (!actor.authenticated || !actor.scope) return false;
    return [...this.committedWorkstreams.values()].some(
      (item) =>
        item.reportId === reportId &&
        (actor.role === 'SUPERVISOR'
          ? this.inScope(actor, item.agencyId)
          : actor.role === 'OFFICER' && this.hasOfficerAssignment(
            actor,
            item,
          )),
    );
  }

  /** Returns workstream. */
  getWorkstream(
    actor: ActorContext,
    workstreamId: string,
  ): DynamicWorkstreamDto {
    const workstream = this.readWorkstream(workstreamId);
    this.assertCanView(actor, workstream);
    return this.toDto(workstream);
  }

  /**
   * Collects the resources that qualify for the requested inspection
   * assignment.
   */
  inspectionCandidates(
    actor: ActorContext,
    workstreamId: string,
  ): FieldResourceDto[] {
    const workstream = this.readWorkstream(workstreamId);
    assertRole(actor, 'SUPERVISOR');
    assertScope(actor, workstream.agencyId);
    return this.currentResources()
      .filter(
        (resource) =>
          resource.agencyId === workstream.agencyId &&
          resource.active &&
          availableResourceStatuses.includes(
            resource.availabilityStatus,
          ),
      )
      .sort(
        (left, right) =>
          left.organizationalUnitId.localeCompare(
            right.organizationalUnitId,
          ) ||
          left.activeAssignmentCount - right.activeAssignmentCount ||
          left.displayName.localeCompare(right.displayName),
      )
      .map((resource) => clone(resource));
  }

  /** Assigns inspection. */
  async assignInspection(
    actor: ActorContext,
    workstreamId: string,
    resourceIds: readonly string[],
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'SUPERVISOR');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    assertScope(actor, workstream.agencyId);
    if (
      resourceIds.length < 1 || new Set(
        resourceIds,
      ).size !== resourceIds.length
    )
      throw new DomainError(
        'INSPECTION_ASSIGNMENT_INVALID',
        'Minimal satu inspector unik harus dipilih.',
      );
    return this.idempotent(
      actor,
      'assignInspection',
      idempotencyKey,
      JSON.stringify({ workstreamId, resourceIds }),
      async () => {
        if (
          !(
            workstream.phase ===
              DynamicWorkstreamPhase.WAITING_INSPECTION_ASSIGNMENT ||
            workstream.phase === DynamicWorkstreamPhase.INSPECTION_ASSIGNED
          )
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Workstream tidak sedang menunggu assignment inspeksi.',
          );
        const now = this.clock.now();
        const assignments = resourceIds.map(
          (
            resourceId,
            index,
          ): DynamicInspectionAssignment => {
            const resource = this.resourceForAgency(
              resourceId,
              workstream.agencyId,
            );
            if (
              !availableResourceStatuses.includes(
                resource.availabilityStatus,
              ) ||
              (resource.maxConcurrentAssignments !== null &&
                resource.activeAssignmentCount >=
                  resource.maxConcurrentAssignments)
            )
              throw new DomainError(
                'RESOURCE_NOT_ELIGIBLE',
                'Petugas tidak tersedia atau kapasitas penugasan penuh.',
              );
            return {
              assignmentId: this.ids.next(),
              reportId: workstream.reportId,
              resourceId,
              userId: resource.userId,
              displayName: resource.displayName,
              role: index === 0 ? 'LEAD' : 'MEMBER',
              assignedAt: now,
              startedAt: null,
              endedAt: null,
            };
          },
        );
        workstream.inspectionAssignments = assignments;
        workstream.phase = DynamicWorkstreamPhase.INSPECTION_ASSIGNED;
        workstream.updatedAt = now;
        await this.record(actor, workstream, 'InspectionAssignmentCreated', {
          resourceCount: assignments.length,
        });
        return this.toDto(workstream);
      },
    );
  }

  /** Starts inspection. */
  async startInspection(
    actor: ActorContext,
    workstreamId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    assertScope(actor, workstream.agencyId);
    const assignment = workstream.inspectionAssignments.find(
      (item) => item.userId === actor.subject,
    );
    if (!assignment)
      throw new ForbiddenError(
        'Petugas bukan anggota assignment inspeksi.',
      );
    return this.idempotent(
      actor,
      'startInspection',
      idempotencyKey,
      workstreamId,
      async () => {
        if (
          !(
            workstream.phase === DynamicWorkstreamPhase.INSPECTION_ASSIGNED ||
            workstream.phase === DynamicWorkstreamPhase.INSPECTION_IN_PROGRESS
          )
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Inspeksi tidak dapat dimulai pada phase ini.',
          );
        assignment.startedAt ??= this.clock.now();
        workstream.phase = DynamicWorkstreamPhase.INSPECTION_IN_PROGRESS;
        workstream.updatedAt = this.clock.now();
        await this.record(
          actor,
          workstream,
          'FieldInspectionStarted',
        );
        return this.toDto(workstream);
      },
    );
  }

  /** Submits assessment. */
  async submitAssessment(
    actor: ActorContext,
    workstreamId: string,
    input: FieldAssessmentInput,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    assertScope(actor, workstream.agencyId);
    const lead = workstream.inspectionAssignments.find(
      (item) => item.role === 'LEAD' && item.userId === actor.subject,
    );
    if (!lead)
      throw new ForbiddenError(
        'Hanya lead inspector yang dapat mengirim assessment.',
      );
    return this.idempotent(
      actor,
      'submitAssessment',
      idempotencyKey,
      JSON.stringify({ workstreamId, input }),
      async () => {
        if (
          workstream.phase !== DynamicWorkstreamPhase.INSPECTION_IN_PROGRESS
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Assessment belum dapat dikirim.',
          );
        const priority = await this.unitOfWork.execute(async (
          transaction,
        ) => {
          const report = await transaction.reports.findById(
            workstream.reportId,
          );
          if (!report) throw new NotFoundError(
            'Laporan tidak ditemukan.',
          );
          return report.toSnapshot().priority;
        });
        validateAssessment(input, priority);
        const now = this.clock.now();
        const requiredSkills = input.requiredSkills.map((skill) => ({
          ...skill,
          required: requiresPrioritySkill(priority),
        }));
        workstream.priority = priority;
        workstream.resourceRequirement = {
          ...clone(input),
          requiredSkills,
          submittedBy: actor.subject!,
          submittedAt: now,
        };
        workstream.phase = DynamicWorkstreamPhase.WAITING_REPAIR_CREW;
        workstream.updatedAt = now;
        await this.record(
          actor,
          workstream,
          'FieldAssessmentSubmitted',
        );
        return this.toDto(workstream);
      },
    );
  }

  /** Validates crew recommendation input used by dynamic assignment. */
  crewRecommendation(
    actor: ActorContext,
    workstreamId: string,
  ): CrewRecommendationResponseDto {
    const workstream = this.readWorkstream(workstreamId);
    assertRole(actor, 'SUPERVISOR');
    assertScope(actor, workstream.agencyId);
    if (!workstream.resourceRequirement)
      throw new DomainError(
        'RESOURCE_REQUIREMENT_MISSING',
        'Assessment belum menghasilkan resource requirement.',
      );
    const candidates = this.currentResources()
      .filter(
        (resource) => resource.agencyId === workstream.agencyId,
      )
      .map((resource): CrewCandidateDto => {
        const eligibility = evaluateResourceEligibility(
          resource,
          workstream.resourceRequirement!,
          workstream.agencyId,
          Date.parse(this.clock.now()),
        );
        return {
          resource: clone(resource),
          eligible: eligibility.eligible,
          eligibilityReasons: eligibility.reasons,
          matchedSkills: eligibility.matchedSkills,
          recommended: false,
        };
      })
      .sort(recommendationOrder);
    const selected = recommendResourceIds(
      candidates,
      workstream.resourceRequirement,
    );
    for (const candidate of candidates)
      candidate.recommended = selected.includes(
        candidate.resource.resourceId,
      );
    const selectedResources = selected
      .map((id) => this.resources.get(id))
      .filter((item): item is FieldResourceDto => Boolean(item));
    const pic = selectedResources
      .filter((resource) => resource.picEligible)
      .sort(
        (left, right) =>
          left.activeAssignmentCount - right.activeAssignmentCount ||
          left.picAssignmentsLast30Days - right.picAssignmentsLast30Days ||
          left.displayName.localeCompare(right.displayName),
      )[0];
    const picRecommendation: PicRecommendationDto | null = pic
      ? {
          resourceId: pic.resourceId,
          displayName: pic.displayName,
          recommended: true,
          reasons: [
            'PIC eligible',
            'tergabung dalam recommended crew',
            'workload operasional lebih rendah',
          ],
          recentPicAssignmentCount: pic.picAssignmentsLast30Days,
          activeAssignmentCount: pic.activeAssignmentCount,
        }
      : null;
    return {
      workstream: this.toDto(workstream),
      candidates,
      recommendedResourceIds: selected,
      picRecommendation,
    };
  }

  /** Forms crew. */
  async formCrew(
    actor: ActorContext,
    workstreamId: string,
    input: FormCrewInput,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'SUPERVISOR');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    assertScope(actor, workstream.agencyId);
    if (!workstream.resourceRequirement)
      throw new DomainError(
        'RESOURCE_REQUIREMENT_MISSING',
        'Assessment belum menghasilkan resource requirement.',
      );
    return this.idempotent(
      actor,
      'formCrew',
      idempotencyKey,
      JSON.stringify({ workstreamId, input }),
      async () => {
        if (
          !(
            workstream.phase === DynamicWorkstreamPhase.WAITING_REPAIR_CREW ||
            workstream.phase === DynamicWorkstreamPhase.REPAIR_REQUIRED
          )
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Crew belum dapat dibentuk pada phase ini.',
          );
        const ids = [...new Set(input.resourceIds)];
        if (
          ids.length < workstream.resourceRequirement!.requiredHeadcount &&
          !input.underStaffingReason?.trim()
        )
          throw new DomainError(
            'CREW_SIZE_INSUFFICIENT',
            'Alasan under-staffing wajib diisi.',
          );
        const resources = ids.map((id) =>
          this.resourceForAgency(id, workstream.agencyId),
        );
        const eligibility = resources.map((resource) =>
          evaluateResourceEligibility(
            resource,
            workstream.resourceRequirement!,
            workstream.agencyId,
            Date.parse(this.clock.now()),
          ),
        );
        if (eligibility.some((result) => !result.eligible))
          throw new DomainError(
            'RESOURCE_NOT_ELIGIBLE',
            'Semua anggota crew harus memenuhi eligibility.',
          );
        const skillCoverageIncomplete = !hasSkillCoverage(
          resources,
          workstream.resourceRequirement!,
          Date.parse(this.clock.now()),
        );
        if (
          skillCoverageIncomplete &&
          (requiresPrioritySkill(workstream.priority) ||
            !input.underStaffingReason?.trim())
        ) {
          throw new DomainError(
            'CREW_SKILL_COVERAGE_INCOMPLETE',
            requiresPrioritySkill(workstream.priority)
              ? 'Untuk laporan Darurat atau Tinggi, jumlah petugas dengan ' +
                  'keahlian yang sesuai harus terpenuhi.'
              : 'Coverage skill wajib belum terpenuhi. Isi alasan kekurangan ' +
                  'petugas untuk melanjutkan dengan tim yang tersedia.',
          );
        }
        const pic = this.resourceForAgency(
          input.picResourceId,
          workstream.agencyId,
        );
        if (!ids.includes(pic.resourceId) || !pic.picEligible)
          throw new DomainError(
            'PIC_NOT_ELIGIBLE',
            'PIC harus berupa anggota crew yang eligible.',
          );
        const now = this.clock.now();
        const crewId = workstream.crew?.crewId ?? this.ids.next();
        await this.bookCapacity(
          workstream,
          resources.length,
          now,
        );
        const members = resources.map(
          (resource): DynamicCrewMember => ({
            membershipId: this.ids.next(),
            reportId: workstream.reportId,
            resourceId: resource.resourceId,
            userId: resource.userId,
            displayName: resource.displayName,
            crewRole: resource.resourceId === pic.resourceId
              ? 'PIC'
              : 'MEMBER',
            membershipStatus: 'ACTIVE',
            joinedAt: now,
            endedAt: null,
            participation: emptyParticipation(),
          }),
        );
        workstream.crew = {
          crewId,
          reportId: workstream.reportId,
          workstreamId,
          workCycleId: workstream.crew?.workCycleId ?? this.ids.next(),
          mode: 'DYNAMIC',
          requiredHeadcount:
            workstream.resourceRequirement!.requiredHeadcount,
          formedAt: workstream.crew?.formedAt ?? now,
          instructionNote: input.instructionNote?.trim() || null,
          members,
          picResourceId: pic.resourceId,
          processSlots: [1, 2, 3].map((slot) => ({
            slot: slot as 1 | 2 | 3,
            evidenceCount: 0,
            mediaIds: [],
            completedAt: null,
          })),
          workStartedAt: workstream.crew?.workStartedAt ?? null,
          completedAt: null,
          lateReason: null,
        };
        workstream.review = emptyDynamicReview();
        this.crewToWorkstream.set(crewId, workstreamId);
        workstream.phase = DynamicWorkstreamPhase.REPAIR_CREW_ASSIGNED;
        workstream.updatedAt = now;
        await this.record(actor, workstream, 'RepairCrewFormed', {
          crewId,
          memberCount: members.length,
          underStaffing:
            ids.length < workstream.resourceRequirement!.requiredHeadcount,
          skillCoverageException: skillCoverageIncomplete,
          staffingExceptionReason: input.underStaffingReason?.trim() ||
            null,
        });
        return this.toDto(workstream);
      },
    );
  }

  /** Updates members. */
  async updateMembers(
    actor: ActorContext,
    crewId: string,
    resourceIds: readonly string[],
    reason: string | null,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'SUPERVISOR');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findByCrew(crewId);
    assertScope(actor, workstream.agencyId);
    return this.idempotent(
      actor,
      'updateMembers',
      idempotencyKey,
      JSON.stringify({
        crewId,
        resourceIds,
        reason,
      }),
      async () => {
        if (!workstream.crew || !workstream.resourceRequirement)
          throw new NotFoundError('Crew tidak ditemukan.');
        if (workstream.crew.workStartedAt && !reason?.trim())
          throw new DomainError(
            'CREW_CHANGE_REASON_REQUIRED',
            'Alasan perubahan setelah pekerjaan dimulai wajib diisi.',
          );
        const resources = [...new Set(resourceIds)].map((id) =>
          this.resourceForAgency(id, workstream.agencyId),
        );
        if (requiresPrioritySkill(workstream.priority)) {
          const eligibility = resources.map((resource) =>
            evaluateResourceEligibility(
              resource,
              workstream.resourceRequirement!,
              workstream.agencyId,
              Date.parse(this.clock.now()),
            ),
          );
          if (
            eligibility.some((result) =>
              result.reasons.includes(
                'tidak memiliki required skill yang sesuai',
              ),
            )
          )
            throw new DomainError(
              'RESOURCE_NOT_ELIGIBLE',
              'Untuk laporan Darurat atau Tinggi, setiap anggota tim harus ' +
                'memiliki keahlian yang sesuai.',
            );
        }
        if (
          !hasSkillCoverage(
            resources,
            workstream.resourceRequirement,
            Date.parse(this.clock.now()),
          ) &&
          (requiresPrioritySkill(
            workstream.priority,
          ) || !reason?.trim())
        ) {
          throw new DomainError(
            'CREW_SKILL_COVERAGE_INCOMPLETE',
            requiresPrioritySkill(workstream.priority)
              ? 'Untuk laporan Darurat atau Tinggi, jumlah petugas dengan ' +
                  'keahlian yang sesuai harus terpenuhi.'
              : (
                "Coverage skill wajib belum terpenuhi. Alasan perubahan " +
                "tim wajib diisi."
              ),
          );
        }
        const activeIds = new Set(
          resources.map((resource) => resource.resourceId),
        );
        await this.bookCapacity(
          workstream,
          resources.length,
          this.clock.now(),
        );
        for (const member of workstream.crew.members)
          if (
            member.membershipStatus === 'ACTIVE' &&
            !activeIds.has(member.resourceId)
          ) {
            member.membershipStatus = 'REPLACED';
            member.participation.status = ParticipationStatus.REPLACED;
            member.endedAt = this.clock.now();
          }
        const now = this.clock.now();
        for (const resource of resources) {
          if (
            workstream.crew.members.some(
              (member) =>
                member.resourceId === resource.resourceId &&
                member.membershipStatus === 'ACTIVE',
            )
          )
            continue;
          workstream.crew.members.push({
            membershipId: this.ids.next(),
            reportId: workstream.reportId,
            resourceId: resource.resourceId,
            userId: resource.userId,
            displayName: resource.displayName,
            crewRole: 'MEMBER',
            membershipStatus: 'ACTIVE',
            joinedAt: now,
            endedAt: null,
            participation: emptyParticipation(),
          });
        }
        const currentPic = workstream.crew.members.find(
          (member) =>
            member.resourceId === workstream.crew!.picResourceId &&
            member.membershipStatus === 'ACTIVE',
        );
        if (!currentPic)
          throw new DomainError(
            'PIC_REPLACEMENT_REQUIRED',
            (
              "PIC lama tidak lagi menjadi anggota aktif. Ganti PIC " +
              "terlebih dahulu."
            ),
          );
        workstream.updatedAt = now;
        await this.record(actor, workstream, 'RepairCrewMemberReplaced', {
          reason: reason?.trim() || null,
        });
        return this.toDto(workstream);
      },
    );
  }

  /** Changes PIC. */
  async changePic(
    actor: ActorContext,
    crewId: string,
    resourceId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'SUPERVISOR');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findByCrew(crewId);
    assertScope(actor, workstream.agencyId);
    return this.idempotent(
      actor,
      'changePic',
      idempotencyKey,
      JSON.stringify({ crewId, resourceId }),
      async () => {
        const crew = workstream.crew;
        const member = crew?.members.find(
          (item) =>
            item.resourceId === resourceId &&
              item.membershipStatus === 'ACTIVE',
        );
        const resource = this.resourceForAgency(
          resourceId,
          workstream.agencyId,
        );
        if (!crew || !member || !resource.picEligible)
          throw new DomainError(
            'PIC_NOT_ELIGIBLE',
            'PIC harus berasal dari anggota aktif yang eligible.',
          );
        const previousPicResourceId = crew.picResourceId;
        for (const item of crew.members)
          if (item.membershipStatus === 'ACTIVE')
            item.crewRole = item.resourceId === resourceId
              ? 'PIC'
              : 'MEMBER';
        crew.picResourceId = resourceId;
        workstream.updatedAt = this.clock.now();
        await this.record(actor, workstream, 'RepairCrewPicChanged', {
          previousPicResourceId,
          nextPicResourceId: resourceId,
        });
        return this.toDto(workstream);
      },
    );
  }

  /** Acknowledges dynamic assignment data for the caller. */
  async acknowledge(
    actor: ActorContext,
    crewId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    return this.participationMutation(
      actor,
      crewId,
      idempotencyKey,
      ParticipationStatus.ACKNOWLEDGED,
      'RepairCrewMemberAcknowledged',
    );
  }
  /** Starts participation. */
  async startParticipation(
    actor: ActorContext,
    crewId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    return this.participationMutation(
      actor,
      crewId,
      idempotencyKey,
      ParticipationStatus.ACTIVE,
      'RepairCrewMemberParticipationStarted',
    );
  }
  /** Completes participation. */
  async completeParticipation(
    actor: ActorContext,
    crewId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    return this.participationMutation(
      actor,
      crewId,
      idempotencyKey,
      ParticipationStatus.COMPLETED,
      'RepairCrewMemberParticipationCompleted',
    );
  }
  /** Resolves unavailable for dynamic assignment. */
  async unavailable(
    actor: ActorContext,
    crewId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    return this.participationMutation(
      actor,
      crewId,
      idempotencyKey,
      ParticipationStatus.UNAVAILABLE,
      'RepairCrewMemberUnavailable',
    );
  }

  /** Starts work. */
  async startWork(
    actor: ActorContext,
    workstreamId: string,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    const crew = this.assertPic(actor, workstream);
    return this.idempotent(
      actor,
      'startWork',
      idempotencyKey,
      workstreamId,
      async () => {
        if (
          !(
            workstream.phase === DynamicWorkstreamPhase.REPAIR_CREW_ASSIGNED ||
            workstream.phase === DynamicWorkstreamPhase.REPAIR_REQUIRED
          )
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Pekerjaan belum dapat dimulai.',
          );
        const member = crew.members.find(
          (item) =>
            item.resourceId === crew.picResourceId &&
            item.membershipStatus === 'ACTIVE',
        )!;
        if (member.participation.status !== ParticipationStatus.ACTIVE)
          throw new DomainError(
            'PARTICIPATION_REQUIRED',
            'PIC harus memulai participation terlebih dahulu.',
          );
        const now = this.clock.now();
        crew.workStartedAt ??= now;
        crew.completedAt = null;
        crew.lateReason = null;
        workstream.phase = DynamicWorkstreamPhase.WORK_IN_PROGRESS;
        workstream.updatedAt = now;
        await this.record(
          actor,
          workstream,
          'HandlingStarted',
        );
        return this.toDto(workstream);
      },
    );
  }

  /** Updates process slot. */
  async updateProcessSlot(
    actor: ActorContext,
    workstreamId: string,
    slot: number,
    mediaIds: readonly string[],
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    this.assertPic(actor, workstream);
    return this.idempotent(
      actor,
      'updateProcessSlot',
      idempotencyKey,
      JSON.stringify({
        workstreamId,
        slot,
        mediaIds,
      }),
      async () => {
        if (
          workstream.phase !== DynamicWorkstreamPhase.WORK_IN_PROGRESS
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Process slot belum dapat diubah.',
          );
        if (
          !Number.isInteger(slot) ||
          slot < 1 ||
          slot > 3 ||
          mediaIds.length < 1 ||
          mediaIds.length > 5 ||
          new Set(mediaIds).size !== mediaIds.length ||
          mediaIds.some((id) => !id.trim())
        )
          throw new DomainError(
            'PROCESS_SLOT_INVALID',
            'Slot proses dan bukti foto tidak valid.',
          );
        const target = workstream.crew!.processSlots.find(
          (item) => item.slot === slot,
        );
        if (!target)
          throw new DomainError(
            'PROCESS_SLOT_INVALID',
            'Slot proses tidak ditemukan.',
          );
        target.mediaIds = [...mediaIds];
        target.evidenceCount = mediaIds.length;
        target.completedAt = this.clock.now();
        workstream.updatedAt = this.clock.now();
        await this.record(actor, workstream, 'WorkProcessEvidenceUpdated', {
          slot,
          evidenceCount: mediaIds.length,
        });
        return this.toDto(workstream);
      },
    );
  }

  /** Checks for media access. */
  hasMediaAccess(
    actor: ActorContext,
    reportId: string,
    mediaId: string,
  ): boolean {
    if (
      actor.role !== 'ADMIN' && !this.hasScopedReportAccess(
        actor,
        reportId,
      )
    )
      return false;
    return [...this.committedWorkstreams.values()].some(
      (item) =>
        item.reportId === reportId &&
        item.crew?.processSlots.some(
          (slot) => slot.mediaIds.includes(mediaId),
        ),
    );
  }

  /** Resolves public work documentation for dynamic assignment. */
  publicWorkDocumentation(reportId: string): PublicDynamicWorkEvidence[] {
    return [...this.committedWorkstreams.values()]
      .filter(
        (workstream) =>
          workstream.reportId === reportId && Boolean(
            workstream.crew?.completedAt,
          ),
      )
      .map((workstream) => {
        const slots = workstream.crew!.processSlots;
        return {
          workstreamId: workstream.workstreamId,
          agencyName: workstream.agencyName,
          divisionId: workstream.divisionId,
          submittedAt: workstream.crew!.completedAt!,
          decision: workstream.review.decision,
          note: workstream.review.note,
          reviewedAt: workstream.review.reviewedAt,
          media: {
            before: [...(slots.find(
              (slot) => slot.slot === 1,
            )?.mediaIds ?? [])],
            process: [...(slots.find(
              (slot) => slot.slot === 2,
            )?.mediaIds ?? [])],
            after: [...(slots.find(
              (slot) => slot.slot === 3,
            )?.mediaIds ?? [])],
          },
        };
      });
  }

  /**
   * Determines whether the requested media can be returned to the public
   * caller.
   */
  publicMediaAccess(
    reportId: string,
    mediaId: string,
  ): 'FINAL_REPAIR' | null {
    return this.publicWorkDocumentation(reportId).some(
      (evidence) =>
        evidence.decision === 'APPROVE' &&
          evidence.media.after.includes(mediaId),
    )
      ? 'FINAL_REPAIR'
      : null;
  }

  /** Completes work. */
  async completeWork(
    actor: ActorContext,
    workstreamId: string,
    lateReason: string | null,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    this.assertPic(actor, workstream);
    return this.idempotent(
      actor,
      'completeWork',
      idempotencyKey,
      JSON.stringify({ workstreamId, lateReason }),
      async () => {
        if (
          workstream.phase !== DynamicWorkstreamPhase.WORK_IN_PROGRESS ||
          workstream.crew!.processSlots.some(
            (slot) => slot.evidenceCount < 1,
          )
        )
          throw new DomainError(
            'PROCESS_SLOTS_INCOMPLETE',
            'Tiga process slot wajib lengkap sebelum submit.',
          );
        const now = this.clock.now();
        const startedAt = Date.parse(
          workstream.crew!.workStartedAt ?? now,
        );
        const estimatedMinutes =
          workstream.resourceRequirement?.estimatedDurationMinutes ?? 0;
        const late =
          estimatedMinutes > 0 &&
          Date.parse(now) > startedAt + estimatedMinutes * 60_000;
        if (late && !lateReason?.trim())
          throw new DomainError(
            'DELAY_REASON_REQUIRED',
            'Alasan keterlambatan wajib diisi.',
          );

        const previousSubmissionId = workstream.workSubmissionId;
        const submissionId = this.ids.next();
        const version = workstream.workSubmissionVersion + 1;
        const media = workstream.crew!.processSlots.flatMap((slot) => {
          const phase =
            slot.slot === 1
              ? 'BEFORE'
              : slot.slot === 2 ? 'PROCESS' : 'AFTER';
          return slot.mediaIds.map((mediaId, index) => ({
            mediaId,
            phase: phase as 'BEFORE' | 'PROCESS' | 'AFTER',
            sortOrder: index + 1,
          }));
        });
        const submission = WorkSubmission.create({
          submissionId,
          reportId: workstream.reportId,
          assignmentOfficerId:
            workstream.crew!.members.find(
              (member) => member.resourceId === workstream.crew!.picResourceId,
            )?.userId ?? actor.subject!,
          submittedBy: actor.subject!,
          version,
          resultNote: `Dokumentasi hasil pekerjaan ${
            workstream.agencyName
          } bidang ${
            workstream.divisionId
          }.`,
          submittedAt: now,
          supersedesSubmissionId: previousSubmissionId,
          media,
        });
        await this.unitOfWork.execute(async (transaction) => {
          await transaction.workSubmissions.save(submission);
        });
        workstream.workSubmissionId = submissionId;
        workstream.workSubmissionVersion = version;
        workstream.crew!.completedAt = now;
        workstream.crew!.lateReason = lateReason?.trim() || null;
        workstream.phase = DynamicWorkstreamPhase.WAITING_RESULT_REVIEW;
        workstream.review = emptyDynamicReview();
        workstream.updatedAt = now;
        await this.record(
          actor,
          workstream,
          'WorkResultSubmitted',
          { late },
        );
        return this.toDto(workstream);
      },
    );
  }

  /** Validates review input used by dynamic assignment. */
  async review(
    actor: ActorContext,
    workstreamId: string,
    decision: 'APPROVE' | 'REQUEST_REPAIR',
    note: string | null,
    idempotencyKey: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'SUPERVISOR');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findWorkstream(workstreamId);
    assertScope(actor, workstream.agencyId);
    return this.idempotent(
      actor,
      'review',
      idempotencyKey,
      JSON.stringify({
        workstreamId,
        decision,
        note,
      }),
      async () => {
        if (
          workstream.phase !== DynamicWorkstreamPhase.WAITING_RESULT_REVIEW
        )
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Workstream belum siap direview.',
          );
        if (decision === 'REQUEST_REPAIR' && !note?.trim())
          throw new DomainError(
            'WORK_REPAIR_NOTE_REQUIRED',
            'Alasan perbaikan wajib diisi.',
          );
        const now = this.clock.now();
        workstream.phase =
          decision === 'APPROVE'
            ? DynamicWorkstreamPhase.APPROVED
            : DynamicWorkstreamPhase.REPAIR_REQUIRED;
        workstream.review = {
          decision,
          note: note?.trim() || null,
          reviewedAt: now,
        };
        workstream.updatedAt = now;
        if (workstream.workSubmissionId) {
          await this.unitOfWork.execute(async (transaction) => {
            const submission = await transaction.workSubmissions.findById(
              workstream.workSubmissionId!,
            );
            if (!submission)
              throw new NotFoundError(
                'Hasil pekerjaan tidak ditemukan.',
              );
            submission.review(decision, note, now);
            await transaction.workSubmissions.save(submission);
          });
        }
        await this.record(
          actor,
          workstream,
          decision === 'APPROVE'
            ? 'WorkResultApproved'
            : 'WorkRepairRequested',
          { note: note?.trim() || null },
        );
        if (decision === 'APPROVE')
          await this.syncAggregateCompletion(workstream.reportId);
        return this.toDto(workstream);
      },
    );
  }

  /** Validates participation mutation input used by dynamic assignment. */
  private async participationMutation(
    actor: ActorContext,
    crewId: string,
    idempotencyKey: string,
    status: AssignmentParticipationDto['status'],
    action: string,
  ): Promise<DynamicWorkstreamDto> {
    assertRole(actor, 'OFFICER');
    assertIdempotencyKey(idempotencyKey);
    const workstream = this.findByCrew(crewId);
    const member = this.memberForActor(workstream, actor);
    return this.idempotent(
      actor,
      action,
      idempotencyKey,
      JSON.stringify({ crewId, status }),
      async () => {
        if (member.membershipStatus !== 'ACTIVE')
          throw new DomainError(
            'CREW_MEMBER_NOT_ACTIVE',
            'Keanggotaan crew sudah tidak aktif.',
          );
        const now = this.clock.now();
        if (
          status === ParticipationStatus.ACKNOWLEDGED &&
          member.participation.status !== ParticipationStatus.ASSIGNED
        )
          throw new DomainError(
            'PARTICIPATION_TRANSITION_INVALID',
            'Task sudah di-acknowledge.',
          );
        if (
          status === ParticipationStatus.ACTIVE &&
          !(
            member.participation.status === ParticipationStatus.ASSIGNED ||
            member.participation.status === ParticipationStatus.ACKNOWLEDGED
          )
        )
          throw new DomainError(
            'PARTICIPATION_TRANSITION_INVALID',
            'Participation tidak dapat dimulai dari status saat ini.',
          );
        if (
          status === ParticipationStatus.COMPLETED &&
          member.participation.status !== ParticipationStatus.ACTIVE
        )
          throw new DomainError(
            'PARTICIPATION_TRANSITION_INVALID',
            'Participation belum active.',
          );
        if (
          status === ParticipationStatus.UNAVAILABLE &&
          (member.participation.status === ParticipationStatus.COMPLETED ||
            member.participation.status === ParticipationStatus.REPLACED ||
            member.participation.status === ParticipationStatus.REMOVED)
        )
          throw new DomainError(
            'PARTICIPATION_TRANSITION_INVALID',
            'Status participation tidak dapat diubah.',
          );
        member.participation.status = status;
        if (status === ParticipationStatus.ACKNOWLEDGED)
          member.participation.acknowledgedAt = now;
        if (status === ParticipationStatus.ACTIVE)
          member.participation.participationStartedAt = now;
        if (status === ParticipationStatus.COMPLETED)
          member.participation.participationEndedAt = now;
        if (status === ParticipationStatus.UNAVAILABLE)
          member.participation.unavailableAt = now;
        workstream.updatedAt = now;
        await this.record(
          actor,
          workstream,
          action,
        );
        return this.toDto(workstream);
      },
    );
  }

  /** Rejects values that fail the PIC check. */
  private assertPic(
    actor: ActorContext,
    workstream: DynamicWorkstream,
  ): DynamicCrew {
    assertScope(actor, workstream.agencyId);
    const crew = workstream.crew;
    if (
      !crew ||
      !crew.members.some(
        (member) =>
          member.resourceId === crew.picResourceId &&
          member.userId === actor.subject &&
          member.membershipStatus === 'ACTIVE',
      )
    )
      throw new ForbiddenError(
        'Hanya PIC aktif yang dapat melakukan aksi ini.',
      );
    return crew;
  }

  /** Validates member for actor input used by dynamic assignment. */
  private memberForActor(
    workstream: DynamicWorkstream,
    actor: ActorContext,
  ): DynamicCrewMember {
    assertScope(actor, workstream.agencyId);
    const member = workstream.crew?.members.find(
      (item) => item.userId === actor.subject &&
        item.membershipStatus === 'ACTIVE',
    );
    if (!member) throw new ForbiddenError(
      'Petugas bukan anggota crew aktif.',
    );
    return member;
  }

  /** Rejects requests without permission to view. */
  private assertCanView(
    actor: ActorContext,
    workstream: DynamicWorkstream,
  ): void {
    assertAuthenticated(actor);
    if (actor.role === 'ADMIN' || actor.role === 'SUPERVISOR') {
      assertScope(actor, workstream.agencyId);
      return;
    }
    if (
      !this.hasOfficerAssignment(actor, workstream)
    ) throw new ForbiddenError();
  }

  /** Checks for officer assignment. */
  private hasOfficerAssignment(
    actor: ActorContext,
    workstream: DynamicWorkstream,
  ): boolean {
    if (
      !actor.scope ||
      (actor.scope !== 'GLOBAL' && actor.scope !== workstream.agencyId)
    )
      return false;
    return (
      workstream.inspectionAssignments.some(
        (item) => item.userId === actor.subject,
      ) ||
      Boolean(
        workstream.crew?.members.some(
          (item) =>
            item.userId === actor.subject &&
              item.membershipStatus === 'ACTIVE',
        ),
      )
    );
  }

  /** Checks whether the requested record falls within the actor’s scope. */
  private inScope(
    actor: ActorContext,
    agencyId: string,
  ): boolean {
    try {
      assertScope(actor, agencyId);
      return true;
    } catch {
      return false;
    }
  }

  /** Looks up workstream. */
  private findWorkstream(workstreamId: string): DynamicWorkstream {
    const workstream = this.workstreams.get(workstreamId);
    if (!workstream) throw new NotFoundError(
      'Workstream tidak ditemukan.',
    );
    return workstream;
  }

  /** Looks up dynamic assignment records by crew. */
  private findByCrew(crewId: string): DynamicWorkstream {
    const workstreamId = this.crewToWorkstream.get(crewId);
    if (!workstreamId) throw new NotFoundError(
      'Crew tidak ditemukan.',
    );
    return this.findWorkstream(workstreamId);
  }

  /** Validates resource for agency input used by dynamic assignment. */
  private resourceForAgency(
    resourceId: string,
    agencyId: string,
  ): FieldResourceDto {
    const resource = this.currentResources().find(
      (item) => item.resourceId === resourceId,
    );
    if (!resource || resource.agencyId !== agencyId)
      throw new DomainError(
        'RESOURCE_OUT_OF_AGENCY_SCOPE',
        'Resource berada di luar scope Dinas.',
      );
    if (!resource.active)
      throw new DomainError(
        'RESOURCE_NOT_ACTIVE',
        'Resource tidak aktif.',
      );
    return resource;
  }

  /** Converts the input to DTO. */
  private toDto(workstream: DynamicWorkstream): DynamicWorkstreamDto {
    const {
      inspectionAssignments: _inspectionAssignments,
      crew: _crew,
      review: _review,
      workSubmissionId: _workSubmissionId,
      workSubmissionVersion: _workSubmissionVersion,
      ...publicWorkstream
    } = workstream;
    const inspectionAssignments = workstream.inspectionAssignments.map(
      ({
        reportId: _assignmentReportId,
        ...assignment
      }) => assignment,
    );
    const crew = workstream.crew
      ? (() => {
          const {
            reportId: _crewReportId,
            members,
            ...publicCrew
          } = workstream.crew!;
          return {
            ...publicCrew,
            members: members.map(
              ({
                reportId: _memberReportId,
                ...member
              }) => member,
            ),
          };
        })()
      : null;
    return clone(
      {
        ...publicWorkstream,
        inspectionAssignments,
        crew,
      },
    );
  }

  /** Records dynamic assignment data for the caller. */
  private async record(
    actor: ActorContext,
    workstream: DynamicWorkstream,
    action: string,
    safeMetadata: Record<string, string | number | boolean | null> = {},
  ): Promise<void> {
    const now = this.clock.now();
    await this.unitOfWork.execute(async (transaction) => {
      await transaction.timeline.append({
        eventId: this.ids.next(),
        reportId: workstream.reportId,
        sequenceNo: await transaction.timeline.nextSequence(
          workstream.reportId,
        ),
        type: action,
        label: action,
        note: null,
        occurredAt: now,
      });
      await transaction.audit.append({
        eventId: this.ids.next(),
        actorId: actor.subject,
        actorRole: actor.role,
        action,
        resourceType: 'AGENCY_WORKSTREAM',
        resourceId: workstream.workstreamId,
        requestId: actor.requestId,
        createdAt: now,
        previousState: null,
        nextState: workstream.phase,
        result: 'BERHASIL',
        safeMetadata,
      });
      await transaction.outbox.append({
        eventId: this.ids.next(),
        eventType: `workflow.${action.toLowerCase()}.v1`,
        occurredAt: now,
        source: 'report-service',
        correlationId: actor.requestId,
        data: {
          reportId: workstream.reportId,
          reportNumber: workstream.reportNumber,
          workstreamId: workstream.workstreamId,
          phase: workstream.phase,
          agencyId: workstream.agencyId,
          officerIds:
            action === 'InspectionAssignmentCreated'
              ? workstream.inspectionAssignments.map(
                (item) => item.userId,
              )
              : (workstream.crew?.members
                  .filter(
                    (item) => item.membershipStatus === 'ACTIVE',
                  )
                  .map((item) => item.userId) ?? []),
        },
      });
    });
  }

  /** Synchronizes aggregate completion. */
  private async syncAggregateCompletion(reportId: string): Promise<void> {
    const workstreams = [...this.workstreams.values()].filter(
      (item) => item.reportId === reportId,
    );
    if (
      workstreams.length === 0 ||
      workstreams.some(
        (item) => item.phase !== DynamicWorkstreamPhase.APPROVED,
      )
    )
      return;
    await this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report || report.status === 'SELESAI') return;
      report.markAggregateCompleted('SUPERVISOR', this.clock.now());
      await transaction.reports.save(report);
    });
  }

  /** Validates idempotent input used by dynamic assignment. */
  private async idempotent<T>(
    actor: ActorContext,
    operation: string,
    suppliedKey: string,
    fingerprint: string,
    action: () => Promise<T>,
  ): Promise<T> {
    const key = `${actor.subject}:${operation}:${suppliedKey}`;
    const generation = this.stateGeneration;
    const previous = this.mutationTail;
    let release: (() => void) | undefined;
    this.mutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    const before = this.snapshot();
    try {
      // Callers resolve members and workstreams before entering this lock.
      // A queued
      // command must refresh those references after any preceding state
      // change.
      const replay = this.mutationReplays.get(key);
      if (replay) {
        if (replay.fingerprint !== fingerprint)
          throw new DomainError(
            'STATE_TRANSITION_CONFLICT',
            'Idempotency-Key sudah digunakan untuk aksi lain.',
          );
        return clone(replay.result as T);
      }
      if (generation !== this.stateGeneration)
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Penugasan telah berubah. Muat ulang sebelum mengulangi aksi.',
        );
      const result = await this.unitOfWork.execute(async (transaction) => {
        // All workflow changes, evidence projections, audit and replay
        // commit together.
        // Deployment runs a single API writer; see the pilot runbook.
        if (transaction.dynamicState)
          await transaction.dynamicState.load();
        const result = await action();
        this.mutationReplays.set(
          key,
          { fingerprint, result: clone(result) },
        );
        if (transaction.dynamicState)
          await transaction.dynamicState.save(this.snapshot());
        return result;
      });
      this.stateGeneration++;
      this.publishCommittedState();
      return result;
    } catch (error) {
      this.restore(before);
      this.stateGeneration++;
      throw error;
    } finally {
      release?.();
    }
  }
}

/** Creates the initial participation state for a workstream member. */
function emptyParticipation(): AssignmentParticipationDto {
  return {
    status: ParticipationStatus.ASSIGNED,
    acknowledgedAt: null,
    participationStartedAt: null,
    participationEndedAt: null,
    unavailableAt: null,
  };
}

/** Creates the initial review state for a dynamic workstream. */
function emptyDynamicReview(): DynamicReviewState {
  return {
    decision: null,
    note: null,
    reviewedAt: null,
  };
}

/** Resolves requires priority skill for dynamic assignment. */
function requiresPrioritySkill(
  priority: ReportPriority | null | undefined,
): boolean {
  return priority !== 'SEDANG' && priority !== 'RENDAH';
}

/** Validates assessment. */
function validateAssessment(
  input: FieldAssessmentInput,
  priority: ReportPriority | null,
): void {
  if (
    !Number.isInteger(
      input.requiredHeadcount,
    ) || input.requiredHeadcount < 1
  )
    throw new DomainError(
      'REQUIRED_HEADCOUNT_INVALID',
      'Jumlah petugas minimal satu.',
    );
  if (
    !Number.isInteger(input.estimatedDurationMinutes) ||
    input.estimatedDurationMinutes < 1
  )
    throw new DomainError(
      'ESTIMATED_DURATION_INVALID',
      'Estimasi durasi harus lebih besar dari nol.',
    );
  if (
    !Array.isArray(input.requiredSkills) ||
    input.requiredSkills.some(
      (skill) =>
        !skill.skillId.trim() ||
        !ResourceSkillCatalog.some(
          (option) => option.id === skill.skillId,
        ) ||
        !Number.isInteger(skill.requiredCount) ||
        skill.requiredCount < 1,
    )
  )
    throw new DomainError(
      'REQUIRED_SKILL_INVALID',
      'Required skill tidak valid.',
    );
  if (
    requiresPrioritySkill(priority) && input.requiredSkills.length === 0
  )
    throw new DomainError(
      'PRIORITY_SKILL_REQUIRED',
      'Laporan Darurat atau Tinggi wajib memiliki keahlian yang sesuai.',
    );
  if (
    new Set(
      input.requiredSkills.map((skill) => skill.skillId),
    ).size !==
    input.requiredSkills.length
  )
    throw new DomainError(
      'REQUIRED_SKILL_INVALID',
      'Skill yang sama tidak boleh didaftarkan dua kali.',
    );
}

/** Recommends resource IDS. */
function recommendResourceIds(
  candidates: CrewCandidateDto[],
  requirement: ResourceRequirementDto,
): string[] {
  const eligible = candidates.filter(
    (candidate) => candidate.eligible,
  );
  const selected: CrewCandidateDto[] = [];
  const remaining = [...eligible];
  while (selected.length < requirement.requiredHeadcount &&
    remaining.length > 0) {
    remaining.sort(
      (left, right) =>
        skillGain(
          right,
          selected,
          requirement,
        ) -
          skillGain(
            left,
            selected,
            requirement,
          ) ||
        recommendationOrder(left, right),
    );
    selected.push(remaining.shift()!);
  }
  return selected.map((candidate) => candidate.resource.resourceId);
}

/** Resolves skill gain for dynamic assignment. */
function skillGain(
  candidate: CrewCandidateDto,
  selected: CrewCandidateDto[],
  requirement: ResourceRequirementDto,
): number {
  return requirement.requiredSkills
    .filter((required) => required.required)
    .reduce((gain, required) => {
      const existing = selected.filter((item) =>
        item.matchedSkills.some(
          (skill) => skill.skillId === required.skillId,
        ),
      ).length;
      const covers = candidate.matchedSkills.some(
        (skill) => skill.skillId === required.skillId,
      );
      return gain + (covers && existing < required.requiredCount
        ? 1
        : 0);
    }, 0);
}
