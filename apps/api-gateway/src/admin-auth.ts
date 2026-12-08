import type { Request } from 'express';
import { AuthenticationError, ValidationError, type ActorContext, type InternalRole } from '@sipfas/shared-types';
import { ADMIN_SESSION_COOKIE, AdminSessionService } from '@sipfas/identity-service';
import type { RequestWithId } from './request-id.middleware.js';

type InternalActorContext = Omit<ActorContext, 'role'> & { role: InternalRole };

export function requestId(request: Request): string {
  return (request as RequestWithId).requestId ?? 'req_missing';
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.header('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function adminActor(request: Request, identity: AdminSessionService): ActorContext {
  const actor = internalActor(request, identity);
  if (actor.role !== 'ADMIN')
    throw new AuthenticationError();
  return actor;
}

export function internalActor(request: Request, identity: AdminSessionService): InternalActorContext {
  const actor = identity.authenticate(readCookie(request, ADMIN_SESSION_COOKIE), requestId(request));
  if (actor.role === 'PUBLIC') {
    throw new AuthenticationError();
  }
  return actor as InternalActorContext;
}

export function sessionCookie(token: string, expiresAt: string): string {
  const maxAge = Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
  const secure = (process.env.SIPFAS_ENVIRONMENT ?? process.env.NODE_ENV) === 'production' ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/api/v1; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function expiredSessionCookie(): string {
  const secure = (process.env.SIPFAS_ENVIRONMENT ?? process.env.NODE_ENV) === 'production' ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE}=; HttpOnly; Path=/api/v1; SameSite=Lax; Max-Age=0${secure}`;
}

export function readBodyRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ValidationError('Request body tidak valid.');
  }
  return value as Record<string, unknown>;
}

export function requiredBodyString(body: Record<string, unknown>, field: string): string {
  const value = body[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${field} wajib diisi.`);
  }
  return value.trim();
}
