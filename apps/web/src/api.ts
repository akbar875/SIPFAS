import type {
  GeocodeStatus,
  PublicFeedbackEligibilityDto,
  PublicFeedbackRating,
  PublicFeedbackSummaryDto,
  PublicReportFeedbackDto,
  PublicReportDto,
  PublicReportMediaDto,
  TrackingRecoveryChannel,
} from '@sipfas/shared-types';

export type PublicReport = PublicReportDto;
export type PublicReportMedia = PublicReportMediaDto;

export type PublicFollowUp = {
  followUpId: string;
  note: string;
  submittedAt: string
};
export type PublicTimelineEvent = {
  eventCode: string;
  title: string;
  description: string | null;
  occurredAt: string;
  sequenceNo: number;
  publicReason: string | null;
};
export type PublicWorkMedia = {
  mediaId: string;
  thumbnailUrl: string;
  viewUrl: string
};
export type PublicWorkReview = {
  status: 'PENDING' | 'REVISION_REQUESTED' | 'APPROVED';
  label: string;
  note: string | null;
  reviewedAt: string | null;
};
export type PublicWorkDocumentation = {
  version: number;
  submittedAt: string;
  resultNote: string | null;
  review: PublicWorkReview;
  media: {
    before: PublicWorkMedia[];
    process: PublicWorkMedia[];
    after: PublicWorkMedia[]
  };
};
export type PublicFollowUpReason =
  | 'NOT_HANDLED'
  | 'CONDITION_WORSENED'
  | 'DANGEROUS'
  | 'TRAFFIC_DISRUPTION'
  | 'FLOODING'
  | 'OTHER';
export type FollowUpEligibility = {
  allowed: boolean;
  cooldownHours: number;
  lastSubmittedAt: string | null;
  nextEligibleAt: string | null;
  serverNow: string;
  reason: 'COOLDOWN' | 'REPORT_TERMINAL' | null;
};

export type CreateReportInput = {
  categoryId: string;
  description: string;
  address: string;
  locationDetail: string;
  geocodeStatus: GeocodeStatus;
  latitude: number;
  longitude: number;
  reporter: {
    fullName: string;
    phone: string;
    email: string
  };
  mediaIds: string[];
};

type ApiError = { error?: { code?: string; message?: string } };
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
export interface PublicCatalog {
  categories: Array<{ id: string; name: string }>;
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
/** Returns public catalog. */
export function getPublicCatalog() {
  return request<PublicCatalog>('/public/catalog');
}

export class ApiRequestError extends Error {
  /**
   * Initializes the dependencies and starting state for API request error.
   */
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string | null,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/** Requests API data for the caller. */
async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body =
      (await response.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(
      body?.error?.message ?? 'Permintaan tidak dapat diproses.',
      response.status,
      body?.error?.code ?? null,
    );
  }
  return response.json() as Promise<T>;
}

/** Creates public report. */
export function createPublicReport(input: CreateReportInput) {
  return request<{
    report: PublicReport;
    eventId: string;
    trackingTicket: string
  }>(
    '/public/reports',
    {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({
        categoryId: input.categoryId,
        description: input.description,
        reporter: input.reporter,
        mediaIds: input.mediaIds,
        location: {
          latitude: input.latitude,
          longitude: input.longitude,
          fullAddress: input.address,
          locationDetail: input.locationDetail,
          geocodeStatus: input.geocodeStatus,
        },
      }),
    },
  );
}

/** Uploads public media. */
export async function uploadPublicMedia(file: File) {
  if (
    window.location.origin === 'https://sipfas.vercel.app' &&
    apiBaseUrl === '/api/v1' &&
    file.size <= 4_400_000
  ) {
    const body = new FormData();
    body.set('file', file);
    return request<{ mediaId: string }>('/public/media/relay', {
      method: 'POST',
      body,
    });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000)
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + 0x8000)
    );
  return request<{ mediaId: string }>('/public/media', {
    method: 'POST',
    body: JSON.stringify({
      purpose: 'REPORT_INITIAL',
      mimeType: file.type,
      fileName: file.name,
      bytesBase64: btoa(binary),
    }),
  });
}

/** Uploads public feedback photo. */
export async function uploadPublicFeedbackPhoto(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000)
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + 0x8000)
    );
  return request<{
    mediaId: string
  }>('/public/tracking/media/feedback-photo', {
    method: 'POST',
    body: JSON.stringify({
      mimeType: file.type,
      fileName: file.name,
      bytesBase64: btoa(binary),
    }),
  });
}

/** Verifies tracking ticket. */
export function verifyTrackingTicket(trackingTicket: string) {
  return request<{
    report: PublicReport
  }>('/public/tracking/sessions', {
    method: 'POST',
    body: JSON.stringify({ trackingTicket }),
  });
}

/** Starts tracking recovery. */
export function startTrackingRecovery(input: {
  channel: TrackingRecoveryChannel;
  contact: string;
}) {
  return request<{ data: { challengeId: string; message: string } }>(
    '/public/tracking/recovery/challenges',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export type TrackingRecoveryCandidate = {
  selectionId: string;
  reportNumber: string;
  categoryId: string;
  createdAt: string;
  status: string;
};

/** Starts tracking recovery link. */
export function startTrackingRecoveryLink(input: {
  channel: TrackingRecoveryChannel;
  contact: string;
}) {
  return request<{ data: { challengeId: string; message: string } }>(
    '/public/tracking/recovery/links',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

/** Opens tracking report by contact. */
export function openTrackingReportByContact(input: {
  channel: TrackingRecoveryChannel;
  contact: string;
  reportNumber?: string;
}) {
  return request<{
    data: {
      report?: PublicReport;
      candidates?: TrackingRecoveryCandidate[]
    }
  }>(
    '/public/tracking/recovery/contact-access',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

/** Consumes tracking recovery link. */
export function consumeTrackingRecoveryLink(
  challengeId: string,
  token: string,
) {
  return request<{
    data: {
      trackingTicket?: string;
      report?: PublicReport;
      recoveryGrantId?: string;
      candidates?: TrackingRecoveryCandidate[];
    };
  }>(`/public/tracking/recovery/links/${encodeURIComponent(
    challengeId,
  )}/consume`, {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

/** Verifies tracking recovery. */
export function verifyTrackingRecovery(
  challengeId: string,
  code: string,
) {
  return request<{
    data: {
      trackingTicket?: string;
      report?: PublicReport;
      recoveryGrantId?: string;
      candidates?: Array<{
        selectionId: string;
        reportNumber: string;
        categoryId: string;
        createdAt: string;
        status: string;
      }>;
    };
  }>(`/public/tracking/recovery/challenges/${encodeURIComponent(
    challengeId,
  )}/verify`, {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

/** Selects tracking recovery. */
export function selectTrackingRecovery(
  recoveryGrantId: string,
  selectionId: string,
) {
  return request<{
    data: { trackingTicket: string; report: PublicReport }
  }>(
    '/public/tracking/recovery/selections',
    {
      method: 'POST',
      body: JSON.stringify({ recoveryGrantId, selectionId }),
    },
  );
}

/** Returns tracking report. */
export function getTrackingReport() {
  return request<{ report: PublicReport }>(
    '/public/tracking/report',
  );
}

/** Returns follow up eligibility. */
export function getFollowUpEligibility() {
  return request<{ data: FollowUpEligibility }>(
    '/public/tracking/follow-up-eligibility',
  );
}

/** Returns public feedback eligibility. */
export function getPublicFeedbackEligibility() {
  return request<{ data: PublicFeedbackEligibilityDto }>(
    '/public/tracking/feedback',
  );
}

/** Submits public feedback. */
export function submitPublicFeedback(input: {
  rating: PublicFeedbackRating;
  comment: string | null;
  allowPublicDisplay: boolean;
  photoMediaId?: string | null;
}) {
  return request<{
    data: PublicReportFeedbackDto
  }>('/public/tracking/feedback', {
    method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify(input),
  });
}

/** Returns public feedback summary. */
export function getPublicFeedbackSummary() {
  return request<{
    data: PublicFeedbackSummaryDto
  }>('/public/feedback/summary', {
    cache: 'no-store',
  });
}

/** Submits public follow up. */
export function submitPublicFollowUp(
  input: { reason: PublicFollowUpReason; note: string },
) {
  return request<{
    data: {
      followUpId: string;
      submittedAt: string;
      nextEligibleAt: string
    }
  }>(
    '/public/tracking/follow-ups',
    {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify(input),
    },
  );
}
