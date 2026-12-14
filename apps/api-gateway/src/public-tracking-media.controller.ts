import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  GetPublicTrackingReportDetailService,
} from '@sipfas/report-service';
import {
  ValidateAndStoreMediaService,
  type MediaPurpose,
} from '@sipfas/media-service';
import {
  DomainError,
  NotFoundError,
  ValidationError,
} from '@sipfas/shared-types';
import {
  TRACKING_SESSION_COOKIE,
  VerifyTrackingTicketService,
  type TrackingSession,
} from '@sipfas/tracking-service';
import { readCookie } from './admin-auth.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';
import {
  requestClientKey,
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';

const feedbackPhotoUploadLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);

/** Uploads record. */
function uploadRecord(value: unknown): Record<string, unknown> {
  if (
    typeof value !== 'object' || value === null || Array.isArray(value)
  )
    throw new ValidationError('Body foto penilaian tidak valid.');
  const body = value as Record<string, unknown>;
  const unknown = Object.keys(body).find(
    (key) => !['mimeType', 'fileName', 'bytesBase64'].includes(key),
  );
  if (unknown) throw new ValidationError(
    `Field ${unknown} tidak dikenali.`,
  );
  return body;
}

/** Uploads string. */
function uploadString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim())
    throw new ValidationError(`${field} wajib diisi.`);
  return value.trim();
}

/** Decodes upload. */
function decodeUpload(value: string): Uint8Array {
  if (
    value.length > 7_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
  )
    throw new ValidationError('Isi foto tidak valid.');
  const bytes = Buffer.from(value, 'base64');
  if (!bytes.length) throw new ValidationError(
    'Isi foto tidak valid.',
  );
  return new Uint8Array(bytes);
}

const purposeByRelationship: Record<
  'INITIAL_REPORT' | 'FINAL_REPAIR',
  MediaPurpose
> = {
  INITIAL_REPORT: 'REPORT_INITIAL',
  FINAL_REPAIR: 'WORK_AFTER',
};

@Controller('public/tracking/media')
export class PublicTrackingMediaController {
  /** Provides the services used by the public tracking media endpoints. */
  constructor(
    private readonly verifyTicket: VerifyTrackingTicketService,
    private readonly publicTracking: GetPublicTrackingReportDetailService,
    private readonly media: ValidateAndStoreMediaService,
    private readonly metrics: ObservabilityMetrics,
  ) {}

  /** Uploads feedback photo. */
  @Post('feedback-photo')
  async uploadFeedbackPhoto(
    @Req() request: Request,
    @Body() value: unknown,
  ) {
    const session = await this.activeSession(request);
    if (
      !feedbackPhotoUploadLimiter.consume(
        `${session.sessionId}:${requestClientKey(request)}`,
      )
    ) {
      this.metrics.recordMediaUpload(
        'feedback_photo',
        'rate_limited',
      );
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak upload foto. Coba lagi beberapa menit.',
      );
    }
    const body = uploadRecord(value);
    const mimeType = uploadString(body.mimeType, 'mimeType');
    const fileName = uploadString(body.fileName, 'fileName');
    const extension = fileName.includes('.')
      ? fileName.slice(fileName.lastIndexOf('.')).toLowerCase()
      : '';
    const stored = await this.media.execute(
      {
        purpose: 'FEEDBACK_PHOTO',
        mimeType,
        originalExtension: extension,
        bytes: decodeUpload(
          uploadString(body.bytesBase64, 'bytesBase64'),
        ),
      },
      session.sessionId,
    );
    this.metrics.recordMediaUpload('feedback_photo', 'success');
    return { mediaId: stored.mediaId };
  }

  /** Reads public tracking media through its HTTP endpoint. */
  @Get(':mediaId')
  async read(
    @Req() request: Request,
    @Param('mediaId') mediaId: string,
    @Query('variant') variant: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const session = await this.activeSession(request);
    if (variant && variant !== 'thumb' && variant !== 'full')
      throw new NotFoundError('Media laporan tidak ditemukan.');
    const relationship = await this.publicTracking.getPublicMediaAccess(
      session.reportId,
      mediaId,
    );
    if (!relationship) throw new NotFoundError(
      'Media laporan tidak ditemukan.',
    );

    const object = await this.media.readPublic(mediaId, [
      purposeByRelationship[relationship],
    ]);
    if (!object) throw new NotFoundError(
      'Media laporan tidak ditemukan.',
    );

    response.setHeader('Content-Type', object.mimeType);
    response.setHeader('Content-Disposition', 'inline');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(Buffer.from(object.bytes));
    this.metrics.recordMediaInspect(
      purposeByRelationship[relationship].toLowerCase(),
      'success',
    );
  }

  /** Downloads public tracking media through its HTTP endpoint. */
  @Get(':mediaId/download')
  async download(
    @Req() request: Request,
    @Param('mediaId') mediaId: string,
    @Res() response: Response,
  ): Promise<void> {
    const session = await this.activeSession(request);
    const relationship = await this.publicTracking.getPublicMediaAccess(
      session.reportId,
      mediaId,
    );
    if (!relationship) throw new NotFoundError(
      'Media laporan tidak ditemukan.',
    );
    const object = await this.media.readPublic(mediaId, [
      purposeByRelationship[relationship],
    ]);
    if (!object) throw new NotFoundError(
      'Media laporan tidak ditemukan.',
    );
    const extension =
      object.mimeType === 'image/jpeg'
        ? 'jpg'
        : object.mimeType.slice(6);
    const filename = `sipfas-${
      session.reportId.slice(0, 8)
    }-${
      mediaId.slice(0, 8)
    }.${
      extension
    }`;
    response.setHeader('Content-Type', object.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(Buffer.from(object.bytes));
    this.metrics.recordMediaDownload(
      purposeByRelationship[relationship].toLowerCase(),
      'success',
    );
  }

  /**
   * Returns active session information for the public tracking media
   * endpoint.
   */
  private async activeSession(request: Request): Promise<TrackingSession> {
    return this.verifyTicket.requireActiveSession(
      readCookie(request, TRACKING_SESSION_COOKIE),
    );
  }
}
