import {
  Controller,
  Get,
  Inject,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  ObservabilityMetrics,
  type DependencyStatus,
  type HealthSnapshot,
} from './observability/observability.metrics.js';
import type {
  RuntimeConfiguration,
} from './runtime-configuration.js';

export interface RuntimeDependencyHealth {
  databaseConfigured: boolean;
  database(): Promise<boolean>;
  objectStorageConfigured: boolean;
  objectStorage(): Promise<boolean>;
  redisConfigured: boolean;
  rabbitMqConfigured: boolean;
  configuration: RuntimeConfiguration;
}

@Controller('health')
export class HealthController {
  /** Provides the services used by the health endpoints. */
  constructor(
    private readonly identity: AdminSessionService,
    private readonly metrics: ObservabilityMetrics,
    @Inject(
      'RUNTIME_HEALTH',
    ) private readonly runtime: RuntimeDependencyHealth,
  ) {}

  /** Returns live information for the health endpoint. */
  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  /** Returns ready information for the health endpoint. */
  @Get('ready')
  async ready(
    @Res({ passthrough: true }) response?: Response,
  ): Promise<HealthSnapshot> {
    const databaseHealthy = this.runtime.databaseConfigured &&
      (await this.runtime.database());
    const objectStorageHealthy =
      this.runtime.objectStorageConfigured &&
        (await this.runtime.objectStorage());
    const dependencies: Record<string, DependencyStatus> = {
      reportService: databaseHealthy
        ? 'ok'
        : this.runtime.configuration.databaseRequired
          ? 'unhealthy'
          : 'not-required',
      trackingService: process.env.TRACKING_TOKEN_HMAC_SECRET
        ? 'ok'
        : 'not-configured',
      identityService: this.identity.isConfigured()
        ? 'ok'
        : 'not-configured',
      objectStorage: objectStorageHealthy
        ? 'ok'
        : this.runtime.configuration.objectStorageRequired
          ? 'unhealthy'
          : 'not-required',
      redis: this.runtime.configuration.redisRequired
        ? 'unhealthy'
        : this.runtime.redisConfigured
          ? 'not-configured'
          : 'not-required',
      rabbitmq: this.runtime.configuration.rabbitMqRequired
        ? 'unhealthy'
        : this.runtime.rabbitMqConfigured
          ? 'not-configured'
          : 'not-required',
    };

    for (const [dependency, status] of Object.entries(
      dependencies,
    )) {
      this.metrics.setDependencyStatus(dependency, status);
    }

    const requiredDependencies = Object.entries(
      dependencies,
    ).filter(([dependency]) =>
      isRequiredDependency(dependency, this.runtime.configuration),
    );
    const hasUnhealthyRequiredDependency = requiredDependencies.some(
      ([, status]) => status !== 'ok',
    );
    const hasDegradedDependency = Object.values(dependencies).some(
      (status) => status === 'not-configured',
    );
    this.metrics.setReadinessStatus(!hasUnhealthyRequiredDependency);
    if (hasUnhealthyRequiredDependency) response?.status(503);

    return {
      status: hasUnhealthyRequiredDependency
        ? 'unhealthy'
        : hasDegradedDependency
          ? 'degraded'
          : 'ok',
      dependencies,
    };
  }
}

/** Checks whether dependency is required. */
function isRequiredDependency(
  dependency: string,
  configuration: RuntimeConfiguration,
): boolean {
  const requirements: Record<string, boolean> = {
    reportService: configuration.databaseRequired,
    trackingService: configuration.trackingRequired,
    identityService: configuration.identityRequired,
    objectStorage: configuration.objectStorageRequired,
    redis: configuration.redisRequired,
    rabbitmq: configuration.rabbitMqRequired,
  };
  return requirements[dependency] ?? false;
}
