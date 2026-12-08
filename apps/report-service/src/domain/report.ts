import {
  DomainError,
  type PublicReportDto,
  type AdminReportDto,
  type AdminReportSummaryDto,
  type GeocodeStatus,
  type ReportPriority,
  type ReporterContact,
  type ReportStatus,
  ReportStatus as Status,
  type Role,
} from '@sipfas/shared-types';
import { ReportPolicy } from './report-policy.js';

export interface ReportSnapshot {
  duplicateOf?: { reportId: string; reportNumber: string; reason: string; linkedAt: string };
  escalation?: { reason: string; raisedBy: string; departmentId: string | null; raisedAt: string; resolvedAt: string | null; resolution: string | null };
  id: string;
  reportNumber: string;
  categoryId: string;
  description: string;
  address: string | null;
  locationDetail: string;
  geocodeStatus: GeocodeStatus;
  latitude: number;
  longitude: number;
  reporter: ReporterContact;
  mediaIds: string[];
  status: ReportStatus;
  priority: ReportPriority | null;
  departmentId: string | null;
  divisionId: string | null;
  assignedOfficerId: string | null;
  assignedAt: string | null;
  targetCompletionAt: string | null;
  instructionNote: string | null;
  completedAt: string | null;
  rejectionReason: string | null;
  isOverdue: boolean;
  createdAt: string;
  updatedAt: string;
  adminAttentionAt: string;
  lastPublicFollowUpAt: string | null;
}

export interface NewReportProps {
  id: string;
  reportNumber: string;
  categoryId: string;
  description: string;
  address: string | null;
  locationDetail: string;
  geocodeStatus?: GeocodeStatus;
  latitude: number;
  longitude: number;
  reporter: ReporterContact;
  mediaIds: string[];
  now: string;
}

export class Report {
  private constructor(private readonly props: ReportSnapshot) {}

  static create(input: NewReportProps): Report {
    return new Report({
      ...input,
      mediaIds: [...input.mediaIds],
      geocodeStatus: input.geocodeStatus ?? 'MANUAL',
      status: Status.WAITING_VERIFICATION,
      priority: null,
      departmentId: null,
      divisionId: null,
      assignedOfficerId: null,
      assignedAt: null,
      targetCompletionAt: null,
      instructionNote: null,
      completedAt: null,
      rejectionReason: null,
      isOverdue: false,
      createdAt: input.now,
      updatedAt: input.now,
      adminAttentionAt: input.now,
      lastPublicFollowUpAt: null,
    });
  }

  static rehydrate(snapshot: ReportSnapshot, asOf = new Date().toISOString()): Report {
    const active = !['SELESAI', 'DITOLAK'].includes(snapshot.status);
    const overdue = active && snapshot.targetCompletionAt !== null && Date.parse(snapshot.targetCompletionAt) < Date.parse(asOf);
    return new Report({ ...snapshot, isOverdue: overdue, mediaIds: [...snapshot.mediaIds] });
  }

  get id(): string {
    return this.props.id;
  }

  get reportNumber(): string {
    return this.props.reportNumber;
  }

  get status(): ReportStatus {
    return this.props.status;
  }

  get departmentId(): string | null {
    return this.props.departmentId;
  }

  get assignedOfficerId(): string | null {
    return this.props.assignedOfficerId;
  }

  /**
   * Menjaga perubahan status tetap melewati policy domain, bukan assignment string bebas dari controller.
   */
  transition(actorRole: Role, nextStatus: ReportStatus, now: string): void {
    new ReportPolicy().assertCanTransition(actorRole, this.props.status, nextStatus);
    this.props.status = nextStatus;
    this.props.updatedAt = now;
  }

  verify(actorRole: Role, categoryId: string, priority: ReportPriority, now: string): void {
    if (!categoryId.trim()) throw new DomainError('CATEGORY_REQUIRED', 'Kategori laporan wajib dipilih.');
    this.transition(actorRole, Status.VERIFIED, now);
    this.props.categoryId = categoryId.trim();
    this.props.priority = priority;
  }

  reject(actorRole: Role, reason: string, now: string): void {
    if (!reason.trim()) throw new DomainError('REJECTION_REASON_REQUIRED', 'Alasan penolakan wajib diisi.');
    this.transition(actorRole, Status.REJECTED, now);
    this.props.rejectionReason = reason.trim();
  }

  requestInformation(actorRole: Role, note: string, now: string): void {
    if (!note.trim()) throw new DomainError('VERIFICATION_NOTE_REQUIRED', 'Catatan informasi tambahan wajib diisi.');
    this.transition(actorRole, Status.WAITING_INFORMATION, now);
  }

  linkDuplicate(target: ReportSnapshot, reason: string, now: string): void {
    if (this.props.id === target.id || target.duplicateOf || target.status === 'DITOLAK') throw new DomainError('DUPLICATE_TARGET_INVALID', 'Pilih laporan utama yang valid dan bukan duplikat.');
    this.reject('ADMIN', reason, now);
    this.props.duplicateOf = { reportId: target.id, reportNumber: target.reportNumber, reason, linkedAt: now };
  }

  route(actorRole: Role, departmentId: string, divisionId: string | null, now: string): void {
    if (!departmentId.trim()) throw new DomainError('ROUTING_REQUIRED', 'Instansi tujuan wajib diisi.');
    if (!divisionId?.trim()) throw new DomainError('INVALID_TEAM', 'Bidang tujuan wajib diisi.');
    this.transition(actorRole, Status.ROUTED, now);
    this.props.departmentId = departmentId.trim();
    this.props.divisionId = divisionId.trim();
  }

  setPriority(actorRole: Role, priority: ReportPriority, now: string): void {
    new ReportPolicy().assertCanSetPriority(actorRole, this.props.status);
    this.props.priority = priority;
    this.props.updatedAt = now;
  }

  assign(actorRole: Role, officerId: string, targetCompletionAt: string, instructionNote: string | null, now: string): void {
    if (!officerId.trim()) throw new DomainError('ASSIGNMENT_REQUIRED', 'Petugas wajib dipilih.');
    if (!targetCompletionAt || !Number.isFinite(Date.parse(targetCompletionAt)) || Date.parse(targetCompletionAt) <= Date.parse(now)) {
      throw new DomainError('ASSIGNMENT_TARGET_INVALID', 'Target penyelesaian harus berada setelah waktu penugasan.');
    }
    new ReportPolicy().assertCanAssign(actorRole, this.props.status);
    if (this.props.status === Status.ROUTED) this.transition(actorRole, Status.SCHEDULED, now);
    this.props.assignedOfficerId = officerId.trim();
    this.props.assignedAt = now;
    this.props.targetCompletionAt = new Date(targetCompletionAt).toISOString();
    this.props.instructionNote = instructionNote?.trim() || null;
    this.props.updatedAt = now;
  }

  reassign(actorRole: Role, officerId: string, targetCompletionAt: string, instructionNote: string | null, now: string): void {
    if (!this.props.assignedOfficerId) {
      throw new DomainError('REASSIGNMENT_NOT_ALLOWED', 'Laporan belum memiliki assignment aktif.');
    }
    if (this.props.assignedOfficerId === officerId.trim()) {
      throw new DomainError('REASSIGNMENT_NOT_CHANGED', 'Petugas baru harus berbeda.');
    }
    this.assign(actorRole, officerId, targetCompletionAt, instructionNote, now);
  }

  startInspection(actorRole: Role, now: string): void {
    this.transition(actorRole, Status.FIELD_INSPECTION, now);
  }

  startHandling(actorRole: Role, now: string): void {
    this.transition(actorRole, Status.IN_PROGRESS, now);
  }

  submitWork(actorRole: Role, now: string): void {
    this.transition(actorRole, Status.WAITING_RESULT_VERIFICATION, now);
  }

  requestRepair(actorRole: Role, now: string): void {
    this.transition(actorRole, Status.NEEDS_CORRECTION, now);
  }

  approveWork(actorRole: Role, now: string): void {
    this.transition(actorRole, Status.COMPLETED, now);
    this.props.completedAt = now;
  }

  markAggregateCompleted(actorRole: Role, now: string): void {
    new ReportPolicy().assertCanCompleteAggregate(actorRole, this.props.status);
    this.transition(actorRole, Status.COMPLETED, now);
    this.props.completedAt = now;
  }

  markOverdue(isOverdue: boolean, now: string): void {
    this.props.isOverdue = isOverdue;
    this.props.updatedAt = now;
  }

  raiseEscalation(reason: string, actorId: string, departmentId: string | null, now: string): void {
    if (['SELESAI', 'DITOLAK'].includes(this.props.status) || this.props.escalation && !this.props.escalation.resolvedAt) throw new DomainError('STATE_TRANSITION_CONFLICT', 'Laporan tidak dapat dieskalasi pada kondisi saat ini.');
    this.props.escalation = { reason, raisedBy: actorId, departmentId, raisedAt: now, resolvedAt: null, resolution: null };
    this.props.updatedAt = now; this.props.adminAttentionAt = now;
  }

  resolveEscalation(resolution: string, now: string): void {
    if (!this.props.escalation || this.props.escalation.resolvedAt) throw new DomainError('STATE_TRANSITION_CONFLICT', 'Tidak ada eskalasi aktif untuk diselesaikan.');
    this.props.escalation = { ...this.props.escalation, resolvedAt: now, resolution };
    this.props.updatedAt = now; this.props.adminAttentionAt = now;
  }

  recordPublicFollowUp(now: string): void {
    this.props.lastPublicFollowUpAt = now;
    this.props.adminAttentionAt = now;
    this.props.updatedAt = now;
  }

  toPublicDto(): PublicReportDto {
    return {
      reportId: this.props.id,
      reportNumber: this.props.reportNumber,
      categoryId: this.props.categoryId,
      status: this.props.status,
      description: this.props.description,
      address: this.props.address,
      latitude: this.props.latitude,
      longitude: this.props.longitude,
      mediaCount: this.props.mediaIds.length,
      createdAt: this.props.createdAt,
      updatedAt: this.props.updatedAt,
      followUps: [],
      milestones: [],
      notifications: [],
      initialMedia: [],
      finalRepairMedia: [],
      exceptions: [],
      timeline: [],
      workDocumentation: [],
      feedback: null,
      feedbackEligibility: {
        allowed: false,
        reason: 'REPORT_NOT_COMPLETED',
      },
    };
  }

  toAdminSummaryDto(): AdminReportSummaryDto {
    return {
      reportId: this.props.id,
      reportNumber: this.props.reportNumber,
      categoryId: this.props.categoryId,
      status: this.props.status,
      priority: this.props.priority,
      departmentId: this.props.departmentId,
      divisionId: this.props.divisionId,
      assignedOfficerId: this.props.assignedOfficerId,
      isOverdue: this.props.isOverdue,
      address: this.props.address,
      latitude: this.props.latitude,
      longitude: this.props.longitude,
      createdAt: this.props.createdAt,
      updatedAt: this.props.updatedAt,
      adminAttentionAt: this.props.adminAttentionAt,
      lastPublicFollowUpAt: this.props.lastPublicFollowUpAt,
    };
  }

  toAdminDto(): AdminReportDto {
    return {
      ...this.toAdminSummaryDto(),
      description: this.props.description,
      address: this.props.address,
      locationDetail: this.props.locationDetail,
      latitude: this.props.latitude,
      longitude: this.props.longitude,
      reporter: { ...this.props.reporter },
      mediaIds: [...this.props.mediaIds],
      rejectionReason: this.props.rejectionReason,
      assignedAt: this.props.assignedAt,
      targetCompletionAt: this.props.targetCompletionAt,
      instructionNote: this.props.instructionNote,
      completedAt: this.props.completedAt,
      timeline: [],
      workSubmissions: [],
      publicFollowUps: [],
    };
  }

  toSnapshot(): ReportSnapshot {
    return {
      ...this.props,
      ...(this.props.escalation ? { escalation: { ...this.props.escalation } } : {}),
      ...(this.props.duplicateOf ? { duplicateOf: { ...this.props.duplicateOf } } : {}),
      reporter: { ...this.props.reporter },
      mediaIds: [...this.props.mediaIds],
    };
  }
}

export function assertReportInvariant(report: ReportSnapshot): void {
  if (report.mediaIds.length < 1 || report.mediaIds.length > 5) {
    throw new DomainError('REPORT_MEDIA_INVALID', 'Laporan harus memiliki 1 sampai 5 referensi media.');
  }
  if (report.latitude < -90 || report.latitude > 90 || report.longitude < -180 || report.longitude > 180) {
    throw new DomainError('LOCATION_INVALID', 'Koordinat laporan berada di luar rentang yang valid.');
  }
  if (report.status === Status.REJECTED && !report.rejectionReason?.trim()) {
    throw new DomainError('REJECTION_REASON_REQUIRED', 'Laporan yang ditolak harus memiliki alasan.');
  }
}
