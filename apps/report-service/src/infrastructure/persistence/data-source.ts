import { DataSource } from 'typeorm';
import {
  StoreMediaContent1880000000000,
} from './migrations/1880000000000-StoreMediaContent.js';
import {
  CreateMfaReplayProtection1870000000000,
} from './migrations/1870000000000-CreateMfaReplayProtection.js';
import {
  CreateAdminOperations1860000000000,
} from './migrations/1860000000000-CreateAdminOperations.js';
import {
  ReportLocationRecord,
} from './report-location.entity.js';
import {
  CreateReportLocations1710000000000,
} from './migrations/1710000000000-CreateReportLocations.js';
import {
  ReportPublicFollowUpRecord,
} from './public-report-follow-up.entity.js';
import {
  CreatePublicReportFollowUps1760000000000,
} from './migrations/1760000000000-CreatePublicReportFollowUps.js';
import {
  CreateOperationalWorkflow1790000000000,
} from './migrations/1790000000000-CreateOperationalWorkflow.js';
import {
  PublicReportFeedbackRecord,
} from './public-report-feedback.entity.js';
import {
  CreatePublicReportFeedback1810000000000,
} from './migrations/1810000000000-CreatePublicReportFeedback.js';
import {
  CreateDynamicAssignmentWorkflow1820000000000,
} from './migrations/1820000000000-CreateDynamicAssignmentWorkflow.js';
import {
  AddDynamicProcessMedia1830000000000,
} from './migrations/1830000000000-AddDynamicProcessMedia.js';
import {
  HardenTrackingSessions1840000000000,
} from './migrations/1840000000000-HardenTrackingSessions.js';
import {
  AddPublicFeedbackPhoto1850000000000,
} from './migrations/1850000000000-AddPublicFeedbackPhoto.js';
import {
  CreateReportCore1700000000000,
} from './migrations/1700000000000-CreateReportCore.js';

/**
 * Explicit migration-only configuration; production must not use
 * synchronize.
 */
export function createReportDataSource(): DataSource {
  const environment =
    process.env.SIPFAS_ENVIRONMENT ?? process.env.NODE_ENV ??
      'development';
  return new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL ??
      'postgresql://localhost/sipfas_report',
    entities: [
      ReportLocationRecord,
      ReportPublicFollowUpRecord,
      PublicReportFeedbackRecord,
    ],
    migrations: [
      CreateMfaReplayProtection1870000000000,
      CreateReportCore1700000000000,
      CreateReportLocations1710000000000,
      CreatePublicReportFollowUps1760000000000,
      CreateOperationalWorkflow1790000000000,
      CreatePublicReportFeedback1810000000000,
      CreateDynamicAssignmentWorkflow1820000000000,
      AddDynamicProcessMedia1830000000000,
      HardenTrackingSessions1840000000000,
      AddPublicFeedbackPhoto1850000000000,
      CreateAdminOperations1860000000000,
      StoreMediaContent1880000000000,
    ],
    synchronize: false,
    migrationsRun: false,
    // Give local PostgreSQL containers time to finish starting; keep a
    // short bound outside dev.
    connectTimeoutMS: environment === 'development'
      ? 600_000
      : 10_000,
    applicationName: 'sipfas-report-service',
  });
}
