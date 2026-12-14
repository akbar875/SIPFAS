import { randomUUID } from 'node:crypto';
import type {
  NextFunction,
  Request,
  Response,
} from 'express';

export interface RequestWithId extends Request {
  requestId?: string;
}

/** Requests ID middleware. */
export function requestIdMiddleware(
  request: RequestWithId,
  response: Response,
  next: NextFunction,
): void {
  const candidate = request.header('x-request-id');
  const requestId =
    candidate && /^[A-Za-z0-9._-]{1,80}$/.test(candidate)
      ? candidate
      : `req_${randomUUID()}`;
  request.requestId = requestId;
  if (!request.path.startsWith('/api/v1/public/'))
    response.setHeader('X-Request-ID', requestId);
  next();
}
