import { Module } from '@nestjs/common';
import { MetricsController } from './metrics.controller.js';
import {
  ObservabilityMetrics,
} from './observability.metrics.js';

@Module({
  controllers: [MetricsController],
  providers: [ObservabilityMetrics],
  exports: [ObservabilityMetrics],
})
export class ObservabilityModule {}
