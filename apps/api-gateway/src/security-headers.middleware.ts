import type {
  NextFunction,
  Request,
  Response,
} from 'express';

/**
 * Sets the configured response security headers before routing the request.
 */
export function securityHeadersMiddleware(
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  );
  response.setHeader(
    'Referrer-Policy',
    'strict-origin-when-cross-origin',
  );
  response.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self)',
  );
  response.setHeader('Cache-Control', 'no-store');
  if (
    (process.env.SIPFAS_ENVIRONMENT ??
      process.env.NODE_ENV) === 'production'
  ) {
    response.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
  }
  next();
}
