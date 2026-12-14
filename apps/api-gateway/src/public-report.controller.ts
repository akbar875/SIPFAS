import {
  Body,
  Controller,
  Headers,
  Post,
  Req,
} from '@nestjs/common';
import {
  GeocodeStatus,
  type CreateReportCommand,
  type ActorContext,
  type ReportLocationInput,
  type GeocodeStatus as GeocodeStatusValue,
} from '@sipfas/shared-types';
import {
  DomainError,
  Role,
  ValidationError,
} from '@sipfas/shared-types';
import {
  CreateReportService,
  type CreateReportResponse,
} from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  IssueTrackingTicketService,
} from '@sipfas/tracking-service';
import {
  ValidateAndStoreMediaService,
} from '@sipfas/media-service';
import {
  ReportCreatedNotificationConsumer,
  type ReportCreatedNotificationData,
} from '@sipfas/notification-service';
import type { Request } from 'express';
import type { RequestWithId } from './request-id.middleware.js';
import {
  requestClientKey,
  SerializedAsyncLock,
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';
import { WorkflowDirectory } from './workflow-directory.js';

const publicReportCreationLock = new SerializedAsyncLock();
const publicReportLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);

/**
 * Checks whether the input is a non-null object that can be read by key.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null &&
    !Array.isArray(value);
}

/** Validates a required string value. */
function requiredString(
  value: unknown,
  field: string,
): string {
  if (typeof value !== 'string' || !value.trim())
    throw new ValidationError(`${field} wajib diisi.`);
  return value.trim();
}

/** Validates strict keys input used by public report. */
function strictKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  label: string,
): void {
  const unknown = Object.keys(value).find(
    (key) => !allowed.includes(key),
  );
  if (unknown) throw new ValidationError(
    `${label}.${unknown} tidak dikenali.`,
  );
}

/** Validates a required finite number value. */
function requiredFiniteNumber(
  value: unknown,
  field: string,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new ValidationError(`${field} harus berupa angka valid.`);
  return value;
}

/** Parses create report command. */
function parseCreateReportCommand(
  body: unknown,
  idempotencyKey: string | undefined,
): CreateReportCommand {
  if (!isRecord(body)) throw new ValidationError(
    'Body request harus berupa object.',
  );
  strictKeys(
    body,
    [
      'categoryId',
      'description',
      'reporter',
      'mediaIds',
      'location',
    ],
    'body',
  );
  const reporter = body.reporter;
  if (!isRecord(reporter)) throw new ValidationError(
    'Data pelapor wajib diisi.',
  );
  strictKeys(
    reporter,
    ['fullName', 'phone', 'email'],
    'reporter',
  );
  const location = body.location;
  if (!isRecord(location)) throw new ValidationError(
    'Lokasi laporan wajib diisi.',
  );
  strictKeys(
    location,
    [
      'latitude',
      'longitude',
      'fullAddress',
      'locationDetail',
      'geocodeStatus',
    ],
    'location',
  );
  const mediaIds = body.mediaIds;
  if (
    !Array.isArray(mediaIds) ||
    !mediaIds.every(
      (mediaId): mediaId is string => typeof mediaId === 'string',
    )
  ) {
    throw new ValidationError(
      'Referensi media wajib berupa daftar string.',
    );
  }
  if (!idempotencyKey?.trim()) throw new ValidationError(
    'Header Idempotency-Key wajib diisi.',
  );

  const normalizedLocation: ReportLocationInput = {
    latitude: requiredFiniteNumber(
      location.latitude,
      'location.latitude',
    ),
    longitude: requiredFiniteNumber(
      location.longitude,
      'location.longitude',
    ),
    fullAddress: requiredString(
      location.fullAddress,
      'location.fullAddress',
    ),
    locationDetail: requiredString(
      location.locationDetail,
      'location.locationDetail',
    ),
    ...(location.geocodeStatus === undefined
      ? {}
      : {
        geocodeStatus: parseGeocodeStatus(location.geocodeStatus),
      }),
  };

  return {
    idempotencyKey: idempotencyKey.trim(),
    categoryId: requiredString(body.categoryId, 'categoryId'),
    description: requiredString(body.description, 'description'),
    address: normalizedLocation.fullAddress,
    latitude: normalizedLocation.latitude,
    longitude: normalizedLocation.longitude,
    location: normalizedLocation,
    reporter: {
      fullName: requiredString(
        reporter.fullName,
        'reporter.fullName',
      ),
      phone: requiredString(reporter.phone, 'reporter.phone'),
      email: requiredString(reporter.email, 'reporter.email'),
    },
    mediaIds,
  };
}

/** Parses geocode status. */
function parseGeocodeStatus(value: unknown): GeocodeStatusValue {
  if (
    !Object.values(GeocodeStatus).includes(
      value as GeocodeStatusValue,
    )
  ) {
    throw new ValidationError('location.geocodeStatus tidak valid.');
  }
  return value as GeocodeStatusValue;
}

/** Builds the actor context used by the public reporting flow. */
function publicActor(request: Request): ActorContext {
  const requestId = (request as RequestWithId).requestId ??
    'req_missing';
  return {
    authenticated: false,
    subject: null,
    role: Role.PUBLIC,
    scope: null,
    requestId,
  };
}

@Controller('public/reports')
export class PublicReportController {
  /** Provides the services used by the public report endpoints. */
  constructor(
    private readonly createReport: CreateReportService,
    private readonly issueTrackingTicket: IssueTrackingTicketService,
    private readonly media: ValidateAndStoreMediaService,
    private readonly identity: AdminSessionService,
    private readonly reportCreatedNotifications:
      ReportCreatedNotificationConsumer,
    private readonly metrics: ObservabilityMetrics,
    private readonly directory: WorkflowDirectory = new WorkflowDirectory(),
  ) {}

  /** Creates public report through its HTTP endpoint. */
  @Post()
  async create(
    @Req() request: Request,
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<CreateReportResponse & { trackingTicket: string }> {
    if (!publicReportLimiter.consume(requestClientKey(request))) {
      this.metrics.recordPublicReport('rate_limited');
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak pengajuan laporan. Coba lagi beberapa menit.',
      );
    }
    const command = parseCreateReportCommand(body, idempotencyKey);
    return publicReportCreationLock.run(async () => {
      const replay = await this.createReport.findIdempotentReplay(command);
      const created = replay
        ? {
          ...replay,
          eventId: `replayed:${replay.report.reportId}`,
        }
        : await (async () => {
            await this.directory.assertSubmission(
              command.categoryId,
              command.latitude,
              command.longitude,
            );
            await this.media.validateInitialMediaForReport(
              command.mediaIds,
            );
            return this.createReport.execute(
              publicActor(request),
              command,
            );
          })();
      // Binding is safe for both a new report and a retry that recovered
      // after
      // report creation but before the cross-service media binding
      // completed.
      await this.media.bindInitialMediaToReport(
        created.report.reportId,
        command.mediaIds,
      );
      const tracking = await this.issueTrackingTicket.execute(
        created.report.reportId,
      );
      try {
        const recipients =
          this.identity.dashboardNotificationRecipients(null);
        const event = {
          eventId: created.eventId,
          eventType: 'report.report.created.v1',
          occurredAt: created.report.createdAt,
          source: 'report-service',
          correlationId: publicActor(request).requestId,
          data: {
            reportId: created.report.reportId,
            reportNumber: created.report.reportNumber,
            categoryId: created.report.categoryId,
            status: 'MENUNGGU_VERIFIKASI',
          } satisfies ReportCreatedNotificationData,
        };
        for (const recipientId of recipients) {
          await this.reportCreatedNotifications.handle(
            event,
            recipientId,
          );
        }
      } catch {
        // Notifikasi dashboard tidak boleh menggagalkan laporan yang sudah
        // tersimpan.
      }
      this.metrics.recordPublicReport('success');
      return {
        ...created,
        trackingTicket: tracking.trackingTicket,
      };
    });
  }
}
