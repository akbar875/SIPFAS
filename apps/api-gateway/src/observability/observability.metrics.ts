import {
  collectDefaultMetrics,
  Counter,
  Gauge,
  Histogram,
  Registry,
} from 'prom-client';

type HttpLabels = {
  method: string;
  route: string;
  status_code: string;
};

type DependencyLabels = {
  dependency: string;
};

type DependencyOperationLabels = DependencyLabels & {
  operation: string;
  result: string;
};

export type DependencyStatus =
  | 'ok'
  | 'not-required'
  | 'not-configured'
  | 'unhealthy';

export type HealthSnapshot = {
  status: 'ok' | 'degraded' | 'unhealthy';
  dependencies: Record<string, DependencyStatus>;
};

/**
 * Process-local Prometheus metrics. Labels are deliberately bounded and
 * never
 * contain report IDs, tracking tickets, request IDs, names, contacts, or
 * URLs
 * with user-controlled path segments.
 */
export class ObservabilityMetrics {
  readonly registry = new Registry();

  private readonly httpRequestsTotal = new Counter({
    name: 'sipfas_http_requests_total',
    help: 'Total HTTP requests completed by the API gateway.',
    labelNames: ['method', 'route', 'status_code'] as const,
    registers: [this.registry],
  });

  private readonly httpRequestDurationSeconds = new Histogram({
    name: 'sipfas_http_request_duration_seconds',
    help: 'HTTP request duration in seconds.',
    labelNames: ['method', 'route', 'status_code'] as const,
    buckets: [
      0.05,
      0.1,
      0.25,
      0.5,
      1,
      1.5,
      2.5,
      5,
      10,
    ],
    registers: [this.registry],
  });

  private readonly httpRequestsInFlight = new Gauge({
    name: 'sipfas_http_requests_in_flight',
    help: 'Number of HTTP requests currently being processed.',
    registers: [this.registry],
  });

  private readonly buildInfo = new Gauge({
    name: 'sipfas_build_info',
    help: 'Build metadata for the running SIPFAS service.',
    labelNames: [
      'service',
      'version',
      'commit',
      'environment',
    ] as const,
    registers: [this.registry],
  });

  private readonly dependencyUp = new Gauge({
    name: 'sipfas_dependency_up',
    help: 'Whether an active dependency is healthy (1) or unhealthy (0).',
    labelNames: ['dependency'] as const,
    registers: [this.registry],
  });

  private readonly readinessStatus = new Gauge({
    name: 'sipfas_readiness_status',
    help: 'Whether the API gateway is ready to serve required dependencies.',
    registers: [this.registry],
  });

  private readonly dependencyOperationsTotal = new Counter({
    name: 'sipfas_dependency_operations_total',
    help: 'Dependency operations observed by the API gateway.',
    labelNames: ['dependency', 'operation', 'result'] as const,
    registers: [this.registry],
  });

  private readonly publicReportsTotal = new Counter({
    name: 'sipfas_public_reports_total',
    help: 'Public report creation attempts grouped by bounded result.',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  private readonly trackingRecoveryRequestsTotal = new Counter({
    name: 'sipfas_tracking_recovery_requests_total',
    help: 'Tracking recovery requests grouped by bounded stage and result.',
    labelNames: ['stage', 'result'] as const,
    registers: [this.registry],
  });

  private readonly trackingRecoveryMatchesTotal = new Counter({
    name: 'sipfas_tracking_recovery_matches_total',
    help: 'Tracking recovery match outcomes.',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  private readonly trackingRecoverySessionsTotal = new Counter({
    name: 'sipfas_tracking_recovery_sessions_total',
    help: 'Tracking sessions issued by the recovery flow.',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  private readonly trackingTicketRotationsTotal = new Counter({
    name: 'sipfas_tracking_ticket_rotations_total',
    help: 'Tracking ticket rotation outcomes.',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  private readonly mediaUploadsTotal = new Counter({
    name: 'sipfas_media_uploads_total',
    help: 'Media upload outcomes grouped by bounded purpose and result.',
    labelNames: ['purpose', 'result'] as const,
    registers: [this.registry],
  });

  private readonly mediaInspectTotal = new Counter({
    name: 'sipfas_media_inspect_total',
    help: 'Media inspection outcomes.',
    labelNames: ['purpose', 'result'] as const,
    registers: [this.registry],
  });

  private readonly mediaDownloadTotal = new Counter({
    name: 'sipfas_media_download_total',
    help: 'Media download outcomes.',
    labelNames: ['purpose', 'result'] as const,
    registers: [this.registry],
  });

  private readonly workflowEventsTotal = new Counter({
    name: 'sipfas_workflow_events_total',
    help: 'Workflow API events grouped by bounded event and result.',
    labelNames: ['event', 'result'] as const,
    registers: [this.registry],
  });

  private readonly feedbackSubmissionsTotal = new Counter({
    name: 'sipfas_feedback_submissions_total',
    help: 'Public feedback submission outcomes.',
    labelNames: ['result'] as const,
    registers: [this.registry],
  });

  /**
   * Initializes the dependencies and starting state for observability
   * metrics.
   */
  constructor() {
    collectDefaultMetrics({
      register: this.registry,
      prefix: 'sipfas_node_',
    });
    this.buildInfo.set(
      {
        service: 'api-gateway',
        version: process.env.BUILD_VERSION ?? '0.1.0',
        commit: process.env.BUILD_COMMIT ?? 'unknown',
        environment: process.env.SIPFAS_ENVIRONMENT ??
          process.env.NODE_ENV ??
          'development',
      },
      1,
    );
    this.readinessStatus.set(initialReadinessStatus());
  }

  /** Increments HTTP in flight. */
  incrementHttpInFlight(): void {
    this.httpRequestsInFlight.inc();
  }

  /** Decrements HTTP in flight. */
  decrementHttpInFlight(): void {
    this.httpRequestsInFlight.dec();
  }

  /** Records HTTP request. */
  recordHttpRequest(
    labels: HttpLabels,
    durationSeconds: number,
  ): void {
    const safeLabels = {
      ...labels,
      route: safeRoute(labels.route),
    };
    this.httpRequestsTotal.inc(safeLabels);
    this.httpRequestDurationSeconds.observe(
      safeLabels,
      durationSeconds,
    );
  }

  /** Sets readiness status. */
  setReadinessStatus(isReady: boolean): void {
    this.readinessStatus.set(isReady ? 1 : 0);
  }

  /** Sets dependency status. */
  setDependencyStatus(
    dependency: string,
    status: DependencyStatus,
  ): void {
    if (status === 'not-required' || status === 'not-configured') {
      this.dependencyUp.remove({ dependency });
      return;
    }
    this.dependencyUp.set({
      dependency,
    }, status === 'ok' ? 1 : 0);
  }

  /** Records dependency operation. */
  recordDependencyOperation(labels: DependencyOperationLabels): void {
    this.dependencyOperationsTotal.inc({
      dependency: boundedLabel(labels.dependency),
      operation: boundedLabel(labels.operation),
      result: boundedResult(labels.result),
    });
  }

  /** Records public report. */
  recordPublicReport(result: string): void {
    this.publicReportsTotal.inc({
      result: boundedResult(result),
    });
  }

  /** Records tracking recovery. */
  recordTrackingRecovery(
    stage: string,
    result: string,
  ): void {
    this.trackingRecoveryRequestsTotal.inc({
      stage: boundedLabel(stage),
      result: boundedResult(result),
    });
  }

  /** Records recovery match. */
  recordRecoveryMatch(result: string): void {
    this.trackingRecoveryMatchesTotal.inc(
      { result: boundedResult(result) },
    );
  }

  /** Records recovery session. */
  recordRecoverySession(result: string): void {
    this.trackingRecoverySessionsTotal.inc(
      { result: boundedResult(result) },
    );
  }

  /** Records ticket rotation. */
  recordTicketRotation(result: string): void {
    this.trackingTicketRotationsTotal.inc(
      { result: boundedResult(result) },
    );
  }

  /** Records media upload. */
  recordMediaUpload(purpose: string, result: string): void {
    this.mediaUploadsTotal.inc({
      purpose: boundedLabel(purpose),
      result: boundedResult(result),
    });
  }

  /** Records media inspect. */
  recordMediaInspect(purpose: string, result: string): void {
    this.mediaInspectTotal.inc({
      purpose: boundedLabel(purpose),
      result: boundedResult(result),
    });
  }

  /** Records media download. */
  recordMediaDownload(purpose: string, result: string): void {
    this.mediaDownloadTotal.inc({
      purpose: boundedLabel(purpose),
      result: boundedResult(result),
    });
  }

  /** Records workflow event. */
  recordWorkflowEvent(event: string, result: string): void {
    this.workflowEventsTotal.inc(
      {
        event: boundedLabel(event),
        result: boundedResult(result),
      },
    );
  }

  /** Records feedback submission. */
  recordFeedbackSubmission(result: string): void {
    this.feedbackSubmissionsTotal.inc(
      { result: boundedResult(result) },
    );
  }

  /** Renders observability metrics data for the caller. */
  async render(): Promise<string> {
    return this.registry.metrics();
  }

  /** Selects the content type to use for the response. */
  get contentType(): string {
    return this.registry.contentType;
  }
}

/** Maps dependency outcomes to the labels accepted by metrics. */
function boundedResult(value: string): string {
  return [
    'success',
    'rejected',
    'rate_limited',
    'not_found',
    'error',
  ].includes(value)
    ? value
    : 'error';
}

/** Constrains label values before using them in metrics. */
function boundedLabel(value: string): string {
  return /^[a-z][a-z0-9_]{0,31}$/.test(value) ? value : 'unknown';
}

/** Normalizes the route label before recording it as a metric. */
function safeRoute(value: string): string {
  return value.length <= 120 && /^\/[A-Za-z0-9_./:{}-]+$/.test(value)
    ? value
    : 'unmatched';
}

/** Resolves initial readiness status for observability. */
function initialReadinessStatus(): 0 | 1 {
  const production = (process.env.SIPFAS_ENVIRONMENT ??
    process.env.NODE_ENV) === 'production';
  const requiredButUnavailable =
    [
      'DATABASE_REQUIRED',
      'REDIS_REQUIRED',
      'RABBITMQ_REQUIRED',
      'OBJECT_STORAGE_REQUIRED',
      'IDENTITY_REQUIRED',
    ].some((name) => process.env[name] === 'true') || production;
  const trackingRequiredWithoutSecret =
    (process.env.TRACKING_REQUIRED === 'true' || production) &&
    !process.env.TRACKING_TOKEN_HMAC_SECRET;
  return requiredButUnavailable || trackingRequiredWithoutSecret
    ? 0
    : 1;
}
