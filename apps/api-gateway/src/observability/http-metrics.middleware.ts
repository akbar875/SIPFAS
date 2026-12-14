import type {
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from 'express';
import {
  ObservabilityMetrics,
} from './observability.metrics.js';

/** Records HTTP duration and status when the response completes. */
export function httpMetricsMiddleware(
  metrics: ObservabilityMetrics,
): RequestHandler {
  return (
    request: Request,
    response: Response,
    next: NextFunction,
  ): void => {
    if (request.path === '/metrics') {
      next();
      return;
    }

    const startedAt = process.hrtime.bigint();
    let completed = false;
    metrics.incrementHttpInFlight();

    /** Records HTTP metrics data for the caller. */
    const record = (): void => {
      if (completed) return;
      completed = true;
      metrics.decrementHttpInFlight();
      const durationSeconds = Number(
        process.hrtime.bigint() - startedAt,
      ) / 1_000_000_000;
      metrics.recordHttpRequest(
        {
          method: request.method,
          route: routeTemplate(request),
          status_code: String(response.statusCode),
        },
        durationSeconds,
      );
    };

    response.once('finish', record);
    response.once('close', record);
    next();
  };
}

/** Routes template. */
function routeTemplate(request: Request): string {
  const route = request.route?.path;
  if (typeof route === 'string') {
    return `${request.baseUrl ?? ''}${route}` || '/';
  }
  if (
    Array.isArray(route) &&
    route.every(
      (value): value is string => typeof value === 'string',
    )
  ) {
    return `${request.baseUrl ?? ''}${route[0] ?? ''}` || '/';
  }
  return 'unmatched';
}
