import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  DomainError,
  ValidationError,
  type PublicFollowUpReasonCode,
} from '@sipfas/shared-types';
import type { Request, Response } from 'express';
import {
  TRACKING_SESSION_COOKIE,
  OpenTrackingReportByContactService,
  StartTrackingRecoveryLinkService,
  VerifyTrackingTicketService,
  StartTrackingRecoveryService,
  VerifyTrackingRecoveryLinkService,
  VerifyTrackingRecoveryService,
  type TrackingSession,
} from '@sipfas/tracking-service';
import {
  GetPublicTrackingReportDetailService,
  PublicFollowUpService,
} from '@sipfas/report-service';
import {
  PublicReportFollowUpNotificationConsumer,
} from '@sipfas/notification-service';
import { AdminSessionService } from '@sipfas/identity-service';
import { readCookie, requestId } from './admin-auth.js';
import {
  requestClientKey,
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';

/** Reads ticket. */
function readTicket(body: unknown): string {
  if (
    typeof body !== 'object' || body === null || Array.isArray(body)
  ) {
    throw new DomainError(
      'VALIDATION_ERROR',
      'Body request harus berupa object.',
    );
  }
  const ticket = (body as Record<string, unknown>).trackingTicket;
  if (typeof ticket !== 'string' || !ticket.trim()) {
    throw new DomainError(
      'VALIDATION_ERROR',
      'Tracking Ticket wajib diisi.',
    );
  }
  return ticket;
}

/** Reads follow up. */
function readFollowUp(body: unknown): { reason: string; note: string } {
  if (
    typeof body !== 'object' || body === null || Array.isArray(body)
  ) {
    throw new ValidationError('Body tindak lanjut tidak valid.');
  }
  const record = body as Record<string, unknown>;
  if (
    Object.keys(record).some(
      (key) => key !== 'reason' && key !== 'note',
    )
  ) {
    throw new ValidationError(
      'Body tindak lanjut memuat field yang tidak didukung.',
    );
  }
  if (
    typeof record.reason !== 'string' || typeof record.note !== 'string'
  ) {
    throw new ValidationError('Alasan dan keterangan wajib diisi.');
  }
  return { reason: record.reason, note: record.note };
}

/** Reads recovery start. */
function readRecoveryStart(body: unknown): {
  channel: 'EMAIL' | 'PHONE';
  contact: string;
} {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new ValidationError('Body pemulihan tidak valid.');
  const record = body as Record<string, unknown>;
  if (
    Object.keys(record).some(
      (key) => key !== 'channel' && key !== 'contact',
    )
  )
    throw new ValidationError(
      'Body pemulihan memuat field yang tidak didukung.',
    );
  if (
    (record.channel !== 'EMAIL' && record.channel !== 'PHONE') ||
    typeof record.contact !== 'string' ||
    !record.contact.trim()
  ) {
    throw new ValidationError(
      'Channel dan kontak pemulihan wajib diisi.',
    );
  }
  return {
    channel: record.channel,
    contact: record.contact.trim(),
  };
}

/** Reads recovery code. */
function readRecoveryCode(body: unknown): string {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new ValidationError('Body verifikasi tidak valid.');
  const record = body as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== 'code'))
    throw new ValidationError(
      'Body verifikasi memuat field yang tidak didukung.',
    );
  if (typeof record.code !== 'string')
    throw new ValidationError('Kode verifikasi wajib diisi.');
  return record.code.trim();
}

/** Reads recovery link token. */
function readRecoveryLinkToken(body: unknown): string {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new ValidationError('Body tautan pemulihan tidak valid.');
  const record = body as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== 'token'))
    throw new ValidationError(
      'Body tautan pemulihan memuat field yang tidak didukung.',
    );
  if (typeof record.token !== 'string' || !record.token.trim())
    throw new ValidationError('Tautan pemulihan wajib diisi.');
  return record.token.trim();
}

/** Reads recovery selection. */
function readRecoverySelection(body: unknown): {
  recoveryGrantId: string;
  selectionId: string;
} {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new ValidationError('Body pilihan laporan tidak valid.');
  const record = body as Record<string, unknown>;
  if (
    Object.keys(record).some(
      (key) => key !== 'recoveryGrantId' && key !== 'selectionId',
    )
  )
    throw new ValidationError(
      'Body pilihan laporan memuat field yang tidak didukung.',
    );
  if (
    typeof record.recoveryGrantId !== 'string' ||
    typeof record.selectionId !== 'string' ||
    !record.recoveryGrantId.trim() ||
    !record.selectionId.trim()
  ) {
    throw new ValidationError('Pilihan laporan wajib diisi.');
  }
  return {
    recoveryGrantId: record.recoveryGrantId.trim(),
    selectionId: record.selectionId.trim(),
  };
}

/** Reads contact access. */
function readContactAccess(body: unknown): {
  channel: 'EMAIL' | 'PHONE';
  contact: string;
  reportNumber?: string;
} {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new ValidationError('Body pencarian laporan tidak valid.');
  const record = body as Record<string, unknown>;
  if (
    Object.keys(record).some(
      (key) => key !== 'channel' && key !== 'contact' &&
        key !== 'reportNumber',
    )
  ) {
    throw new ValidationError(
      'Body pencarian laporan memuat field yang tidak didukung.',
    );
  }
  if (
    (record.channel !== 'EMAIL' && record.channel !== 'PHONE') ||
    typeof record.contact !== 'string' ||
    !record.contact.trim()
  ) {
    throw new ValidationError(
      'Jenis dan kontak pencarian wajib diisi.',
    );
  }
  if (
    record.reportNumber !== undefined &&
    (typeof record.reportNumber !== 'string' ||
      !record.reportNumber.trim())
  ) {
    throw new ValidationError('Nomor laporan tidak valid.');
  }
  return {
    channel: record.channel,
    contact: record.contact.trim(),
    ...(typeof record.reportNumber === 'string'
      ? { reportNumber: record.reportNumber.trim() }
      : {}),
  };
}

const followUpLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);
const trackingSessionLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);
const recoveryStartLimiter = new SlidingWindowRateLimiter(
  5,
  10 * 60 * 1000,
);
const recoveryVerifyIpLimiter = new SlidingWindowRateLimiter(
  30,
  10 * 60 * 1000,
);
const recoveryVerifyLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);
const recoverySelectionLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);
const recoveryLinkConsumeIpLimiter = new SlidingWindowRateLimiter(
  30,
  10 * 60 * 1000,
);
const recoveryLinkConsumeLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);

/** Builds the response cookie for a report tracking session. */
export function trackingSessionCookie(session: TrackingSession): string {
  const maxAge = Math.max(
    0,
    Math.floor((Date.parse(session.expiresAt) - Date.now()) / 1000),
  );
  const secure =
    (process.env.SIPFAS_ENVIRONMENT ??
      process.env.NODE_ENV) === 'production'
      ? '; Secure'
      : '';
  return (
    `${TRACKING_SESSION_COOKIE}` +
    '=' +
    `${encodeURIComponent(session.sessionId)}` +
    '; HttpOnly; Path=/api/v1/public/tracking; SameSite=Lax; Max-Age=' +
    `${maxAge}` +
    `${secure}`
  );
}

@Controller('public/tracking')
export class PublicTrackingController {
  /** Provides the services used by the public tracking endpoints. */
  constructor(
    private readonly verifyTicket: VerifyTrackingTicketService,
    private readonly followUps: PublicFollowUpService,
    private readonly publicTracking: GetPublicTrackingReportDetailService,
    private readonly notificationConsumer:
      PublicReportFollowUpNotificationConsumer,
    private readonly identity: AdminSessionService,
    private readonly startRecovery: StartTrackingRecoveryService,
    private readonly verifyRecovery: VerifyTrackingRecoveryService,
    private readonly openTrackingByContact: OpenTrackingReportByContactService,
    private readonly startRecoveryLink: StartTrackingRecoveryLinkService,
    private readonly verifyRecoveryLink: VerifyTrackingRecoveryLinkService,
    private readonly metrics: ObservabilityMetrics,
  ) {}

  /** Verifies public tracking through its HTTP endpoint. */
  @Post('sessions')
  async verify(
    @Req() request: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{
    report: Awaited<
      ReturnType<GetPublicTrackingReportDetailService['execute']>
    >;
  }> {
    if (!trackingSessionLimiter.consume(requestClientKey(request))) {
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak percobaan tracking. Coba lagi beberapa menit.',
      );
    }
    const session = await this.verifyTicket.execute(
      readTicket(body),
    );
    this.metrics.recordTicketRotation('success');
    this.setSessionCookie(response, session);
    return {
      report: await this.publicTracking.execute(session.reportId),
    };
  }

  /** Returns report information for the public tracking endpoint. */
  @Get('report')
  async report(
    @Req() request: Request,
  ): Promise<{
    report: Awaited<
      ReturnType<GetPublicTrackingReportDetailService['execute']>
    >;
  }> {
    const session = await this.activeSession(request);
    return {
      report: await this.publicTracking.execute(session.reportId),
    };
  }

  /** Starts tracking recovery. */
  @Post('recovery/challenges')
  async startTrackingRecovery(
    @Req() request: Request,
    @Body() body: unknown,
  ) {
    if (!recoveryStartLimiter.consume(requestClientKey(request))) {
      this.metrics.recordTrackingRecovery('start', 'rate_limited');
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak permintaan pemulihan. Coba lagi beberapa menit.',
      );
    }
    const input = readRecoveryStart(body);
    const result = await this.startRecovery.execute(
      input.channel,
      input.contact,
    );
    this.metrics.recordTrackingRecovery('start', 'success');
    return { data: result };
  }

  /** Starts tracking recovery link. */
  @Post('recovery/links')
  async startTrackingRecoveryLink(
    @Req() request: Request,
    @Body() body: unknown,
  ) {
    if (!recoveryStartLimiter.consume(requestClientKey(request))) {
      this.metrics.recordTrackingRecovery(
        'link_start',
        'rate_limited',
      );
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak permintaan pemulihan. Coba lagi beberapa menit.',
      );
    }
    const input = readRecoveryStart(body);
    const result = await this.startRecoveryLink.execute(
      input.channel,
      input.contact,
      process.env.WEB_ORIGIN ?? 'http://localhost:3002',
    );
    const { deliveryResult, ...publicResult } = result;
    this.metrics.recordTrackingRecovery('link_start', 'success');
    this.metrics.recordTrackingRecovery(
      'link_delivery',
      deliveryResult === 'sent'
        ? 'success'
        : deliveryResult === 'failed'
          ? 'error'
          : 'not_found',
    );
    return { data: publicResult };
  }

  /** Opens report by contact. */
  @Post('recovery/contact-access')
  async openReportByContact(
    @Req() request: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (
      ['production', 'staging'].includes(
        process.env.SIPFAS_ENVIRONMENT ?? process.env.NODE_ENV ??
          'development',
      )
    ) {
      throw new DomainError(
        'ACCESS_FORBIDDEN',
        'Akses melalui kontak saja dinonaktifkan. Gunakan tiket tracking ' +
          'atau tautan pemulihan terverifikasi.',
      );
    }
    if (!recoveryStartLimiter.consume(requestClientKey(request))) {
      this.metrics.recordTrackingRecovery(
        'contact_access',
        'rate_limited',
      );
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak pencarian. Coba lagi beberapa menit.',
      );
    }
    const input = readContactAccess(body);
    const result = await this.openTrackingByContact.execute(
      input.channel,
      input.contact,
      input.reportNumber,
    );
    this.metrics.recordTrackingRecovery('contact_access', 'success');
    this.metrics.recordRecoveryMatch(
      result.report ? 'success' : 'multiple',
    );
    if (result.session) this.setSessionCookie(
      response,
      result.session,
    );
    return {
      data: {
        ...(result.report ? { report: result.report } : {}),
        ...(result.candidates
          ? {
              candidates: result.candidates.map(
                ({
                  reportId: _reportId,
                  ...candidate
                }) => candidate,
              ),
            }
          : {}),
      },
    };
  }

  /** Consumes tracking recovery link. */
  @Post('recovery/links/:challengeId/consume')
  async consumeTrackingRecoveryLink(
    @Req() request: Request,
    @Param('challengeId') challengeId: string,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!challengeId.trim())
      throw new ValidationError('Tautan pemulihan tidak valid.');
    const clientKey = requestClientKey(request);
    if (
      !recoveryLinkConsumeIpLimiter.consume(clientKey) ||
      !recoveryLinkConsumeLimiter.consume(
        `${clientKey}:${challengeId.trim()}`,
      )
    ) {
      this.metrics.recordTrackingRecovery(
        'link_consume',
        'rate_limited',
      );
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak percobaan pemulihan. Coba lagi beberapa menit.',
      );
    }
    const result = await this.verifyRecoveryLink.execute(
      challengeId.trim(),
      readRecoveryLinkToken(body),
    );
    this.metrics.recordTrackingRecovery('link_consume', 'success');
    this.metrics.recordRecoveryMatch(
      result.report ? 'success' : 'not_found',
    );
    if (result.session)
      this.metrics.recordRecoverySession('success');
    if (result.session) this.setSessionCookie(
      response,
      result.session,
    );
    return {
      data: {
        ...(result.trackingTicket ? {
          trackingTicket: result.trackingTicket,
        } : {}),
        ...(result.report ? { report: result.report } : {}),
        ...(result.recoveryGrantId
          ? { recoveryGrantId: result.recoveryGrantId }
          : {}),
        ...(result.candidates
          ? {
              candidates: result.candidates.map(
                ({
                  reportId: _reportId,
                  ...candidate
                }) => candidate,
              ),
            }
          : {}),
      },
    };
  }

  /** Verifies tracking recovery. */
  @Post('recovery/challenges/:challengeId/verify')
  async verifyTrackingRecovery(
    @Req() request: Request,
    @Param('challengeId') challengeId: string,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!challengeId.trim())
      throw new ValidationError('Challenge pemulihan wajib diisi.');
    const clientKey = requestClientKey(request);
    if (
      !recoveryVerifyIpLimiter.consume(clientKey) ||
      !recoveryVerifyLimiter.consume(
        `${clientKey}:${challengeId.trim()}`,
      )
    ) {
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak percobaan kode. Coba lagi beberapa menit.',
      );
    }
    const result = await this.verifyRecovery.execute(
      challengeId,
      readRecoveryCode(body),
    );
    this.metrics.recordTrackingRecovery('verify', 'success');
    this.metrics.recordRecoveryMatch(
      result.report ? 'success' : 'not_found',
    );
    if (result.session)
      this.metrics.recordRecoverySession('success');
    if (result.session) this.setSessionCookie(
      response,
      result.session,
    );
    return {
      data: {
        ...(result.trackingTicket ? {
          trackingTicket: result.trackingTicket,
        } : {}),
        ...(result.report ? { report: result.report } : {}),
        ...(result.recoveryGrantId
          ? { recoveryGrantId: result.recoveryGrantId }
          : {}),
        ...(result.candidates
          ? {
              candidates: result.candidates.map(
                ({
                  reportId: _reportId,
                  ...candidate
                }) => candidate,
              ),
            }
          : {}),
      },
    };
  }

  /** Selects tracking recovery. */
  @Post('recovery/selections')
  async selectTrackingRecovery(
    @Req() request: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!recoverySelectionLimiter.consume(
      requestClientKey(request),
    )) {
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak permintaan pemulihan. Coba lagi beberapa menit.',
      );
    }
    const input = readRecoverySelection(body);
    const result = await this.verifyRecovery.select(
      input.recoveryGrantId,
      input.selectionId,
    );
    this.metrics.recordTrackingRecovery('selection', 'success');
    this.metrics.recordRecoveryMatch('success');
    if (result.session)
      this.metrics.recordRecoverySession('success');
    if (result.session) this.setSessionCookie(
      response,
      result.session,
    );
    return {
      data: {
        trackingTicket: result.trackingTicket,
        report: result.report,
      },
    };
  }

  /**
   * Evaluates whether the current request qualifies for public tracking.
   */
  @Get('follow-up-eligibility')
  async eligibility(@Req() request: Request) {
    const session = await this.activeSession(request);
    return {
      data: await this.followUps.getEligibility(session.reportId),
    };
  }

  /** Submits follow up. */
  @Post('follow-ups')
  async submitFollowUp(
    @Req() request: Request,
    @Body() body: unknown,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    const session = await this.activeSession(request);
    const input = readFollowUp(body);
    if (!idempotencyKey?.trim())
      throw new ValidationError(
        'Header Idempotency-Key wajib diisi.',
      );
    const riskBucket = `${session.sessionId}:${request.ip ?? 'unknown'}`;
    if (!followUpLimiter.consume(riskBucket, Date.now())) {
      throw new DomainError(
        'FOLLOW_UP_RATE_LIMITED',
        'Terlalu banyak percobaan. Coba lagi beberapa menit.',
      );
    }

    const result = await this.followUps.submit(session.reportId, {
      reason: input.reason as PublicFollowUpReasonCode,
      note: input.note,
      idempotencyKey: idempotencyKey.trim(),
      correlationId: requestId(request),
    });
    this.metrics.recordWorkflowEvent('follow_up', 'success');

    if (result.event) {
      try {
        const departmentId = await this.followUps.getNotificationDepartment(
          session.reportId,
        );
        const recipients = this.identity.adminNotificationRecipients(
          departmentId,
        );
        await this.notificationConsumer.handle(
          result.event,
          recipients,
        );
      } catch {
        // The committed outbox event remains available for a background
        // retry.
      }
    }

    return {
      data: {
        followUpId: result.followUpId,
        submittedAt: result.submittedAt,
        nextEligibleAt: result.nextEligibleAt,
      },
    };
  }

  /**
   * Returns active session information for the public tracking endpoint.
   */
  private async activeSession(request: Request): Promise<TrackingSession> {
    return this.verifyTicket.requireActiveSession(
      readCookie(request, TRACKING_SESSION_COOKIE),
    );
  }

  /** Sets session cookie. */
  private setSessionCookie(
    response: Response,
    session: TrackingSession,
  ): void {
    response.setHeader('Set-Cookie', trackingSessionCookie(session));
  }
}
