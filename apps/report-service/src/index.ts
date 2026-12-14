import { randomUUID } from 'node:crypto';
import {
  CreateReportService,
} from './application/create-report.service.js';
import {
  AdminReportService,
} from './application/admin-report.service.js';
import {
  PublicFollowUpService,
} from './application/public-follow-up.service.js';
import {
  GetPublicTrackingReportDetailService,
} from './application/public-tracking.service.js';
import {
  ReportWorkflowService,
} from './application/report-workflow.service.js';
import {
  SupervisorAuditService,
} from './application/supervisor-audit.service.js';
import {
  PublicFeedbackService,
} from './application/public-feedback.service.js';
import { ReportPolicy } from './domain/report-policy.js';
import {
  InMemoryReportUnitOfWork,
} from './infrastructure/in-memory-unit-of-work.js';
import {
  PostgreSqlReportUnitOfWork,
} from './infrastructure/persistence/postgres-report-unit-of-work.js';
import {
  PostgreSqlReportNumberGenerator,
} from './infrastructure/persistence/postgres-report-number-generator.js';
import {
  createReportDataSource,
} from './infrastructure/persistence/data-source.js';
import {
  FindReportsByReporterContactService,
  HmacReporterContactLookupHasher,
} from './application/reporter-contact-lookup.service.js';
import {
  DynamicAssignmentService,
  defaultDynamicResources,
} from './domain/dynamic-assignment.js';
import type {
  Clock,
  IdGenerator,
  ReportNumberGenerator,
} from './application/ports.js';

export * from './application/create-report.service.js';
export * from './application/admin-report.service.js';
export * from './application/public-follow-up.service.js';
export * from './application/public-tracking.service.js';
export * from './application/report-workflow.service.js';
export * from './application/supervisor-audit.service.js';
export * from './application/public-feedback.service.js';
export * from './application/ports.js';
export * from './domain/report-policy.js';
export * from './domain/report.js';
export * from './domain/public-report-follow-up.js';
export * from './domain/public-report-feedback.js';
export * from './domain/report-workflow.js';
export * from './domain/dynamic-assignment.js';
export * from './domain/weekly-capacity.js';
export * from './infrastructure/in-memory-unit-of-work.js';
export * from './location/report-coordinate.js';
export * from './location/reverse-geocode.service.js';
export * from './location/postgres-coordinate.mapper.js';
export * from './infrastructure/persistence/report-location.entity.js';
export * from './infrastructure/persistence/public-report-follow-up.entity.js';
export * from './infrastructure/persistence/public-report-feedback.entity.js';
export * from './infrastructure/persistence/data-source.js';
export * from './infrastructure/persistence/report-location.reader.js';
export * from './infrastructure/persistence/postgres-report-unit-of-work.js';
export * from
  './infrastructure/persistence/postgres-report-number-generator.js';
export * from './infrastructure/persistence/postgres-query.js';
export * from './application/reporter-contact-lookup.service.js';

class SystemClock implements Clock {
  /** Resolves now for system clock. */
  now(): string {
    return new Date().toISOString();
  }
}

class UuidGenerator implements IdGenerator {
  /** Resolves next for UUID generator. */
  next(): string {
    return randomUUID();
  }
}

class SequentialReportNumberGenerator implements ReportNumberGenerator {
  private year = new Date().getUTCFullYear();
  private sequence = 1;

  /** Resolves next for sequential report number generator. */
  next(): string {
    const currentYear = new Date().getUTCFullYear();
    if (currentYear !== this.year) {
      this.year = currentYear;
      this.sequence = 1;
    }
    const number = String(this.sequence++).padStart(6, '0');
    return `LP-${this.year}-${number}`;
  }
}

/** Creates in memory report runtime. */
export function createInMemoryReportRuntime(
  options: { clock?: Clock; contactLookupSecret?: string } = {},
) {
  const unitOfWork = new InMemoryReportUnitOfWork();
  return createReportRuntime(
    unitOfWork,
    new SequentialReportNumberGenerator(),
    options,
  );
}

/** Creates postgre SQL report runtime. */
export async function createPostgreSqlReportRuntime(
  options: {
    clock?: Clock;
    contactLookupSecret?: string;
    runMigrations?: boolean;
  } = {},
) {
  const dataSource = createReportDataSource();
  try {
    await dataSource.initialize();
    const runMigrations =
      options.runMigrations ??
        process.env.RUN_DATABASE_MIGRATIONS === 'true';
    if (runMigrations) await dataSource.runMigrations(
      { transaction: 'all' },
    );
    if (await dataSource.showMigrations()) {
      throw new Error(
        'Database memiliki migration tertunda. Jalankan npm run ' +
          'db:migrate sebelum memulai API.',
      );
    }
  } catch (error) {
    if (dataSource.isInitialized) await dataSource.destroy();
    throw error;
  }
  const unitOfWork = new PostgreSqlReportUnitOfWork(dataSource);
  // Sessions, rate limits and synchronous assignment read projections are
  // process-local.
  // Hold a dedicated PostgreSQL advisory lock for this process lifetime:
  // fail closed
  // if a second writer is started, rather than silently serving stale
  // permissions.
  const writerLease = dataSource.createQueryRunner();
  await writerLease.connect();
  const lease = (await writerLease.query(
    'SELECT pg_try_advisory_lock(741923601) AS acquired',
  )) as Array<{ acquired: boolean }>;
  if (!lease[0]?.acquired) {
    await writerLease.release();
    await dataSource.destroy();
    throw new Error(
      'SIPFAS pilot hanya mendukung satu proses API. Hentikan API lama ' +
        'sebelum menjalankan penggantinya.',
    );
  }
  const runtime = createReportRuntime(
    unitOfWork,
    new PostgreSqlReportNumberGenerator(dataSource),
    options,
  );
  try {
    await runtime.dynamicAssignment.hydrate();
  } catch (error) {
    await writerLease.query('SELECT pg_advisory_unlock(741923601)');
    await writerLease.release();
    await dataSource.destroy();
    throw error;
  }
  return {
    ...runtime,
    dataSource,
    writerLease,
  };
}

/** Creates report runtime. */
function createReportRuntime(
  unitOfWork: InMemoryReportUnitOfWork | PostgreSqlReportUnitOfWork,
  reportNumbers: ReportNumberGenerator,
  options: { clock?: Clock; contactLookupSecret?: string },
) {
  const ids = new UuidGenerator();
  const clock = options.clock ?? new SystemClock();
  const contactLookupSecret =
    options.contactLookupSecret ??
      'local-development-contact-lookup-secret';
  const contactLookupHasher = new HmacReporterContactLookupHasher(
    contactLookupSecret,
  );
  const service = new CreateReportService(
    unitOfWork,
    ids,
    reportNumbers,
    clock,
    new ReportPolicy(),
    contactLookupHasher,
  );
  const feedback = new PublicFeedbackService(
    unitOfWork,
    clock,
    ids,
  );
  const dynamicAssignment = new DynamicAssignmentService(
    unitOfWork,
    clock,
    ids,
    defaultDynamicResources,
  );
  /** Checks for dynamic read scope. */
  const hasDynamicReadScope = (
    actor: Parameters<DynamicAssignmentService['hasScopedReportAccess']>[0],
    reportId: string,
  ) => dynamicAssignment.hasScopedReportAccess(actor, reportId);
  const admin = new AdminReportService(
    unitOfWork,
    clock,
    ids,
    feedback,
    hasDynamicReadScope,
    (
      actor,
      reportId,
    ) => dynamicAssignment.listWorkstreams(actor, reportId),
  );
  const publicFollowUps = new PublicFollowUpService(
    unitOfWork,
    clock,
    ids,
  );
  const publicTracking = new GetPublicTrackingReportDetailService(
    unitOfWork,
    undefined,
    undefined,
    undefined,
    dynamicAssignment,
  );
  const workflow = new ReportWorkflowService(
    unitOfWork,
    clock,
    ids,
    feedback,
    hasDynamicReadScope,
  );
  const audit = new SupervisorAuditService(unitOfWork, unitOfWork);
  const contactLookup = new FindReportsByReporterContactService(
    unitOfWork,
    contactLookupHasher,
  );
  return {
    service,
    admin,
    publicFollowUps,
    publicTracking,
    feedback,
    workflow,
    dynamicAssignment,
    audit,
    unitOfWork,
    contactLookup,
    contactLookupHasher,
  };
}
