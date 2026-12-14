import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  DomainError,
  ValidationError,
} from '@sipfas/shared-types';
import {
  ADMIN_SESSION_COOKIE,
  AdminSessionService,
} from '@sipfas/identity-service';
import {
  expiredSessionCookie,
  internalActor,
  readBodyRecord,
  readCookie,
  requestId,
  requiredBodyString,
  sessionCookie,
} from './admin-auth.js';
import {
  requestClientKey,
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';

const adminLoginIpLimiter = new SlidingWindowRateLimiter(
  10,
  10 * 60 * 1000,
);
const adminLoginAccountLimiter = new SlidingWindowRateLimiter(
  8,
  10 * 60 * 1000,
);

@Controller('admin/auth')
export class AdminAuthController {
  /** Provides the services used by the admin auth endpoints. */
  constructor(private readonly identity: AdminSessionService) {}

  /**
   * Authenticates the supplied credentials and starts a admin auth session.
   */
  @Post('login')
  async login(
    @Req() request: Request,
    @Body() value: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{
    userId: string;
    role: 'ADMIN' | 'SUPERVISOR' | 'OFFICER';
    expiresAt: string
  }> {
    const body = readBodyRecord(value);
    const email = requiredBodyString(body, 'email');
    if (typeof body.password !== 'string')
      throw new ValidationError(
      'Password wajib diisi.',
    );
    const password = body.password;
    if (
      body.otp !== undefined &&
        (typeof body.otp !== 'string' || !/^\d{6}$/.test(body.otp))
    )
      throw new ValidationError(
        'Kode autentikator harus berisi 6 angka.',
      );
    const clientKey = requestClientKey(request);
    if (
      !adminLoginIpLimiter.consume(clientKey) ||
      !adminLoginAccountLimiter.consume(email.trim().toLowerCase())
    ) {
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak percobaan login. Coba lagi beberapa menit.',
      );
    }
    if (!this.identity.isConfigured()) {
      throw new ValidationError(
        'Login Admin belum dikonfigurasi pada environment.',
      );
    }
    const session = await this.identity.login(
      email,
      password,
      requestId(request),
      body.otp as string | undefined,
    );
    response.setHeader(
      'Set-Cookie',
      sessionCookie(session.token, session.result.expiresAt),
    );
    return session.result;
  }

  /** Returns me information for the admin auth endpoint. */
  @Get('me')
  me(@Req() request: Request): {
    userId: string;
    role: 'ADMIN' | 'SUPERVISOR' | 'OFFICER';
    scope: string | null;
  } {
    const actor = internalActor(request, this.identity);
    return {
      userId: actor.subject!,
      role: actor.role,
      scope: actor.scope,
    };
  }

  /** Ends the current session and clears its client credentials. */
  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ status: 'ok' }> {
    await this.identity.logout(
      readCookie(request, ADMIN_SESSION_COOKIE),
    );
    response.setHeader('Set-Cookie', expiredSessionCookie());
    return { status: 'ok' };
  }
}
