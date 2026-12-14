import { json } from 'express';
import { NestFactory } from '@nestjs/core';
import { ApiErrorFilter } from './api-error.filter.js';
import { ApiGatewayModule } from './api-gateway.module.js';
import {
  requestIdMiddleware,
} from './request-id.middleware.js';
import {
  securityHeadersMiddleware,
} from './security-headers.middleware.js';
import {
  internalOriginMiddleware,
} from './internal-origin.middleware.js';
import {
  queryValidationMiddleware,
} from './query-validation.middleware.js';
import {
  heavyReadMiddleware,
} from './heavy-read.middleware.js';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  httpMetricsMiddleware,
} from './observability/http-metrics.middleware.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';
import {
  trustedProxyAddresses,
} from './runtime-configuration.js';

/** Initializes the API gateway and starts the HTTP server. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(
    ApiGatewayModule,
    { bodyParser: false },
  );
  app.enableShutdownHooks();
  const proxies = trustedProxyAddresses();
  if (proxies.length) app.getHttpAdapter().getInstance().set(
    'trust proxy',
    proxies,
  );
  app.use(json({ limit: '8mb' }));
  app.use(httpMetricsMiddleware(app.get(ObservabilityMetrics)));
  app.use(securityHeadersMiddleware);
  app.use(requestIdMiddleware);
  app.use(internalOriginMiddleware);
  app.use(queryValidationMiddleware);
  app.use(heavyReadMiddleware(app.get(AdminSessionService)));
  app.setGlobalPrefix(
    'api/v1',
    { exclude: ['health/live', 'health/ready', 'metrics'] },
  );
  const origins = [
    process.env.WEB_ORIGIN,
    process.env.ADMIN_ORIGIN,
  ].filter(
    (origin): origin is string => Boolean(origin),
  );
  app.enableCors({
    origin: origins.length > 0 ? origins : false,
    credentials: true,
  });
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.useGlobalFilters(new ApiErrorFilter());
  const host =
    process.env.HOST ??
    ((process.env.SIPFAS_ENVIRONMENT ??
      process.env.NODE_ENV) === 'production'
      ? '0.0.0.0'
      : '127.0.0.1');
  await app.listen(Number(process.env.PORT ?? 3000), host);
}

void bootstrap();
