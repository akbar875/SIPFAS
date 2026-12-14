import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  PublicFeedbackService,
  type AdminFeedbackQuery,
} from '@sipfas/report-service';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  DomainError,
  NotFoundError,
  ValidationError,
  type PublicFeedbackModerationStatus,
  type PublicFeedbackRating,
} from '@sipfas/shared-types';
import {
  adminActor,
  readBodyRecord,
  readCookie,
  requestId,
} from './admin-auth.js';
import {
  TRACKING_SESSION_COOKIE,
  VerifyTrackingTicketService,
  type TrackingSession,
} from '@sipfas/tracking-service';
import {
  ValidateAndStoreMediaService,
} from '@sipfas/media-service';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';

const photoMediaIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Checks whether the input is a non-null object that can be read by key.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null &&
    !Array.isArray(value);
}

/** Validates strict keys input used by public feedback. */
function strictKeys(
  body: Record<string, unknown>,
  keys: readonly string[],
): void {
  const unknown = Object.keys(body).find(
    (key) => !keys.includes(key),
  );
  if (unknown) throw new ValidationError(
    `Field ${unknown} tidak dikenali.`,
  );
}

/** Parses feedback body. */
function parseFeedbackBody(value: unknown): {
  rating: number;
  comment: string | null;
  allowPublicDisplay: boolean;
  photoMediaId: string | null;
} {
  if (!isRecord(value)) throw new ValidationError(
    'Body feedback harus berupa object.',
  );
  strictKeys(
    value,
    [
      'rating',
      'comment',
      'allowPublicDisplay',
      'photoMediaId',
    ],
  );
  if (
    typeof value.rating !== 'number' ||
    !Number.isInteger(value.rating) ||
    value.rating < 1 ||
    value.rating > 5
  ) {
    throw new DomainError(
      'FEEDBACK_RATING_INVALID',
      'Rating harus berupa angka bulat 1 sampai 5.',
    );
  }
  if (
    value.comment !== undefined &&
    value.comment !== null &&
    typeof value.comment !== 'string'
  ) {
    throw new ValidationError(
      'Komentar feedback harus berupa teks.',
    );
  }
  if (typeof value.allowPublicDisplay !== 'boolean')
    throw new ValidationError(
      'Consent publik wajib berupa boolean.',
    );
  if (
    value.photoMediaId !== undefined &&
    value.photoMediaId !== null &&
    (typeof value.photoMediaId !== 'string' ||
      !photoMediaIdPattern.test(value.photoMediaId))
  ) {
    throw new ValidationError('ID foto penilaian tidak valid.');
  }
  return {
    rating: value.rating,
    comment: (value.comment as string | null | undefined) ?? null,
    allowPublicDisplay: value.allowPublicDisplay,
    photoMediaId: (value.photoMediaId as string | null | undefined) ??
      null,
  };
}

/** Validates a required idempotency key value. */
function requiredIdempotencyKey(value: string | undefined): string {
  if (!value?.trim()) throw new ValidationError(
    'Header Idempotency-Key wajib diisi.',
  );
  return value.trim();
}

class FeedbackAttemptLimiter {
  private readonly attempts = new Map<string, number[]>();

  /** Consumes feedback attempt limiter data for the caller. */
  consume(bucket: string, now: number): boolean {
    const windowStart = now - 10 * 60 * 1000;
    const active = (this.attempts.get(bucket) ?? []).filter(
      (attempt) => attempt > windowStart,
    );
    if (active.length >= 5) {
      this.attempts.set(bucket, active);
      return false;
    }
    active.push(now);
    this.attempts.set(bucket, active);
    return true;
  }
}

const feedbackLimiter = new FeedbackAttemptLimiter();

@Controller('public/tracking')
export class PublicTrackingFeedbackController {
  /**
   * Provides the services used by the public tracking feedback endpoints.
   */
  constructor(
    private readonly verifyTicket: VerifyTrackingTicketService,
    private readonly feedback: PublicFeedbackService,
    private readonly media: ValidateAndStoreMediaService,
    private readonly metrics: ObservabilityMetrics,
  ) {}

  /**
   * Evaluates whether the current request qualifies for public tracking
   * feedback.
   */
  @Get('feedback')
  async eligibility(@Req() request: Request) {
    const session = await this.activeSession(request);
    return {
      data: await this.feedback.getEligibility(session.reportId),
    };
  }

  /** Submits public tracking feedback through its HTTP endpoint. */
  @Post('feedback')
  async submit(
    @Req() request: Request,
    @Body() value: unknown,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ) {
    const session = await this.activeSession(request);
    const input = parseFeedbackBody(value);
    const key = requiredIdempotencyKey(idempotencyKey);
    const bucket = `${session.sessionId}:${request.ip ?? 'unknown'}`;
    if (!feedbackLimiter.consume(bucket, Date.now()))
      throw new DomainError(
        'FEEDBACK_RATE_LIMITED',
        'Terlalu banyak percobaan. Coba lagi beberapa menit.',
      );
    if (input.photoMediaId)
      await this.media.validateFeedbackPhotoForReport(
        input.photoMediaId,
        session.sessionId,
        session.reportId,
      );
    const result = await this.feedback.submit(session.reportId, {
      ...input,
      idempotencyKey: key,
      correlationId: requestId(request),
    });
    if (input.photoMediaId)
      await this.media.bindFeedbackPhotoToReport(
        input.photoMediaId,
        session.sessionId,
        session.reportId,
      );
    this.metrics.recordFeedbackSubmission('success');
    return { data: result.feedback };
  }

  /**
   * Returns active session information for the public tracking feedback
   * endpoint.
   */
  private async activeSession(request: Request): Promise<TrackingSession> {
    return this.verifyTicket.requireActiveSession(
      readCookie(request, TRACKING_SESSION_COOKIE),
    );
  }
}

@Controller('public/feedback')
export class PublicFeedbackController {
  /** Provides the services used by the public feedback endpoints. */
  constructor(
    private readonly feedback: PublicFeedbackService,
    private readonly media: ValidateAndStoreMediaService,
  ) {}

  /** Returns summary information for the public feedback endpoint. */
  @Get('summary')
  async summary(@Res({
    passthrough: true,
  }) response: Response) {
    response.setHeader('Cache-Control', 'no-store');
    return { data: await this.feedback.getPublicSummary() };
  }

  /** Returns photo information for the public feedback endpoint. */
  @Get('media/:mediaId')
  async photo(
    @Param('mediaId') mediaId: string,
    @Res() response: Response,
  ): Promise<void> {
    if (!(await this.feedback.hasPublicPhoto(mediaId)))
      throw new NotFoundError('Foto penilaian tidak ditemukan.');
    const object = await this.media.readPublic(
      mediaId,
      ['FEEDBACK_PHOTO'],
    );
    if (!object) throw new NotFoundError(
      'Foto penilaian tidak ditemukan.',
    );
    response.setHeader('Content-Type', object.mimeType);
    response.setHeader('Content-Disposition', 'inline');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(Buffer.from(object.bytes));
  }
}

@Controller('internal/admin/feedback')
export class AdminFeedbackController {
  /** Provides the services used by the admin feedback endpoints. */
  constructor(
    private readonly feedback: PublicFeedbackService,
    private readonly identity: AdminSessionService,
    private readonly media: ValidateAndStoreMediaService,
  ) {}

  /** Returns summary information for the admin feedback endpoint. */
  @Get('summary')
  async summary(@Req() request: Request) {
    return {
      data: await this.feedback.getAdminSummary(
        adminActor(request, this.identity),
      ),
    };
  }

  /** Lists admin feedback through its HTTP endpoint. */
  @Get()
  list(
    @Req() request: Request,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('rating') rating?: string,
    @Query('moderationStatus') moderationStatus?: string,
    @Query('reportNumber') reportNumber?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    const query: AdminFeedbackQuery = {
      page: parsePositiveInteger(page, 1),
      pageSize: parsePageSize(pageSize),
      ...(from?.trim() ? { from: from.trim() } : {}),
      ...(to?.trim() ? { to: to.trim() } : {}),
      ...(rating ? { rating: parseRating(rating) } : {}),
      ...(moderationStatus
        ? {
          moderationStatus: parseModerationStatus(moderationStatus),
        }
        : {}),
      ...(reportNumber?.trim() ? {
        reportNumber: reportNumber.trim(),
      } : {}),
      ...(categoryId?.trim() ? {
        categoryId: categoryId.trim(),
      } : {}),
    };
    return this.feedback.listForAdmin(
      adminActor(request, this.identity),
      query,
    );
  }

  /**
   * Returns the requested admin feedback detail through its HTTP endpoint.
   */
  @Get(':feedbackId')
  detail(
    @Req() request: Request,
    @Param('feedbackId') feedbackId: string,
  ) {
    return this.feedback.getAdminDetail(
      adminActor(request, this.identity),
      feedbackId,
    );
  }

  /** Returns photo information for the admin feedback endpoint. */
  @Get('media/:mediaId')
  async photo(
    @Req() request: Request,
    @Param('mediaId') mediaId: string,
    @Res() response: Response,
  ): Promise<void> {
    const actor = adminActor(request, this.identity);
    if (!(await this.feedback.hasAdminPhoto(actor, mediaId)))
      throw new NotFoundError('Foto feedback tidak ditemukan.');
    const object = await this.media.readPublic(
      mediaId,
      ['FEEDBACK_PHOTO'],
    );
    if (!object) throw new NotFoundError(
      'Foto feedback tidak ditemukan.',
    );
    response.setHeader('Content-Type', object.mimeType);
    response.setHeader('Content-Disposition', 'inline');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(Buffer.from(object.bytes));
  }

  /** Moderates admin feedback through its HTTP endpoint. */
  @Post(':feedbackId/moderation')
  moderate(
    @Req() request: Request,
    @Param('feedbackId') feedbackId: string,
    @Body() value: unknown,
  ) {
    const body = readBodyRecord(value);
    const decision = body.decision;
    if (decision !== 'PUBLISH' && decision !== 'HIDE')
      throw new ValidationError('Keputusan moderasi tidak valid.');
    if (
      body.reason !== undefined && body.reason !== null &&
        typeof body.reason !== 'string'
    )
      throw new ValidationError('Alasan moderasi tidak valid.');
    return this.feedback.moderate(
      adminActor(request, this.identity),
      feedbackId,
      decision,
      (body.reason as string | null | undefined) ?? null,
    );
  }
}

/** Converts input to an integer greater than zero. */
function parsePositiveInteger(
  value: string | undefined,
  fallback: number,
): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new ValidationError('Parameter halaman tidak valid.');
  return parsed;
}

/** Parses page size. */
function parsePageSize(value: string | undefined): 20 | 50 | 100 {
  const parsed = parsePositiveInteger(value, 20);
  if (parsed !== 20 && parsed !== 50 && parsed !== 100)
    throw new ValidationError(
      'Ukuran halaman harus 20, 50, atau 100.',
    );
  return parsed;
}

/** Parses rating. */
function parseRating(value: string): PublicFeedbackRating {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5)
    throw new ValidationError('Filter rating tidak valid.');
  return parsed as PublicFeedbackRating;
}

/** Parses moderation status. */
function parseModerationStatus(
  value: string,
): PublicFeedbackModerationStatus {
  if (
    value !== 'PRIVATE' && value !== 'PENDING' &&
      value !== 'PUBLISHED' &&
      value !== 'HIDDEN'
  )
    throw new ValidationError('Filter moderasi tidak valid.');
  return value;
}
