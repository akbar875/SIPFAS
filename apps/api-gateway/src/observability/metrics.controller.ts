import { Controller, Get, Header } from '@nestjs/common';
import { ObservabilityMetrics } from './observability.metrics.js';

@Controller()
export class MetricsController {
  constructor(private readonly metrics: ObservabilityMetrics) {}

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async metricsEndpoint(): Promise<string> {
    return this.metrics.render();
  }
}
