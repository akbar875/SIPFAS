import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  ObservabilityMetrics,
} from '../src/observability/observability.metrics.js';

describe('ObservabilityMetrics', () => {
  it('keeps user-controlled values out of metric labels', async () => {
    const metrics = new ObservabilityMetrics();
    metrics.recordHttpRequest(
      {
        method: 'GET',
        route:
          '/api/v1/public/reports/report-id-with-sensitive-value' +
          '?contact=secret',
        status_code: '200',
      },
      0.01,
    );
    metrics.recordTrackingRecovery(
      'recovery-challenge-id',
      'success',
    );
    metrics.recordMediaUpload(
      'report-purpose-with-sensitive-id',
      'success',
    );

    const output = await metrics.render();

    expect(output).not.toContain('report-id-with-sensitive-value');
    expect(output).not.toContain('contact=secret');
    expect(output).toContain('route="unmatched"');
    expect(output).toContain('stage="unknown"');
    expect(output).toContain('purpose="unknown"');
  });
});
