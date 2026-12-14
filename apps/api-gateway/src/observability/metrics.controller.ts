import {
  Controller,
  Get,
  Header,
} from '@nestjs/common';
import {
  ObservabilityMetrics,
} from './observability.metrics.js';

@Controller()
export class MetricsController {
  /** Provides the services used by the metrics endpoints. */
  constructor(private readonly metrics: ObservabilityMetrics) {}

  /** Returns metrics endpoint information for the metrics endpoint. */
  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async metricsEndpoint(): Promise<string> {
    return this.metrics.render();
  }
}
