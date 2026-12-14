export const Role = {
  PUBLIC: 'PUBLIC',
  ADMIN: 'ADMIN',
  OFFICER: 'OFFICER',
  SUPERVISOR: 'SUPERVISOR',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export type InternalRole = Exclude<Role, 'PUBLIC'>;

export const Permission = {
  AUDIT_OPERATIONAL_READ: 'AUDIT_OPERATIONAL_READ',
  PUBLIC_FEEDBACK_READ: 'PUBLIC_FEEDBACK_READ',
  PUBLIC_FEEDBACK_MODERATE: 'PUBLIC_FEEDBACK_MODERATE',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

export interface ActorContext {
  authenticated: boolean;
  subject: string | null;
  role: Role;
  scope: string | null;
  requestId: string;
  permissions?: readonly string[];
}

export const ReportStatus = {
  WAITING_VERIFICATION: 'MENUNGGU_VERIFIKASI',
  WAITING_INFORMATION: 'MENUNGGU_INFORMASI',
  VERIFIED: 'TERVERIFIKASI',
  ROUTED: 'DIALIHKAN_KE_INSTANSI',
  SCHEDULED: 'DIJADWALKAN',
  FIELD_INSPECTION: 'PEMERIKSAAN_LAPANGAN',
  IN_PROGRESS: 'SEDANG_DITANGANI',
  WAITING_RESULT_VERIFICATION: 'MENUNGGU_VERIFIKASI_HASIL',
  NEEDS_CORRECTION: 'PERLU_PERBAIKAN',
  COMPLETED: 'SELESAI',
  WAITING_EVALUATION: 'MENUNGGU_EVALUASI',
  REOPENED: 'DIBUKA_KEMBALI',
  REJECTED: 'DITOLAK',
  POSTPONED: 'DITUNDA',
  NEEDS_ESCALATION: 'PERLU_ESKALASI',
} as const;

export type ReportStatus =
  (typeof ReportStatus)[keyof typeof ReportStatus];

export const ReportPriority = {
  EMERGENCY: 'DARURAT',
  HIGH: 'TINGGI',
  MEDIUM: 'SEDANG',
  LOW: 'RENDAH',
} as const;

export type ReportPriority =
  (typeof ReportPriority)[keyof typeof ReportPriority];

export interface ReporterContact {
  fullName: string;
  phone: string;
  email: string;
}

export type Locale = 'id' | 'en';

export interface ReportLocationInput {
  latitude: number;
  longitude: number;
  fullAddress: string;
  locationDetail: string;
  geocodeStatus?: GeocodeStatus;
}

export const GeocodeStatus = {
  RESOLVED: 'RESOLVED',
  MANUAL: 'MANUAL',
  UNAVAILABLE: 'UNAVAILABLE',
} as const;

export type GeocodeStatus =
  (typeof GeocodeStatus)[keyof typeof GeocodeStatus];

export interface ReverseGeocodeRequest {
  latitude: number;
  longitude: number;
  locale: Locale;
}

export interface ReverseGeocodeResult {
  displayName: string;
  road: string | null;
  houseNumber: string | null;
  village: string | null;
  subdistrict: string | null;
  district: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  country: string | null;
  provider: 'nominatim';
}

export interface CreateReportCommand {
  idempotencyKey: string;
  categoryId: string;
  description: string;
  address: string | null;
  latitude: number;
  longitude: number;
  location?: ReportLocationInput;
  reporter: ReporterContact;
  mediaIds: string[];
}

export interface PublicReportDto {
  duplicateReference?: {
    reportNumber: string;
    status: ReportStatus;
    updatedAt: string;
    reason: string;
  };
  reportId: string;
  reportNumber: string;
  categoryId: string;
  status: ReportStatus;
  description: string;
  address: string | null;
  latitude: number;
  longitude: number;
  mediaCount: number;
  createdAt: string;
  updatedAt: string;
  followUps: PublicReportFollowUpDto[];
  /** Empat milestone publik yang diproyeksikan server. */
  milestones: PublicReportMilestoneDto[];
  /** Pemberitahuan aman yang dapat dibaca pelapor melalui tracking detail. */
  notifications: PublicReportNotificationDto[];
  /** Bukti foto awal yang terikat pada laporan. */
  initialMedia: PublicReportMediaDto[];
  /** Hanya foto AFTER dari hasil kerja terbaru yang disetujui. */
  finalRepairMedia: PublicReportMediaDto[];
  exceptions: PublicReportExceptionDto[];
  /** Compatibility fields; public responses keep these arrays empty. */
  timeline: PublicTimelineEventDto[];
  workDocumentation: PublicWorkDocumentationDto[];
  feedback: PublicReportFeedbackDto | null;
  feedbackEligibility: PublicFeedbackEligibilityDto;
}

export const PublicMilestoneCode = {
  SUBMITTED: 'SUBMITTED',
  ACCEPTED: 'ACCEPTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
} as const;

export type PublicMilestoneCode =
  (typeof PublicMilestoneCode)[keyof typeof PublicMilestoneCode];

export interface PublicReportMilestoneDto {
  code: PublicMilestoneCode;
  label: string;
  occurredAt: string | null;
}

export interface PublicReportNotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  occurredAt: string;
  reason: string | null;
}

export type PublicReportMediaRelationship =
  | 'INITIAL_REPORT'
  | 'FINAL_REPAIR';

export interface PublicReportMediaDto {
  mediaId: string;
  relationship: PublicReportMediaRelationship;
  thumbnailUrl: string;
  viewUrl: string;
  downloadUrl: string;
}

export type PublicReportExceptionType =
  | 'MENUNGGU_INFORMASI'
  | 'DITOLAK'
  | 'DITUNDA'
  | 'DIBUKA_KEMBALI';

export interface PublicReportExceptionDto {
  type: PublicReportExceptionType;
  label: string;
  reason: string | null;
}

export type TrackingRecoveryChannel = 'EMAIL' | 'PHONE';

export interface TrackingRecoveryCandidateDto {
  selectionId: string;
  reportNumber: string;
  categoryId: string;
  createdAt: string;
  status: ReportStatus;
}

export interface StartTrackingRecoveryResponseDto {
  challengeId: string;
  message: string;
}

export interface VerifyTrackingRecoveryResponseDto {
  trackingTicket?: string;
  report?: PublicReportDto;
  recoveryGrantId?: string;
  candidates?: TrackingRecoveryCandidateDto[];
}

export type PublicFeedbackRating = 1 | 2 | 3 | 4 | 5;

export const PublicFeedbackStatus = {
  ACTIVE: 'ACTIVE',
  INVALIDATED_BY_REOPEN: 'INVALIDATED_BY_REOPEN',
} as const;

export type PublicFeedbackStatus =
  (typeof PublicFeedbackStatus)[keyof typeof PublicFeedbackStatus];

export const PublicFeedbackModerationStatus = {
  PRIVATE: 'PRIVATE',
  PENDING: 'PENDING',
  PUBLISHED: 'PUBLISHED',
  HIDDEN: 'HIDDEN',
} as const;

export type PublicFeedbackModerationStatus =
  (typeof PublicFeedbackModerationStatus)[
    keyof typeof PublicFeedbackModerationStatus
  ];

export interface PublicReportFeedbackDto {
  feedbackId: string;
  rating: PublicFeedbackRating;
  comment: string | null;
  submittedAt: string;
  allowPublicDisplay: boolean;
  photoUrl?: string | null;
}

export type PublicFeedbackEligibilityReason =
  | 'ALLOWED'
  | 'REPORT_NOT_COMPLETED'
  | 'NO_APPROVED_WORK_RESULT'
  | 'ALREADY_SUBMITTED'
  | 'REPORT_REOPENED';

export interface PublicFeedbackEligibilityDto {
  allowed: boolean;
  reason: PublicFeedbackEligibilityReason;
  existingFeedback?: PublicReportFeedbackDto | null;
}

export interface PublicLandingFeedbackDto {
  feedbackId: string;
  rating: PublicFeedbackRating;
  comment: string | null;
  photoUrl: string | null;
  categoryLabel: string;
  submittedAt: string;
  authorLabel: string;
}

export type FeedbackDistribution = Record<PublicFeedbackRating, number>;

export interface PublicFeedbackSummaryDto {
  averageRating: number | null;
  totalRatings: number;
  distribution: FeedbackDistribution;
  testimonials: PublicLandingFeedbackDto[];
}

export interface AdminFeedbackSummaryDto {
  averageRating: number | null;
  totalRatings: number;
  pendingModeration: number;
  distribution: FeedbackDistribution;
}

export interface AdminFeedbackListItemDto {
  feedbackId: string;
  reportId: string;
  reportNumber: string;
  categoryId: string;
  rating: PublicFeedbackRating;
  comment: string | null;
  photoUrl: string | null;
  submittedAt: string;
  publicDisplayConsent: boolean;
  moderationStatus: PublicFeedbackModerationStatus;
  feedbackStatus: PublicFeedbackStatus;
  moderatedAt: string | null;
  moderationReason: string | null;
  publishedAt: string | null;
  invalidatedAt: string | null;
}

export const PublicFollowUpReasonCode = {
  NOT_HANDLED: 'NOT_HANDLED',
  CONDITION_WORSENED: 'CONDITION_WORSENED',
  DANGEROUS: 'DANGEROUS',
  TRAFFIC_DISRUPTION: 'TRAFFIC_DISRUPTION',
  FLOODING: 'FLOODING',
  OTHER: 'OTHER',
} as const;

export type PublicFollowUpReasonCode =
  (typeof PublicFollowUpReasonCode)[keyof typeof PublicFollowUpReasonCode];

export interface PublicReportFollowUpDto {
  followUpId: string;
  note: string;
  submittedAt: string;
}

export interface PublicTimelineEventDto {
  eventCode: string;
  title: string;
  description: string | null;
  occurredAt: string;
  sequenceNo: number;
  publicReason: string | null;
}

export interface PublicWorkMediaDto {
  mediaId: string;
  thumbnailUrl: string;
  viewUrl: string;
}

export type PublicWorkReviewStatus =
  | 'PENDING'
  | 'REVISION_REQUESTED'
  | 'APPROVED';

export interface PublicWorkReviewDto {
  status: PublicWorkReviewStatus;
  label: 'Menunggu verifikasi' | 'Perbaikan diminta' | 'Disetujui';
  note: string | null;
  reviewedAt: string | null;
}

export interface PublicWorkDocumentationDto {
  version: number;
  submittedAt: string;
  resultNote: string | null;
  review: PublicWorkReviewDto;
  media: {
    before: PublicWorkMediaDto[];
    process: PublicWorkMediaDto[];
    after: PublicWorkMediaDto[];
  };
}

export interface AdminReportFollowUpDto extends PublicReportFollowUpDto {
  reasonCode: PublicFollowUpReasonCode;
}

export interface AdminReportSummaryDto {
  reportId: string;
  reportNumber: string;
  categoryId: string;
  status: ReportStatus;
  priority: ReportPriority | null;
  departmentId: string | null;
  divisionId: string | null;
  assignedOfficerId: string | null;
  isOverdue: boolean;
  address: string | null;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
  adminAttentionAt: string;
  lastPublicFollowUpAt: string | null;
}

export interface AdminReportDto extends AdminReportSummaryDto {
  description: string;
  address: string | null;
  locationDetail: string;
  latitude: number;
  longitude: number;
  reporter: ReporterContact;
  mediaIds: string[];
  rejectionReason: string | null;
  assignedAt: string | null;
  targetCompletionAt: string | null;
  instructionNote: string | null;
  completedAt: string | null;
  timeline: ReportTimelineEventDto[];
  workSubmissions: WorkSubmissionDto[];
  publicFollowUps: AdminReportFollowUpDto[];
}

export const WorkEvidencePhase = {
  BEFORE: 'BEFORE',
  PROCESS: 'PROCESS',
  AFTER: 'AFTER',
} as const;

export type WorkEvidencePhase =
  (typeof WorkEvidencePhase)[keyof typeof WorkEvidencePhase];

export interface WorkSubmissionMediaDto {
  mediaId: string;
  phase: WorkEvidencePhase;
  sortOrder: number;
}

export interface WorkReviewDto {
  decision: 'APPROVE' | 'REQUEST_REPAIR';
  note: string | null;
  reviewedAt: string;
}

export interface WorkSubmissionDto {
  submissionId: string;
  version: number;
  resultNote: string;
  submittedAt: string;
  supersedesSubmissionId: string | null;
  media: WorkSubmissionMediaDto[];
  review: WorkReviewDto | null;
}

export interface ReportTimelineEventDto {
  eventId: string;
  sequenceNo: number;
  type: string;
  label: string;
  note: string | null;
  occurredAt: string;
}

export type SupervisorAuditResult = 'BERHASIL' | 'DITOLAK' | 'GAGAL';

export interface SupervisorAuditEntryDto {
  id: string;
  occurredAt: string;
  eventCode: string;
  eventLabel: string;
  actionCategory: string;
  reportNumber: string | null;
  reportId: string | null;
  actorRole: string;
  actorDisplayName: string | null;
  previousState: string | null;
  nextState: string | null;
  result: SupervisorAuditResult | null;
  reasonSummary: string | null;
  safeMetadata: Record<string, string | number | boolean | null> | null;
}

export interface SupervisorAuditActivitiesResponse {
  data: SupervisorAuditEntryDto[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/** DTO operasional sengaja tidak memiliki identitas pelapor. */
export interface OfficerTaskDetailDto extends AdminReportSummaryDto {
  description: string;
  locationDetail: string;
  mediaIds: string[];
  assignedAt: string | null;
  targetCompletionAt: string | null;
  instructionNote: string | null;
  timeline: ReportTimelineEventDto[];
  workSubmissions: WorkSubmissionDto[];
}

/** Supervisor hanya menerima data yang diperlukan untuk quality control. */
export interface SupervisorReportDetailDto extends OfficerTaskDetailDto {
  completedAt: string | null;
}

export const ResourceAvailabilityStatus = {
  AVAILABLE: 'AVAILABLE',
  BUSY: 'BUSY',
  UNAVAILABLE: 'UNAVAILABLE',
  OFF_DUTY: 'OFF_DUTY',
  ON_LEAVE: 'ON_LEAVE',
  INACTIVE: 'INACTIVE',
} as const;

export type ResourceAvailabilityStatus =
  (typeof ResourceAvailabilityStatus)[keyof typeof ResourceAvailabilityStatus];

export const QualificationStatus = {
  QUALIFIED: 'QUALIFIED',
  EXPERT: 'EXPERT',
  TEMPORARILY_SUSPENDED: 'TEMPORARILY_SUSPENDED',
  EXPIRED: 'EXPIRED',
} as const;

export type QualificationStatus =
  (typeof QualificationStatus)[keyof typeof QualificationStatus];
export type ResourceSkillLevel = 'QUALIFIED' | 'EXPERT';

export const DynamicWorkstreamPhase = {
  WAITING_INSPECTION_ASSIGNMENT: 'WAITING_INSPECTION_ASSIGNMENT',
  INSPECTION_ASSIGNED: 'INSPECTION_ASSIGNED',
  INSPECTION_IN_PROGRESS: 'INSPECTION_IN_PROGRESS',
  WAITING_REPAIR_CREW: 'WAITING_REPAIR_CREW',
  REPAIR_CREW_ASSIGNED: 'REPAIR_CREW_ASSIGNED',
  WORK_IN_PROGRESS: 'WORK_IN_PROGRESS',
  WAITING_RESULT_REVIEW: 'WAITING_RESULT_REVIEW',
  REPAIR_REQUIRED: 'REPAIR_REQUIRED',
  APPROVED: 'APPROVED',
} as const;

export type DynamicWorkstreamPhase =
  (typeof DynamicWorkstreamPhase)[keyof typeof DynamicWorkstreamPhase];

export const ParticipationStatus = {
  ASSIGNED: 'ASSIGNED',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  UNAVAILABLE: 'UNAVAILABLE',
  REPLACED: 'REPLACED',
  REMOVED: 'REMOVED',
} as const;

export type ParticipationStatus =
  (typeof ParticipationStatus)[keyof typeof ParticipationStatus];
export type DynamicCrewRole = 'PIC' | 'MEMBER';

export const ResourceSkillCatalog = [
  { id: 'road_repair', label: 'Perbaikan jalan' },
  { id: 'drainage_repair', label: 'Perbaikan drainase' },
  { id: 'traffic_equipment', label: 'Perlengkapan lalu lintas' },
  { id: 'park_maintenance', label: 'Pemeliharaan taman' },
  { id: 'waste_management', label: 'Pengelolaan kebersihan dan sampah' },
  { id: 'emergency_response', label: 'Penanganan darurat' },
  { id: 'structural_inspection', label: 'Inspeksi struktur' },
  { id: 'heavy_equipment_operator', label: 'Operator alat berat' },
] as const;

export type ResourceSkillCode =
  (typeof ResourceSkillCatalog)[number]['id'];

export interface ResourceSkillDto {
  skillId: string;
  skillCode: string;
  qualificationStatus: QualificationStatus;
  skillLevel: ResourceSkillLevel;
  validFrom: string;
  validUntil: string | null;
}

export interface FieldResourceDto {
  resourceId: string;
  userId: string;
  displayName: string;
  agencyId: string;
  organizationalUnitId: string;
  active: boolean;
  picEligible: boolean;
  maxConcurrentAssignments: number | null;
  workZone: string | null;
  availabilityStatus: ResourceAvailabilityStatus;
  activeAssignmentCount: number;
  activeEstimatedMinutes: number;
  assignmentsLast30Days: number;
  picAssignmentsLast30Days: number;
  lastAssignedAt: string | null;
  skills: ResourceSkillDto[];
}

export interface ResourceRequirementSkillDto {
  skillId: string;
  minimumLevel: ResourceSkillLevel;
  requiredCount: number;
  required: boolean;
}

export interface ResourceRequirementDto {
  requiredHeadcount: number;
  estimatedDurationMinutes: number;
  workZone: string | null;
  requiredSkills: ResourceRequirementSkillDto[];
  equipmentNote: string | null;
  submittedBy: string;
  submittedAt: string;
}

export interface InspectionAssignmentDto {
  assignmentId: string;
  resourceId: string;
  userId: string;
  displayName: string;
  role: 'LEAD' | 'MEMBER';
  assignedAt: string;
  startedAt: string | null;
  endedAt: string | null;
}

export interface CrewCandidateDto {
  resource: FieldResourceDto;
  eligible: boolean;
  eligibilityReasons: string[];
  matchedSkills: Array<{ skillId: string; level: ResourceSkillLevel }>;
  recommended: boolean;
}

export interface PicRecommendationDto {
  resourceId: string;
  displayName: string;
  recommended: boolean;
  reasons: string[];
  recentPicAssignmentCount: number;
  activeAssignmentCount: number;
}

export interface AssignmentParticipationDto {
  status: ParticipationStatus;
  acknowledgedAt: string | null;
  participationStartedAt: string | null;
  participationEndedAt: string | null;
  unavailableAt: string | null;
}

export interface RepairCrewMemberDto {
  membershipId: string;
  resourceId: string;
  userId: string;
  displayName: string;
  crewRole: DynamicCrewRole;
  membershipStatus: 'ACTIVE' | 'REPLACED' | 'REMOVED';
  joinedAt: string;
  endedAt: string | null;
  participation: AssignmentParticipationDto;
}

export interface RepairCrewDto {
  crewId: string;
  workstreamId: string;
  workCycleId: string;
  mode: 'DYNAMIC' | 'FIXED';
  requiredHeadcount: number;
  formedAt: string;
  instructionNote: string | null;
  members: RepairCrewMemberDto[];
  picResourceId: string;
  processSlots: Array<{
    slot: 1 | 2 | 3;
    evidenceCount: number;
    mediaIds: string[];
    completedAt: string | null;
  }>;
  workStartedAt: string | null;
  completedAt: string | null;
  lateReason: string | null;
}

export interface DynamicWorkstreamDto {
  workstreamId: string;
  reportId: string;
  reportNumber: string;
  categoryId: string;
  priority?: ReportPriority | null;
  agencyId: string;
  agencyName: string;
  divisionId: string;
  phase: DynamicWorkstreamPhase;
  inspectionAssignments: InspectionAssignmentDto[];
  resourceRequirement: ResourceRequirementDto | null;
  crew: RepairCrewDto | null;
  updatedAt: string;
}

export interface CrewRecommendationResponseDto {
  workstream: DynamicWorkstreamDto;
  candidates: CrewCandidateDto[];
  recommendedResourceIds: string[];
  picRecommendation: PicRecommendationDto | null;
}

export interface InternalNotificationDto {
  id: string;
  type:
    | 'REPORT_CREATED'
    | 'REPORT_VERIFIED'
    | 'REPORT_INFORMATION_REQUESTED'
    | 'PUBLIC_REPORT_FOLLOW_UP'
    | 'ASSIGNMENT_CREATED'
    | 'INSPECTION_ASSIGNMENT_CREATED'
    | 'FIELD_ASSESSMENT_SUBMITTED'
    | 'REPAIR_CREW_ASSIGNED'
    | 'WORK_RESULT_SUBMITTED'
    | 'WORK_REPAIR_REQUESTED';
  title: string;
  message: string;
  entityType: 'REPORT';
  entityId: string;
  href: string;
  createdAt: string;
  readAt: string | null;
}

export interface AdminDashboardDto {
  waitingVerification: number;
  unassigned: number;
  overdue: number;
  totalReports: number;
  priorityHigh: number;
  needsEscalation: number;
  waitingResult: number;
  activeTasks: number;
  analytics?: {
    generatedAt: string;
    reportsToday: number;
    handling: number;
    completed: number;
    rejected: number;
    routed: number;
    pendingTasks: number;
    historyTasks: number;
    emergency: number;
    reopened: number;
    onTimePercent: number | null;
    averageCompletionDays: number | null;
    monthly: Array<{ month: string; count: number }>;
    categories: Array<{ categoryId: string; count: number }>;
    statuses: Array<{ status: ReportStatus; count: number }>;
    latestReports: AdminReportSummaryDto[];
  };
  feedback?: {
    averageRating: number | null;
    totalRatings: number;
    pendingModeration: number;
  };
}

export interface AdminRecapDto {
  totalReports: number;
  completedReports: number;
  overdueReports: number;
  averageResponseDays: number;
  categories: Array<{ categoryId: string; count: number }>;
}

export interface EventEnvelope<TData> {
  eventId: string;
  eventType: string;
  occurredAt: string;
  source: string;
  correlationId: string;
  data: TData;
}

export interface SafeApiError {
  error: {
    code: string;
    message: string;
    requestId: string;
  };
}

export class DomainError extends Error {
  /** Initializes the dependencies and starting state for domain error. */
  constructor(
    public readonly code: string,
    message: string,
    public readonly details?: Record<
      string,
      string | number | boolean | null
    >,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export class ValidationError extends DomainError {
  /** Initializes the dependencies and starting state for validation error. */
  constructor(message: string) {
    super('VALIDATION_ERROR', message);
  }
}

export class AuthenticationError extends DomainError {
  /**
   * Initializes the dependencies and starting state for authentication error.
   */
  constructor(message = 'Sesi tidak valid atau sudah berakhir.') {
    super('AUTHENTICATION_REQUIRED', message);
  }
}

export class ForbiddenError extends DomainError {
  /** Initializes the dependencies and starting state for forbidden error. */
  constructor(
    message = 'Actor tidak memiliki akses untuk tindakan ini.',
  ) {
    super('ACCESS_FORBIDDEN', message);
  }
}

export class InvalidReportTransitionError extends DomainError {
  /**
   * Initializes the dependencies and starting state for invalid report
   * transition error.
   */
  constructor(from: ReportStatus, to: ReportStatus) {
    super(
      'REPORT_INVALID_STATE',
      `Transition ${from} ke ${to} tidak diizinkan.`,
    );
  }
}

export class NotFoundError extends DomainError {
  /** Initializes the dependencies and starting state for not found error. */
  constructor(message = 'Data tidak ditemukan.') {
    super('RESOURCE_NOT_FOUND', message);
  }
}
