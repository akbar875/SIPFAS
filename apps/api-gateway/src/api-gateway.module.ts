import { Module } from '@nestjs/common';
import {
  createRecoveryLinkDelivery,
} from './recovery-link-delivery.js';
import {
  AdminReportService,
  CreateReportService,
  DynamicAssignmentService,
  GetPublicTrackingReportDetailService,
  PublicFeedbackService,
  PublicFollowUpService,
  ReportWorkflowService,
  SupervisorAuditService,
  createGeocodingRuntime,
  ReverseGeocodeService,
  createInMemoryReportRuntime,
  createPostgreSqlReportRuntime,
  postgresSql,
} from '@sipfas/report-service';
import {
  createInMemoryIdentityRuntime,
  createPostgreSqlIdentityRuntime,
  AdminSessionService,
} from '@sipfas/identity-service';
import {
  HmacRecoveryCodeHasher,
  HmacRecoveryLinkTokenHasher,
  InMemoryRecoveryChallengeRepository,
  InMemoryRecoveryCodeDelivery,
  InMemoryRecoveryGrantRepository,
  IssueTrackingTicketService,
  OpenTrackingReportByContactService,
  PostgreSqlRecoveryChallengeRepository,
  PostgreSqlRecoveryGrantRepository,
  SecureRecoveryCodeGenerator,
  SecureRecoveryLinkTokenGenerator,
  StartTrackingRecoveryLinkService,
  StartTrackingRecoveryService,
  UnavailableRecoveryCodeDelivery,
  VerifyTrackingRecoveryLinkService,
  VerifyTrackingRecoveryService,
  VerifyTrackingTicketService,
  createInMemoryTrackingRuntime,
  createPostgreSqlTrackingRuntime,
} from '@sipfas/tracking-service';
import {
  FileSystemPrivateObjectStorage,
  InMemoryPrivateObjectStorage,
  PostgreSqlMediaContentRepository,
  PostgreSqlMediaObjectRepository,
  ValidateAndStoreMediaService,
} from '@sipfas/media-service';
import {
  InMemoryNotificationStore,
  PostgreSqlNotificationStore,
  PublicReportFollowUpNotificationConsumer,
  ReportCreatedNotificationConsumer,
  ReportStatusNotificationConsumer,
  WorkflowNotificationConsumer,
} from '@sipfas/notification-service';
import { DomainError } from '@sipfas/shared-types';
import {
  AdminAuthController,
} from './admin-auth.controller.js';
import {
  AdminReportController,
} from './admin-report.controller.js';
import { ApiErrorFilter } from './api-error.filter.js';
import { HealthController } from './health.controller.js';
import {
  PublicReportController,
} from './public-report.controller.js';
import {
  PublicTrackingController,
} from './public-tracking.controller.js';
import {
  PublicMediaController,
} from './public-media.controller.js';
import {
  PublicTrackingMediaController,
} from './public-tracking-media.controller.js';
import {
  RoleDashboardController,
} from './role-dashboard.controller.js';
import {
  RoleReportsController,
} from './role-reports.controller.js';
import { AuditLogController } from './audit-log.controller.js';
import {
  SupervisorAuditController,
} from './supervisor-audit.controller.js';
import {
  PublicGeocodingController,
} from './public-geocoding.controller.js';
import {
  InternalMapController,
} from './internal-map.controller.js';
import {
  AdminNotificationController,
} from './admin-notification.controller.js';
import {
  ReportWorkflowController,
} from './report-workflow.controller.js';
import {
  InternalMediaController,
} from './internal-media.controller.js';
import { WorkflowDirectory } from './workflow-directory.js';
import { OperationsStore } from './operations-store.js';
import {
  AdminOperationsController,
} from './admin-operations.controller.js';
import {
  InternalAnalyticsController,
} from './internal-analytics.controller.js';
import {
  ServiceOperationsController,
  emptyServiceOperations,
} from './service-operations.controller.js';
import {
  loadInternalIdentities,
  loadFieldResources,
} from './operational-configuration.js';
import {
  NotificationOutboxDispatcher,
} from './notification-outbox.dispatcher.js';
import {
  AdminFeedbackController,
  PublicFeedbackController,
  PublicTrackingFeedbackController,
} from './public-feedback.controller.js';
import {
  DynamicAssignmentController,
} from './dynamic-assignment.controller.js';
import {
  ObservabilityModule,
} from './observability/observability.module.js';
import {
  validateRuntimeConfiguration,
} from './runtime-configuration.js';
import type {
  RuntimeDependencyHealth,
} from './health.controller.js';

const runtimeConfiguration = validateRuntimeConfiguration();
const trackingSecret =
  process.env.TRACKING_TOKEN_HMAC_SECRET ??
  (runtimeConfiguration.environment === 'production'
    ? ''
    : 'local-development-tracking-secret');
const contactLookupSecret =
  process.env.CONTACT_LOOKUP_HMAC_SECRET ??
  trackingSecret ??
  'local-development-contact-lookup-secret';
const reportRuntime = process.env.DATABASE_URL
  ? await createPostgreSqlReportRuntime({
    contactLookupSecret,
  })
  : createInMemoryReportRuntime({ contactLookupSecret });
const reportDataSource =
  'dataSource' in reportRuntime
    ? (reportRuntime.dataSource as {
        query(
          sql: string,
          parameters?: unknown[],
        ): Promise<unknown>;
      })
    : null;
const sqlExecutor = reportDataSource
  ? {
      /** Runs the supplied database query and returns the result. */
      query: (
        sql: string,
        parameters: readonly unknown[] = [],
      ) =>
        reportDataSource.query(postgresSql(sql), [...parameters]),
    }
  : null;
const trackingRuntime = trackingSecret
  ? sqlExecutor
    ? createPostgreSqlTrackingRuntime(trackingSecret, sqlExecutor)
    : createInMemoryTrackingRuntime(trackingSecret)
  : undefined;
const identityUsers = loadInternalIdentities(
  process.env.INTERNAL_IDENTITIES_FILE,
);
const identityConfig = identityUsers ? {
  users: identityUsers,
} : {};
const identityRuntime = sqlExecutor
  ? await createPostgreSqlIdentityRuntime(
    identityConfig,
    sqlExecutor,
  )
  : createInMemoryIdentityRuntime(identityConfig);
const operationsStore = new OperationsStore(
  sqlExecutor ?? undefined,
);
const workflowDirectory = new WorkflowDirectory(operationsStore);
reportRuntime.dynamicAssignment.configureCapacityPolicy(
  async (agencyId) =>
    (await operationsStore.get(
      `SERVICE_OPERATIONS:${agencyId}`,
      emptyServiceOperations,
    )).value
      .capacity,
);
const fieldResources = loadFieldResources(
  process.env.FIELD_RESOURCES_FILE,
);
if (fieldResources) {
  for (const resource of fieldResources) {
    await workflowDirectory.assertRouting(
      resource.agencyId,
      resource.organizationalUnitId,
    );
    if (
      resource.active &&
      !identityRuntime.service
        .listActiveOfficers(resource.agencyId)
        .some((officer) => officer.id === resource.userId)
    )
      throw new Error(
        (
          "Resource aktif harus terhubung ke akun petugas aktif pada " +
          "instansi yang sama."
        ),
      );
  }
  reportRuntime.dynamicAssignment.configureResources(fieldResources);
}
const fileStorage = process.env.OBJECT_STORAGE_PATH
  ? new FileSystemPrivateObjectStorage(
    process.env.OBJECT_STORAGE_PATH,
  )
  : null;
const MediaRepository = runtimeConfiguration.storeMediaInDatabase
  ? PostgreSqlMediaContentRepository
  : PostgreSqlMediaObjectRepository;
const mediaRuntime = new ValidateAndStoreMediaService(
  fileStorage ?? new InMemoryPrivateObjectStorage(),
  sqlExecutor ? new MediaRepository(sqlExecutor) : undefined,
);
const notificationStore = sqlExecutor
  ? new PostgreSqlNotificationStore(sqlExecutor)
  : new InMemoryNotificationStore();
const publicFollowUpNotificationConsumer =
  new PublicReportFollowUpNotificationConsumer(notificationStore);
const reportCreatedNotificationConsumer = new ReportCreatedNotificationConsumer(
  notificationStore,
);
const reportStatusNotificationConsumer = new ReportStatusNotificationConsumer(
  notificationStore,
);
const workflowNotificationConsumer = new WorkflowNotificationConsumer(
  notificationStore,
);
const notificationDispatcher = new NotificationOutboxDispatcher(
  sqlExecutor,
  identityRuntime.service,
  reportCreatedNotificationConsumer,
  reportStatusNotificationConsumer,
  workflowNotificationConsumer,
  publicFollowUpNotificationConsumer,
);
const geocodingRuntime = createGeocodingRuntime();
const databaseHealth =
  reportRuntime.unitOfWork as { healthCheck?: () => Promise<boolean> };
const runtimeHealth: RuntimeDependencyHealth = {
  databaseConfigured: reportDataSource !== null,
  /** Provides the database operation used by this runtime or test. */
  database: async () => (reportDataSource
    ? (databaseHealth.healthCheck?.() ?? false)
    : false),
  objectStorageConfigured: fileStorage !== null && sqlExecutor !== null,
  /** Resolves object storage for API gateway. */
  objectStorage: async () => (fileStorage
    ? fileStorage.healthCheck()
    : false),
  redisConfigured: Boolean(process.env.REDIS_URL),
  rabbitMqConfigured: Boolean(process.env.RABBITMQ_URL),
  configuration: runtimeConfiguration,
};
const verifyTrackingTicket = trackingRuntime?.verify ?? {
  /** Executes API gateway data for the caller. */
  execute: async () => {
    throw new DomainError(
      'TRACKING_NOT_CONFIGURED',
      'Tracking service belum dikonfigurasi.',
    );
  },
  /** Validates require active session input used by API gateway. */
  requireActiveSession: async () => {
    throw new DomainError(
      'TRACKING_NOT_CONFIGURED',
      'Tracking service belum dikonfigurasi.',
    );
  },
};
const issueTrackingTicket = trackingRuntime?.issue ?? {
  /** Executes API gateway data for the caller. */
  execute: async () => {
    throw new DomainError(
      'TRACKING_NOT_CONFIGURED',
      'Tracking service belum dikonfigurasi.',
    );
  },
};
const recoveryCodeSecret =
  process.env.RECOVERY_CODE_HMAC_SECRET ??
  (runtimeConfiguration.environment === 'production'
    ? ''
    : 'local-development-recovery-secret');
const recoveryDelivery =
  runtimeConfiguration.environment === 'production'
    ? new UnavailableRecoveryCodeDelivery()
    : new InMemoryRecoveryCodeDelivery();
const recoveryLinkSecret =
  process.env.RECOVERY_LINK_HMAC_SECRET ??
  (runtimeConfiguration.environment === 'development' ||
  runtimeConfiguration.environment === 'test'
    ? 'local-development-recovery-link-secret'
    : '');
const recoveryLinkDelivery = createRecoveryLinkDelivery(
  runtimeConfiguration.environment,
);
const recoveryChallengeRepository = sqlExecutor
  ? new PostgreSqlRecoveryChallengeRepository(sqlExecutor)
  : new InMemoryRecoveryChallengeRepository();
const recoveryGrantRepository = sqlExecutor
  ? new PostgreSqlRecoveryGrantRepository(sqlExecutor)
  : new InMemoryRecoveryGrantRepository();
const startRecovery =
  trackingRuntime && recoveryCodeSecret
    ? new StartTrackingRecoveryService(
        recoveryChallengeRepository,
        reportRuntime.contactLookup,
        new SecureRecoveryCodeGenerator(),
        new HmacRecoveryCodeHasher(recoveryCodeSecret),
        recoveryDelivery,
        trackingRuntime.clock,
        trackingRuntime.ids,
      )
    : {
        /** Executes API gateway data for the caller. */
        execute: async () => {
          throw new DomainError(
            'TRACKING_NOT_CONFIGURED',
            'Tracking service belum dikonfigurasi.',
          );
        },
      };
const verifyRecovery =
  trackingRuntime && recoveryCodeSecret
    ? new VerifyTrackingRecoveryService(
        recoveryChallengeRepository,
        recoveryGrantRepository,
        trackingRuntime.rotate,
        reportRuntime.publicTracking,
        new HmacRecoveryCodeHasher(recoveryCodeSecret),
        trackingRuntime.clock,
        trackingRuntime.ids,
      )
    : {
        /** Executes API gateway data for the caller. */
        execute: async () => {
          throw new DomainError(
            'TRACKING_NOT_CONFIGURED',
            'Tracking service belum dikonfigurasi.',
          );
        },
        /** Selects API gateway data for the caller. */
        select: async () => {
          throw new DomainError(
            'TRACKING_NOT_CONFIGURED',
            'Tracking service belum dikonfigurasi.',
          );
        },
      };
const recoveryLinkTokenHasher = recoveryLinkSecret
  ? new HmacRecoveryLinkTokenHasher(recoveryLinkSecret)
  : null;
const startRecoveryLink =
  trackingRuntime && recoveryLinkTokenHasher
    ? new StartTrackingRecoveryLinkService(
        recoveryChallengeRepository,
        reportRuntime.contactLookup,
        new SecureRecoveryLinkTokenGenerator(),
        recoveryLinkTokenHasher,
        recoveryLinkDelivery,
        trackingRuntime.clock,
        trackingRuntime.ids,
      )
    : {
        /** Executes API gateway data for the caller. */
        execute: async () => {
          throw new DomainError(
            'TRACKING_NOT_CONFIGURED',
            'Tracking service belum dikonfigurasi.',
          );
        },
      };
const openTrackingByContact = trackingRuntime
  ? new OpenTrackingReportByContactService(
      reportRuntime.contactLookup,
      trackingRuntime.openReportSession,
      reportRuntime.publicTracking,
    )
  : {
      /** Executes API gateway data for the caller. */
      execute: async () => {
        throw new DomainError(
          'TRACKING_NOT_CONFIGURED',
          'Tracking service belum dikonfigurasi.',
        );
      },
    };
const verifyRecoveryLink =
  trackingRuntime && recoveryLinkTokenHasher
    ? new VerifyTrackingRecoveryLinkService(
        recoveryChallengeRepository,
        recoveryGrantRepository,
        trackingRuntime.rotate,
        reportRuntime.publicTracking,
        recoveryLinkTokenHasher,
        trackingRuntime.clock,
        trackingRuntime.ids,
      )
    : {
        /** Executes API gateway data for the caller. */
        execute: async () => {
          throw new DomainError(
            'TRACKING_NOT_CONFIGURED',
            'Tracking service belum dikonfigurasi.',
          );
        },
      };

@Module({
  imports: [ObservabilityModule],
  controllers: [
    HealthController,
    PublicReportController,
    PublicTrackingController,
    PublicMediaController,
    PublicTrackingMediaController,
    PublicGeocodingController,
    InternalMapController,
    RoleDashboardController,
    RoleReportsController,
    AdminAuthController,
    AdminReportController,
    AuditLogController,
    SupervisorAuditController,
    AdminNotificationController,
    ReportWorkflowController,
    InternalMediaController,
    PublicTrackingFeedbackController,
    PublicFeedbackController,
    AdminFeedbackController,
    DynamicAssignmentController,
    AdminOperationsController,
    InternalAnalyticsController,
    ServiceOperationsController,
  ],
  providers: [
    {
      provide: 'RUNTIME_LIFECYCLE',
      useValue: {
        /**
         * Prepares API gateway module when its NestJS module is
         * initialized.
         */
        onModuleInit() {
          notificationDispatcher.start();
        },
        /**
         * Releases API gateway module resources when the application shuts
         * down.
         */
        async onApplicationShutdown() {
          await notificationDispatcher.stop();
          if ('writerLease' in reportRuntime) {
            const persistent = reportRuntime as Awaited<
              ReturnType<typeof createPostgreSqlReportRuntime>
            >;
            await persistent.writerLease.query(
              'SELECT pg_advisory_unlock(741923601)',
            );
            await persistent.writerLease.release();
            await persistent.dataSource.destroy();
          }
        },
      },
    },
    {
      provide: CreateReportService,
      useValue: reportRuntime.service,
    },
    {
      provide: AdminReportService,
      useValue: reportRuntime.admin,
    },
    {
      provide: PublicFollowUpService,
      useValue: reportRuntime.publicFollowUps,
    },
    {
      provide: GetPublicTrackingReportDetailService,
      useValue: reportRuntime.publicTracking,
    },
    {
      provide: ReportWorkflowService,
      useValue: reportRuntime.workflow,
    },
    {
      provide: DynamicAssignmentService,
      useValue: reportRuntime.dynamicAssignment,
    },
    {
      provide: WorkflowDirectory,
      useValue: workflowDirectory,
    },
    { provide: OperationsStore, useValue: operationsStore },
    {
      provide: AdminSessionService,
      useValue: identityRuntime.service,
    },
    {
      provide: VerifyTrackingTicketService,
      useValue: verifyTrackingTicket,
    },
    {
      provide: IssueTrackingTicketService,
      useValue: issueTrackingTicket,
    },
    {
      provide: StartTrackingRecoveryService,
      useValue: startRecovery,
    },
    {
      provide: VerifyTrackingRecoveryService,
      useValue: verifyRecovery,
    },
    {
      provide: OpenTrackingReportByContactService,
      useValue: openTrackingByContact,
    },
    {
      provide: StartTrackingRecoveryLinkService,
      useValue: startRecoveryLink,
    },
    {
      provide: VerifyTrackingRecoveryLinkService,
      useValue: verifyRecoveryLink,
    },
    {
      provide: 'NOTIFICATION_STORE',
      useValue: notificationStore,
    },
    {
      provide: PublicReportFollowUpNotificationConsumer,
      useValue: publicFollowUpNotificationConsumer,
    },
    {
      provide: ReportCreatedNotificationConsumer,
      useValue: reportCreatedNotificationConsumer,
    },
    {
      provide: ReportStatusNotificationConsumer,
      useValue: reportStatusNotificationConsumer,
    },
    {
      provide: WorkflowNotificationConsumer,
      useValue: workflowNotificationConsumer,
    },
    {
      provide: ValidateAndStoreMediaService,
      useValue: mediaRuntime,
    },
    {
      provide: ReverseGeocodeService,
      useValue: geocodingRuntime.service,
    },
    {
      provide: 'AUDIT_READER',
      useValue: reportRuntime.unitOfWork,
    },
    {
      provide: SupervisorAuditService,
      useValue: reportRuntime.audit,
    },
    {
      provide: PublicFeedbackService,
      useValue: reportRuntime.feedback,
    },
    { provide: 'RUNTIME_HEALTH', useValue: runtimeHealth },
    ApiErrorFilter,
  ],
})
export class ApiGatewayModule {}
