import type {
  AdminDashboardDto,
  AdminReportDto,
  AdminReportSummaryDto,
  AdminRecapDto,
  InternalRole,
  InternalNotificationDto,
  ReportPriority,
  OfficerTaskDetailDto,
  SupervisorReportDetailDto,
  WorkEvidencePhase,
  SupervisorAuditActivitiesResponse,
  AdminFeedbackListItemDto,
  AdminFeedbackSummaryDto,
  PublicFeedbackModerationStatus,
  PublicFeedbackRating,
  CrewRecommendationResponseDto,
  DynamicWorkstreamDto,
  FieldResourceDto,
} from '@sipfas/shared-types';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export interface AdminSession {
  userId: string;
  role: InternalRole;
  scope: string | null;
}

export interface AdminReportsResponse {
  items: AdminReportSummaryDto[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WorkflowOptions {
  departments: Array<{
    id: string;
    name: string;
    teams: Array<{ id: string; name: string }>;
  }>;
  officers: Array<{
    departmentId: string;
    items: Array<{ id: string; label: string }>;
  }>;
}

/** Returns workflow options. */
export function getWorkflowOptions() {
  return request<WorkflowOptions>('/admin/workflow/options');
}

export interface AuditLogResponse {
  items: Array<{
    eventId: string;
    time: string;
    action: string;
    resourceType: string;
    resourceId: string;
    actor: string;
    result: string;
    requestId: string;
  }>;
}

export interface InternalMapFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: [number, number] };
    properties: {
      reportId: string;
      reportNumber: string;
      categoryId: string;
      status: string;
      priority: ReportPriority | null;
      isOverdue: boolean;
      departmentId: string | null;
      updatedAt: string;
    };
  }>;
  truncated: boolean;
}

export interface InternalMapViewport {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
}

export interface InternalMapFilters {
  status?: string;
  priority?: ReportPriority;
  departmentId?: string;
  categoryId?: string;
  overdue?: boolean;
}

interface ApiErrorResponse {
  error?: { code?: string; message?: string };
}

export class ApiClientError extends Error {
  /**
   * Initializes the dependencies and starting state for API client error.
   */
  constructor(
    message: string,
    public readonly code: string | null,
    public readonly status: number,
  ) {
    super(message);
  }
}

/** Requests API client data for the caller. */
async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  const externalSignal = init?.signal;
  /** Forwards a cancellation from the caller to the request. */
  const abortFromCaller = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener(
      'abort',
      abortFromCaller,
      { once: true },
    );
  }
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    8000,
  );
  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
    if (!response.ok) {
      const body = (await response
        .json()
        .catch(() => null)) as ApiErrorResponse | null;
      throw new ApiClientError(
        body?.error?.message ?? 'Permintaan tidak dapat diproses.',
        body?.error?.code ?? null,
        response.status,
      );
    }
    return response.json() as Promise<T>;
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', abortFromCaller);
  }
}

/** Sends the administrator’s credentials to the session endpoint. */
export function loginAdmin(
  email: string,
  password: string,
  otp?: string,
) {
  return request<{
    userId: string;
    role: InternalRole;
    expiresAt: string
  }>(
    '/admin/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(
        {
          email,
          password,
          ...(otp ? { otp } : {}),
        },
      ),
    },
  );
}

/** Returns admin session. */
export function getAdminSession() {
  return request<AdminSession>('/admin/auth/me');
}

/** Asks the API to end the current administrator session. */
export function logoutAdmin() {
  return request<{ status: 'ok' }>(
    '/admin/auth/logout',
    { method: 'POST' },
  );
}

/** Returns admin dashboard. */
export function getAdminDashboard() {
  return request<AdminDashboardDto>('/admin/dashboard');
}

/** Returns admin feedback summary. */
export function getAdminFeedbackSummary() {
  return request<{ data: AdminFeedbackSummaryDto }>(
    '/internal/admin/feedback/summary',
  );
}

export interface AdminFeedbackListQuery {
  page: number;
  pageSize: 20 | 50 | 100;
  from?: string;
  to?: string;
  rating?: PublicFeedbackRating;
  moderationStatus?: PublicFeedbackModerationStatus;
  reportNumber?: string;
  categoryId?: string;
}

export interface AdminFeedbackPage {
  items: AdminFeedbackListItemDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Returns admin feedback. */
export function getAdminFeedback(query: AdminFeedbackListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  });
  for (const [key, value] of Object.entries(query)) {
    if (
      key === 'page' || key === 'pageSize' || value === undefined ||
        value === ''
    )
      continue;
    params.set(key, String(value));
  }
  return request<AdminFeedbackPage>(
    `/internal/admin/feedback?${params.toString()}`,
  );
}

/** Moderates admin feedback. */
export function moderateAdminFeedback(
  feedbackId: string,
  decision: 'PUBLISH' | 'HIDE',
  reason: string | null = null,
) {
  return request<AdminFeedbackListItemDto>(
    `/internal/admin/feedback/${encodeURIComponent(feedbackId)}/moderation`,
    {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    },
  );
}

/** Returns admin notifications. */
export function getAdminNotifications() {
  return request<{ items: InternalNotificationDto[] }>(
    '/admin/notifications',
  );
}

/** Returns admin notification count. */
export function getAdminNotificationCount() {
  return request<{ count: number }>(
    '/admin/notifications/unread-count',
  );
}

/** Marks admin notification read. */
export function markAdminNotificationRead(notificationId: string) {
  return request<{ status: 'ok' }>(
    `/admin/notifications/${encodeURIComponent(
      notificationId,
    )}/read`,
    { method: 'POST' },
  );
}

/** Marks all admin notifications read. */
export function markAllAdminNotificationsRead() {
  return request<{ status: 'ok' }>('/admin/notifications/read-all', {
    method: 'POST',
  });
}

/** Returns supervisor dashboard. */
export function getSupervisorDashboard() {
  return request<AdminDashboardDto>('/supervisor/dashboard');
}

/** Returns officer dashboard. */
export function getOfficerDashboard() {
  return request<AdminDashboardDto>('/officer/dashboard');
}

/** Returns incoming reports. */
export function getIncomingReports(search = '') {
  const query = new URLSearchParams({
    page: '1',
    pageSize: '20',
  });
  if (search.trim()) query.set('search', search.trim());
  return request<AdminReportsResponse>(
    `/admin/reports/incoming?${query.toString()}`,
  );
}

/** Returns admin reports. */
export function getAdminReports(search = '') {
  const query = new URLSearchParams({
    page: '1',
    pageSize: '20',
  });
  if (search.trim()) query.set('search', search.trim());
  return request<AdminReportsResponse>(
    `/admin/reports?${query.toString()}`,
  );
}

/** Returns supervisor reports. */
export function getSupervisorReports(search = '') {
  const query = new URLSearchParams({
    page: '1',
    pageSize: '20',
  });
  if (search.trim()) query.set('search', search.trim());
  return request<AdminReportsResponse>(
    `/supervisor/reports?${query.toString()}`,
  );
}

/** Returns officer tasks. */
export function getOfficerTasks(search = '') {
  const query = new URLSearchParams({
    page: '1',
    pageSize: '20',
  });
  if (search.trim()) query.set('search', search.trim());
  return request<AdminReportsResponse>(
    `/officer/tasks?${query.toString()}`,
  );
}

/** Returns admin report. */
export function getAdminReport(reportId: string) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}`,
  );
}

/** Returns internal report. */
export function getInternalReport(
  reportId: string,
  role: InternalRole,
): Promise<
  AdminReportDto | OfficerTaskDetailDto | SupervisorReportDetailDto
> {
  if (role === 'SUPERVISOR')
    return request<AdminReportDto>(
      `/supervisor/reports/${encodeURIComponent(reportId)}`,
    );
  if (role === 'OFFICER')
    return request<AdminReportDto>(
      `/officer/tasks/${encodeURIComponent(reportId)}`,
    );
  return getAdminReport(reportId);
}

/** Verifies report. */
export function verifyReport(
  reportId: string,
  categoryId: string,
  priority: ReportPriority,
  note: string,
) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}/verify`,
    {
      method: 'POST',
      body: JSON.stringify({
        categoryId,
        priority,
        note,
      }),
    },
  );
}

/** Requests report information. */
export function requestReportInformation(
  reportId: string,
  note: string,
) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}/request-info`,
    { method: 'POST', body: JSON.stringify({ note }) },
  );
}

/** Rejects report. */
export function rejectReport(
  reportId: string,
  reason: string,
) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}/reject`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
  );
}

/** Routes report. */
export function routeReport(
  reportId: string,
  departmentId: string,
  divisionId?: string,
) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}/routing`,
    {
      method: 'PUT',
      body: JSON.stringify({ departmentId, divisionId }),
    },
  );
}

/** Routes multi agency. */
export function routeMultiAgency(
  reportId: string,
  agencies: Array<{
    agencyId: string;
    agencyName: string;
    divisionId: string
  }>,
) {
  return request<DynamicWorkstreamDto[]>(
    `/admin/reports/${encodeURIComponent(reportId)}/multi-routing`,
    {
      method: 'PUT',
      headers: {
        'Idempotency-Key': mutationKey('multi-routing'),
      },
      body: JSON.stringify({ agencies }),
    },
  );
}

/** Returns dynamic workstreams. */
export function getDynamicWorkstreams(reportId: string) {
  return request<{ items: DynamicWorkstreamDto[] }>(
    `/internal/reports/${encodeURIComponent(reportId)}/workstreams`,
  );
}

/** Returns inspection candidates. */
export function getInspectionCandidates(workstreamId: string) {
  return request<{ items: FieldResourceDto[] }>(
    `/internal/supervisor/workstreams/${
      encodeURIComponent(workstreamId)
    }/inspection-candidates`,
  );
}

/** Assigns inspection resources. */
export function assignInspectionResources(
  workstreamId: string,
  resourceIds: string[],
) {
  return request<DynamicWorkstreamDto>(
    `/internal/supervisor/workstreams/${
      encodeURIComponent(workstreamId)
    }/inspection-assignments`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('inspection-assignment'),
      },
      body: JSON.stringify({ resourceIds }),
    },
  );
}

/** Starts dynamic inspection. */
export function startDynamicInspection(workstreamId: string) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/workstreams/${encodeURIComponent(
      workstreamId,
    )}/inspection/start`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('dynamic-inspection-start'),
      },
    },
  );
}

/** Submits field assessment. */
export function submitFieldAssessment(
  workstreamId: string,
  input: {
    requiredHeadcount: number;
    estimatedDurationMinutes: number;
    workZone: string | null;
    equipmentNote: string | null;
    requiredSkills: Array<{
      skillId: string;
      minimumLevel: 'QUALIFIED' | 'EXPERT';
      requiredCount: number;
      required: boolean;
    }>;
  },
) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/workstreams/${encodeURIComponent(
      workstreamId,
    )}/inspection/assessment`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('field-assessment'),
      },
      body: JSON.stringify(input),
    },
  );
}

/** Returns crew recommendations. */
export function getCrewRecommendations(workstreamId: string) {
  return request<CrewRecommendationResponseDto>(
    `/internal/supervisor/workstreams/${encodeURIComponent(
      workstreamId,
    )}/crew-recommendations`,
  );
}

/** Forms dynamic crew. */
export function formDynamicCrew(
  workstreamId: string,
  resourceIds: string[],
  picResourceId: string,
  instructionNote: string,
  underStaffingReason: string | null = null,
) {
  return request<DynamicWorkstreamDto>(
    `/internal/supervisor/workstreams/${encodeURIComponent(
      workstreamId,
    )}/repair-crews`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('repair-crew'),
      },
      body: JSON.stringify({
        resourceIds,
        picResourceId,
        instructionNote,
        underStaffingReason,
      }),
    },
  );
}

/** Acknowledges dynamic crew. */
export function acknowledgeDynamicCrew(crewId: string) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/repair-crews/${encodeURIComponent(crewId)}/acknowledge`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('crew-acknowledge'),
      },
    },
  );
}

/** Starts dynamic participation. */
export function startDynamicParticipation(crewId: string) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/repair-crews/${
      encodeURIComponent(crewId)
    }/participation/start`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('crew-participation'),
      },
    },
  );
}

/** Starts dynamic work. */
export function startDynamicWork(workstreamId: string) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/workstreams/${encodeURIComponent(
      workstreamId,
    )}/work/start`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('dynamic-work-start'),
      },
    },
  );
}

/** Updates dynamic process slot. */
export function updateDynamicProcessSlot(
  workstreamId: string,
  slot: 1 | 2 | 3,
  mediaIds: string[],
) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/workstreams/${
      encodeURIComponent(workstreamId)
    }/work/process-slots/${
      slot
    }`,
    {
      method: 'PUT',
      headers: {
        'Idempotency-Key': mutationKey(`process-slot-${slot}`),
      },
      body: JSON.stringify({ mediaIds }),
    },
  );
}

/** Completes dynamic work. */
export function completeDynamicWork(
  workstreamId: string,
  lateReason: string | null = null,
) {
  return request<DynamicWorkstreamDto>(
    `/internal/officer/workstreams/${encodeURIComponent(
      workstreamId,
    )}/work/complete`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('dynamic-work-complete'),
      },
      body: JSON.stringify({ lateReason }),
    },
  );
}

/** Resolves review dynamic work for API client. */
export function reviewDynamicWork(
  workstreamId: string,
  decision: 'APPROVE' | 'REQUEST_REPAIR',
  note: string | null,
) {
  return request<DynamicWorkstreamDto>(
    `/internal/supervisor/workstreams/${encodeURIComponent(
      workstreamId,
    )}/review`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('dynamic-review'),
      },
      body: JSON.stringify({ decision, note }),
    },
  );
}

/** Sets report priority. */
export function setReportPriority(
  reportId: string,
  priority: ReportPriority,
) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}/priority`,
    {
      method: 'PUT',
      body: JSON.stringify({ priority }),
    },
  );
}

/** Assigns report. */
export function assignReport(
  reportId: string,
  officerId: string,
  targetCompletionAt: string,
  instructionNote: string,
) {
  return request<AdminReportDto>(
    `/admin/reports/${encodeURIComponent(reportId)}/assign`,
    {
      method: 'POST',
      body: JSON.stringify(
        {
          officerId,
          targetCompletionAt,
          instructionNote,
        },
      ),
    },
  );
}

/** Builds the key used to identify this API mutation. */
function mutationKey(action: string): string {
  return `${action}-${crypto.randomUUID()}`;
}

/** Starts inspection. */
export function startInspection(reportId: string) {
  return request<OfficerTaskDetailDto>(
    `/officer/tasks/${encodeURIComponent(reportId)}/start-inspection`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('inspection'),
      },
    },
  );
}

/** Starts handling. */
export function startHandling(reportId: string) {
  return request<OfficerTaskDetailDto>(
    `/officer/tasks/${encodeURIComponent(reportId)}/start-handling`,
    {
      method: 'POST',
      headers: { 'Idempotency-Key': mutationKey('handling') },
    },
  );
}

/** Uploads work media. */
export async function uploadWorkMedia(
  file: File,
  phase: WorkEvidencePhase,
) {
  const purpose =
    phase === 'BEFORE'
      ? 'WORK_BEFORE'
      : phase === 'PROCESS'
        ? 'WORK_PROGRESS'
        : 'WORK_AFTER';
  return request<{ mediaId: string }>('/internal/media', {
    method: 'POST',
    body: JSON.stringify({
      purpose,
      mimeType: file.type,
      fileName: file.name,
      bytesBase64: await fileBase64(file),
    }),
  });
}

/** Returns internal media. */
export function getInternalMedia(
  reportId: string,
  mediaId: string,
) {
  return request<{ mimeType: string; bytesBase64: string }>(
    `/internal/media/reports/${
      encodeURIComponent(reportId)
    }/media/${
      encodeURIComponent(mediaId)
    }`,
  );
}

/** Submits work result. */
export function submitWorkResult(
  reportId: string,
  resultNote: string,
  media: Array<{
    mediaId: string;
    phase: WorkEvidencePhase;
    sortOrder: number
  }>,
) {
  return request<OfficerTaskDetailDto>(
    `/officer/tasks/${encodeURIComponent(reportId)}/work-submissions`,
    {
      method: 'POST',
      headers: {
        'Idempotency-Key': mutationKey('submission'),
      },
      body: JSON.stringify({ resultNote, media }),
    },
  );
}

/** Resolves review work result for API client. */
export function reviewWorkResult(
  submissionId: string,
  decision: 'APPROVE' | 'REQUEST_REPAIR',
  note: string,
) {
  return request<SupervisorReportDetailDto>(
    `/supervisor/work-submissions/${encodeURIComponent(
      submissionId,
    )}/reviews`,
    {
      method: 'POST',
      headers: { 'Idempotency-Key': mutationKey('review') },
      body: JSON.stringify({ decision, note }),
    },
  );
}

/** Encodes the selected file as Base64 for transmission to the API. */
function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // Reject the upload preparation if the browser cannot read the file.
    reader.onerror = () => reject(
      new Error('File tidak dapat dibaca.'),
    );
    // Remove the data URL prefix before sending the Base64 content to the
    // API.
    reader.onload = () => resolve(
      String(reader.result).split(',')[1] ?? '',
    );
    reader.readAsDataURL(file);
  });
}

/** Returns audit log. */
export function getAuditLog() {
  return request<AuditLogResponse>('/admin/audit-log');
}

export interface SupervisorAuditActivitiesQuery {
  page: number;
  pageSize: 20 | 50 | 100;
  from?: string;
  to?: string;
  reportNumber?: string;
  eventCode?: string;
  actorRole?: string;
  result?: 'BERHASIL' | 'DITOLAK' | 'GAGAL';
}

/** Builds supervisor audit query. */
export function buildSupervisorAuditQuery(
  query: SupervisorAuditActivitiesQuery,
): string {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  });
  for (const [key, value] of Object.entries(query)) {
    if (
      key === 'page' || key === 'pageSize' || value === undefined ||
        value === ''
    )
      continue;
    params.set(key, String(value));
  }
  return params.toString();
}

/** Returns supervisor audit activities. */
export function getSupervisorAuditActivities(
  query: SupervisorAuditActivitiesQuery,
  signal?: AbortSignal,
) {
  return request<SupervisorAuditActivitiesResponse>(
    `/internal/supervisor/audit-activities?${buildSupervisorAuditQuery(query)}`,
    signal ? { signal } : undefined,
  );
}

/** Returns admin recap. */
export function getAdminRecap(role: InternalRole) {
  return request<AdminRecapDto>(
    role === 'SUPERVISOR' ? '/supervisor/recap' : '/admin/recap',
  );
}

export interface CatalogData {
  departments: Array<{
    id: string;
    name: string;
    teams: Array<{ id: string; name: string }>;
  }>;
  categories: Array<{
    id: string;
    name: string;
    departmentId: string;
    active: boolean;
  }>;
  allowCustomCategories: boolean;
  pilot: null | {
    name: string;
    west: number;
    south: number;
    east: number;
    north: number;
    categoryIds: string[];
  };
}
export interface ProfileData {
  value: { displayName: string; phone: string };
  version: number;
  account: {
    userId: string;
    email: string;
    role: InternalRole;
    scope: string | null;
    active: boolean;
  };
}
export interface SecurityEntry {
  id: string;
  kind: 'FINDING' | 'INCIDENT' | 'GATE';
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'IN_PROGRESS' | 'VERIFIED' | 'CLOSED';
  owner: string;
  evidence: string;
  expiresAt: string | null;
  updatedAt: string;
}
export interface SecurityData {
  value: { entries: SecurityEntry[] };
  version: number;
  gates: Array<{ id: string; passed: boolean }>;
  runtime: {
    database: boolean;
    storage: boolean;
    environment: string
  };
  releaseReady: boolean;
  canManage: boolean;
}
/** Returns catalog. */
export function getCatalog() {
  return request<{ value: CatalogData; version: number }>(
    '/admin/master',
  );
}
/** Saves catalog. */
export function saveCatalog(
  value: CatalogData,
  version: number,
) {
  return request<{
    value: CatalogData;
    version: number
  }>('/admin/master', {
    method: 'PUT',
    body: JSON.stringify({ value, version }),
  });
}
/** Returns profile. */
export function getProfile() {
  return request<ProfileData>('/internal/profile');
}
/** Saves profile. */
export function saveProfile(
  value: ProfileData['value'],
  version: number,
) {
  return request('/internal/profile', {
    method: 'PUT',
    body: JSON.stringify({ ...value, version }),
  });
}
/** Returns security. */
export function getSecurity() {
  return request<SecurityData>('/admin/security');
}
/** Returns security sessions. */
export function getSecuritySessions() {
  return request<{
    items: Array<{
      userId: string;
      role: string;
      expiresAt: string
    }>;
  }>('/admin/security/sessions');
}
/** Revokes security sessions. */
export function revokeSecuritySessions(userId: string) {
  return request<{ revoked: number }>(
    `/admin/security/sessions/${encodeURIComponent(userId)}/revoke`,
    { method: 'POST' },
  );
}
/** Saves security. */
export function saveSecurity(
  entry: Omit<SecurityEntry, 'updatedAt'>,
  version: number,
) {
  return request(`/admin/security/${encodeURIComponent(entry.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ ...entry, version }),
  });
}
/** Returns performance. */
export function getPerformance() {
  return request<{
    generatedAt: string;
    items: Array<{
      officerId: string;
      assigned: number;
      active: number;
      completed: number;
      overdue: number;
      onTimePercent: number | null;
    }>;
  }>('/internal/performance');
}
export interface ServiceOperationsData {
  capacity: null | {
    weeklyUnits: number;
    reserveP3: number;
    reserveP4: number;
    surgeUnits: number;
    surgeUntil: string | null;
    approvalReference: string;
  };
  plans: Array<{
    id: string;
    title: string;
    reportIds: string[];
    targetDate: string;
    ownerUserId: string;
    status: 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
    evidence: string;
  }>;
}
export interface ServiceOperationsResponse {
  week: string;
  canApproveSurge: boolean;
  items: Array<{
    department: { id: string; name: string };
    value: ServiceOperationsData;
    version: number;
    usage: Array<{ priority: ReportPriority; units: number }>;
    officers: Array<{ id: string; label: string }>;
  }>;
}
/** Returns service operations. */
export function getServiceOperations() {
  return request<ServiceOperationsResponse>(
    '/internal/service-operations',
  );
}
/** Saves service operations. */
export function saveServiceOperations(
  agencyId: string,
  value: ServiceOperationsData,
  version: number,
) {
  return request(`/internal/service-operations/${
    encodeURIComponent(agencyId)
  }`, {
    method: 'PUT',
    body: JSON.stringify({ value, version }),
  });
}
/** Returns recap range. */
export function getRecapRange(from: string, to: string) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  return request<AdminRecapDto>(`/internal/recap?${params}`);
}
/** Returns report queue. */
export function getReportQueue(
  page: number,
  search: string,
  filter: string,
  focus?: string,
) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: '20',
    search,
    filter,
  });
  if (focus) params.set('focus', focus);
  return request<AdminReportsResponse>(
    `/internal/reports?${params}`,
  );
}
export interface EscalationData {
  escalation: null | {
    reason: string;
    raisedBy: string;
    departmentId: string | null;
    raisedAt: string;
    resolvedAt: string | null;
    resolution: string | null;
  };
  canResolve: boolean;
}
/** Returns escalation. */
export function getEscalation(reportId: string) {
  return request<EscalationData>(
    `/internal/reports/${encodeURIComponent(reportId)}/escalation`,
  );
}
/** Links duplicate. */
export function linkDuplicate(
  reportId: string,
  targetReportId: string,
  reason: string,
) {
  return request(`/admin/reports/${encodeURIComponent(reportId)}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ targetReportId, reason }),
  });
}
/** Changes escalation. */
export function changeEscalation(
  reportId: string,
  note: string,
  resolve: boolean,
) {
  return request(
    `/internal/reports/${
      encodeURIComponent(reportId)
    }/escalation${
      resolve ? '/resolve' : ''
    }`,
    { method: 'POST', body: JSON.stringify({ note }) },
  );
}

/** Returns internal map reports. */
export function getInternalMapReports(
  role: InternalRole,
  viewport: InternalMapViewport,
  filters: InternalMapFilters = {},
  signal?: AbortSignal,
) {
  const path =
    role === 'ADMIN'
      ? '/admin/map/reports'
      : role === 'SUPERVISOR'
        ? '/supervisor/map/reports'
        : '/officer/map/tasks';
  const query = new URLSearchParams({
    west: viewport.west.toFixed(6),
    south: viewport.south.toFixed(6),
    east: viewport.east.toFixed(6),
    north: viewport.north.toFixed(6),
    zoom: viewport.zoom.toFixed(2),
  });
  for (const [key, value] of Object.entries(filters)) {
    if (
      value !== undefined && value !== ''
    ) query.set(key, String(value));
  }
  return request<InternalMapFeatureCollection>(
    `${path}?${query.toString()}`,
    signal ? { signal } : undefined,
  );
}
