import type {
  NextFunction,
  Request,
  Response,
} from 'express';

const internalMutationPath =
  /^\/api\/v1\/(?:admin|officer|supervisor|internal|public\/tracking)(?:\/|$)/i;

/**
 * Cookie-authenticated mutations reject browser requests from an untrusted
 * origin.
 */
export function internalOriginMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (
    ![
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
    ].includes(request.method)
  ) return next();
  if (!internalMutationPath.test(request.path)) return next();
  const origin = request.header('origin');
  // The admin SPA is also served through the documented public-web proxy
  // during local
  // development.
  const allowed = [
    process.env.ADMIN_ORIGIN,
    process.env.WEB_ORIGIN,
  ].filter(
    (value): value is string => Boolean(value),
  );
  const production =
    (process.env.SIPFAS_ENVIRONMENT ??
      process.env.NODE_ENV) === 'production';
  if (
    (production && !origin) ||
    (origin && !isAllowedOrigin(origin, allowed)) ||
    request.header('sec-fetch-site') === 'cross-site'
  ) {
    response.status(403).json({
      error: {
        code: 'ACCESS_FORBIDDEN',
        message: 'Asal permintaan tidak diizinkan.',
        requestId: request.header('x-request-id') ?? 'unknown',
      },
    });
    return;
  }
  next();
}

/** Checks whether origin is allowed. */
function isAllowedOrigin(
  origin: string,
  allowedOrigins: string[],
): boolean {
  if (allowedOrigins.includes(origin)) return true;
  if (
    (process.env.SIPFAS_ENVIRONMENT ??
      process.env.NODE_ENV) === 'production'
  )
    return false;

  try {
    const requestOrigin = new URL(origin);
    /** Checks whether the input qualifies as loopback. */
    const isLoopback = (hostname: string) =>
      [
        'localhost',
        '127.0.0.1',
        '[::1]',
        '::1',
      ].includes(hostname);
    return (
      requestOrigin.origin === origin &&
      allowedOrigins.some((configuredOrigin) => {
        const configured = new URL(configuredOrigin);
        return (
          configured.origin === configuredOrigin &&
          requestOrigin.protocol === configured.protocol &&
          requestOrigin.port === configured.port &&
          isLoopback(requestOrigin.hostname) &&
          isLoopback(configured.hostname)
        );
      })
    );
  } catch {
    return false;
  }
}
