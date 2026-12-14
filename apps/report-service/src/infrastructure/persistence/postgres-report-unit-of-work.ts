import {
  DomainError,
  type EventEnvelope,
  type PublicReportDto,
} from '@sipfas/shared-types';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { DataSource, QueryRunner } from 'typeorm';
import type {
  AuditEntry,
  FollowUpSubmissionRecord,
  IdempotencyRecord,
  PublicFeedbackSubmissionRecord,
  ReportTransaction,
  ReportUnitOfWork,
  ReporterContactLookupRecord,
  WorkflowMutationRecord,
} from '../../application/ports.js';
import {
  Report,
  type ReportSnapshot,
} from '../../domain/report.js';
import {
  PublicReportFollowUp,
  type PublicReportFollowUpSnapshot,
} from '../../domain/public-report-follow-up.js';
import {
  PublicReportFeedback,
  type PublicReportFeedbackSnapshot,
} from '../../domain/public-report-feedback.js';
import {
  WorkSubmission,
  type TimelineEventSnapshot,
  type WorkSubmissionSnapshot,
} from '../../domain/report-workflow.js';
import { postgresQuery } from './postgres-query.js';

type SqlRow = Record<string, unknown>;

export class PostgreSqlReportUnitOfWork implements ReportUnitOfWork {
  private readonly context = new AsyncLocalStorage<ReportTransaction>();
  /**
   * Initializes the dependencies and starting state for postgre SQL report
   * unit of work.
   */
  constructor(private readonly dataSource: DataSource) {}

  /** Executes postgre SQL report unit of work data for the caller. */
  async execute<T>(
    work: (transaction: ReportTransaction) => Promise<T>,
  ): Promise<T> {
    const nested = this.context.getStore();
    if (nested) return work(nested);
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    // Serializable transactions make absent idempotency keys and timeline
    // sequence ranges safe
    // across instances.
    await runner.startTransaction('SERIALIZABLE');
    try {
      const transaction = createTransaction(runner);
      const result = await this.context.run(
        transaction,
        () => work(transaction),
      );
      await runner.commitTransaction();
      return result;
    } catch (error) {
      await runner.rollbackTransaction();
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        ['40001', '40P01'].includes(String(error.code))
      )
        throw new DomainError(
          'STATE_TRANSITION_CONFLICT',
          'Data sedang berubah. Muat ulang dan ulangi permintaan.',
        );
      throw error;
    } finally {
      await runner.release();
    }
  }

  /** Returns audit entries. */
  async getAuditEntries(): Promise<readonly AuditEntry[]> {
    const rows = (await this.dataSource.query(`
      SELECT event_id, actor_id, actor_role, action, resource_type, resource_id,
             request_id, previous_state, next_state, result, reason_summary,
             safe_metadata, created_at
      FROM report_audit_log
      ORDER BY created_at ASC, event_id ASC
    `)) as SqlRow[];
    return rows.map(mapAuditEntry);
  }

  /** Reports the readiness of the service and its required dependencies. */
  async healthCheck(): Promise<boolean> {
    try {
      await this.dataSource.query('SELECT 1 AS healthy');
      return true;
    } catch {
      return false;
    }
  }
}

/** Creates transaction. */
function createTransaction(runner: QueryRunner): ReportTransaction {
  return {
    dynamicState: {
      /** Loads postgres report unit of work data for the caller. */
      load: async () => {
        const rows = (await runner.query(
          (
            "SELECT snapshot FROM dynamic_assignment_state WHERE id = 1 " +
            "FOR UPDATE"
          ),
        )) as Array<{ snapshot: unknown }>;
        if (!rows[0])
          throw new Error(
            'State penugasan persisten tidak ditemukan. Pulihkan database ' +
              'sebelum menerima mutasi.',
          );
        return rows[0].snapshot;
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (snapshot) => {
        const result = (await runner.query(
          (
            "UPDATE dynamic_assignment_state SET snapshot = $1::jsonb " +
            "WHERE id = 1 RETURNING id"
          ),
          [JSON.stringify(snapshot)],
          true,
        )) as { affected?: number };
        if (result.affected !== 1)
          throw new Error(
            'State penugasan persisten tidak dapat disimpan.',
          );
      },
    },
    reports: {
      /** Looks up postgres report unit of work records by ID. */
      findById: async (id) => {
        const rows = await queryRows(
          runner,
          'SELECT snapshot FROM reports WHERE id = ? LIMIT 1',
          [id],
        );
        return rows[0]
          ? Report.rehydrate(
            parseJson<ReportSnapshot>(rows[0].snapshot),
          )
          : null;
      },
      /** Looks up all. */
      findAll: async () => {
        const rows = await queryRows(
          runner,
          'SELECT snapshot FROM reports ORDER BY created_at DESC, id DESC',
        );
        return rows.map((row) =>
          Report.rehydrate(parseJson<ReportSnapshot>(row.snapshot)),
        );
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (report) => {
        const snapshot = report.toSnapshot();
        await postgresQuery(
          runner,
          `
            INSERT INTO reports (
              id, report_number, category_id, status, priority, department_id,
                division_id,
              assigned_officer_id, is_overdue, created_at, updated_at, snapshot,
              admin_attention_at, last_public_follow_up_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              report_number = EXCLUDED.report_number,
                category_id = EXCLUDED.category_id,
              status = EXCLUDED.status, priority = EXCLUDED.priority,
                department_id =
                EXCLUDED.department_id,
              division_id = EXCLUDED.division_id, assigned_officer_id =
                EXCLUDED.assigned_officer_id,
              is_overdue = EXCLUDED.is_overdue, updated_at =
                EXCLUDED.updated_at, snapshot =
                EXCLUDED.snapshot,
              admin_attention_at = EXCLUDED.admin_attention_at,
                last_public_follow_up_at =
                EXCLUDED.last_public_follow_up_at
          `,
          [
            snapshot.id,
            snapshot.reportNumber,
            snapshot.categoryId,
            snapshot.status,
            snapshot.priority,
            snapshot.departmentId,
            snapshot.divisionId,
            snapshot.assignedOfficerId,
            snapshot.isOverdue,
            toDbDate(snapshot.createdAt),
            toDbDate(snapshot.updatedAt),
            JSON.stringify(snapshot),
            toDbDate(snapshot.adminAttentionAt),
            toDbDate(snapshot.lastPublicFollowUpAt),
          ],
        );
        await postgresQuery(
          runner,
          `
            INSERT INTO report_locations (
              id, report_id, location, full_address, location_detail,
                geocode_status,
                created_at, updated_at
            ) VALUES (?, ?, ST_SetSRID(ST_MakePoint(?, ?), 4326), ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              location = EXCLUDED.location, full_address =
                EXCLUDED.full_address,
              location_detail = EXCLUDED.location_detail, geocode_status =
                EXCLUDED.geocode_status,
              updated_at = EXCLUDED.updated_at
          `,
          [
            snapshot.id,
            snapshot.id,
            snapshot.longitude,
            snapshot.latitude,
            snapshot.address ?? snapshot.locationDetail,
            snapshot.locationDetail,
            snapshot.geocodeStatus,
            toDbDate(snapshot.createdAt),
            toDbDate(snapshot.updatedAt),
          ],
        );
      },
    },
    reporterContacts: {
      /** Saves postgres report unit of work data for the caller. */
      save: async (record: ReporterContactLookupRecord) => {
        await postgresQuery(
          runner,
          `
            INSERT INTO reporter_contact_lookup (report_id, email_lookup_hash,
              phone_lookup_hash)
            VALUES (?, ?, ?)
            ON CONFLICT (report_id) DO UPDATE SET email_lookup_hash =
              EXCLUDED.email_lookup_hash, phone_lookup_hash =
                EXCLUDED.phone_lookup_hash
          `,
          [
            record.reportId,
            record.emailLookupHash,
            record.phoneLookupHash,
          ],
        );
      },
      /** Looks up report IDS. */
      findReportIds: async (channel, lookupHash) => {
        const column =
          channel === 'EMAIL'
            ? 'email_lookup_hash'
            : 'phone_lookup_hash';
        const rows = await queryRows(
          runner,
          `SELECT report_id FROM reporter_contact_lookup WHERE ${column} = ?`,
          [lookupHash],
        );
        return rows.map((row) => stringValue(row.report_id));
      },
    },
    idempotency: {
      /** Looks up postgres report unit of work records by key. */
      findByKey: async (key) => {
        const rows = await queryRows(
          runner,
          `
          SELECT idempotency_key, report_id, fingerprint, response_json
          FROM report_idempotency WHERE idempotency_key = ? LIMIT 1 FOR UPDATE
        `,
          [key],
        );
        const row = rows[0];
        return row
          ? ({
              key: stringValue(row.idempotency_key),
              reportId: stringValue(row.report_id),
              fingerprint: stringValue(row.fingerprint),
              response: parseJson<PublicReportDto>(
                row.response_json,
              ),
            } satisfies IdempotencyRecord)
          : null;
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (record) => {
        await postgresQuery(
          runner,
          `
            INSERT INTO report_idempotency (idempotency_key, report_id,
              fingerprint,
              response_json)
            VALUES (?, ?, ?, ?)
          `,
          [
            record.key,
            record.reportId,
            record.fingerprint,
            JSON.stringify(record.response),
          ],
        );
      },
    },
    outbox: {
      /** Appends postgres report unit of work data for the caller. */
      append: async (event) => {
        const aggregateId = aggregateIdFrom(event);
        await postgresQuery(
          runner,
          `
            INSERT INTO report_outbox (event_id, event_type, aggregate_id,
              occurred_at,
              envelope_json)
            VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
          `,
          [
            event.eventId,
            event.eventType,
            aggregateId,
            toDbDate(event.occurredAt),
            JSON.stringify(event),
          ],
        );
      },
    },
    audit: {
      /** Appends postgres report unit of work data for the caller. */
      append: async (entry) => {
        await postgresQuery(
          runner,
          `
            INSERT INTO report_audit_log (
              event_id, actor_id, actor_role, action, resource_type,
                resource_id,
              request_id, previous_state, next_state, result, reason_summary,
                safe_metadata,
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            entry.eventId,
            entry.actorId,
            entry.actorRole,
            entry.action,
            entry.resourceType,
            entry.resourceId,
            entry.requestId,
            entry.previousState ?? null,
            entry.nextState ?? null,
            entry.result ?? null,
            entry.reasonSummary ?? null,
            entry.safeMetadata ? JSON.stringify(
              entry.safeMetadata,
            ) : null,
            toDbDate(entry.createdAt),
          ],
        );
      },
    },
    publicFollowUps: {
      /** Looks up postgres report unit of work records by report ID. */
      findByReportId: async (reportId) => {
        const rows = await queryRows(
          runner,
          `
          SELECT id, report_id, reason_code, note, submitted_at, created_at
          FROM report_public_follow_ups WHERE report_id = ? ORDER BY
            submitted_at ASC, id ASC
        `,
          [reportId],
        );
        return rows.map(
          (row) => PublicReportFollowUp.rehydrate(mapFollowUp(row)),
        );
      },
      /** Looks up latest by report ID. */
      findLatestByReportId: async (reportId) => {
        const rows = await queryRows(
          runner,
          `
            SELECT id, report_id, reason_code, note, submitted_at, created_at
            FROM report_public_follow_ups WHERE report_id = ? ORDER BY
              submitted_at DESC, id
              DESC LIMIT 1
          `,
          [reportId],
        );
        return rows[0]
          ? PublicReportFollowUp.rehydrate(mapFollowUp(rows[0]))
          : null;
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (followUp) => {
        const value = followUp.toSnapshot();
        await postgresQuery(
          runner,
          `
            INSERT INTO report_public_follow_ups (id, report_id, reason_code,
              note,
              submitted_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET reason_code = EXCLUDED.reason_code,
              note =
              EXCLUDED.note, submitted_at = EXCLUDED.submitted_at
          `,
          [
            value.id,
            value.reportId,
            value.reasonCode,
            value.note,
            toDbDate(value.submittedAt),
            toDbDate(value.createdAt),
          ],
        );
      },
      /** Looks up submission by key. */
      findSubmissionByKey: async (key) => {
        const rows = await queryRows(
          runner,
          `
            SELECT idempotency_key, report_id, fingerprint, follow_up_id,
              submitted_at,
              next_eligible_at
            FROM public_follow_up_idempotency WHERE idempotency_key = ? LIMIT 1
              FOR UPDATE
          `,
          [key],
        );
        return rows[0] ? mapFollowUpSubmission(rows[0]) : null;
      },
      /** Saves submission. */
      saveSubmission: async (record) => {
        await postgresQuery(
          runner,
          `
            INSERT INTO public_follow_up_idempotency (
              idempotency_key, report_id, fingerprint, follow_up_id,
                submitted_at,
                next_eligible_at
            ) VALUES (?, ?, ?, ?, ?, ?)
          `,
          [
            record.key,
            record.reportId,
            record.fingerprint,
            record.followUpId,
            toDbDate(record.submittedAt),
            toDbDate(record.nextEligibleAt),
          ],
        );
      },
    },
    workSubmissions: {
      /** Looks up postgres report unit of work records by ID. */
      findById: async (id) => {
        const rows = await loadWorkSubmissions(
          runner,
          'ws.id = ?',
          [id],
        );
        return rows[0] ? WorkSubmission.rehydrate(rows[0]) : null;
      },
      /** Looks up postgres report unit of work records by report ID. */
      findByReportId: async (reportId) => {
        const rows = await loadWorkSubmissions(runner, 'ws.report_id = ?', [
          reportId,
        ]);
        return rows.map((value) => WorkSubmission.rehydrate(value));
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (submission) => {
        const value = submission.toSnapshot();
        await postgresQuery(
          runner,
          `
            INSERT INTO work_submissions (
              id, report_id, assignment_officer_id, version, submitted_by,
                result_note,
                submitted_at, supersedes_submission_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET result_note = EXCLUDED.result_note,
              submitted_at =
              EXCLUDED.submitted_at
          `,
          [
            value.submissionId,
            value.reportId,
            value.assignmentOfficerId,
            value.version,
            value.submittedBy,
            value.resultNote,
            toDbDate(value.submittedAt),
            value.supersedesSubmissionId,
          ],
        );
        await postgresQuery(
          runner,
          'DELETE FROM work_submission_media WHERE work_submission_id = ?',
          [value.submissionId],
        );
        for (const media of value.media) {
          await postgresQuery(
            runner,
            `
              INSERT INTO work_submission_media (work_submission_id, phase,
                media_object_id,
                sort_order)
              VALUES (?, ?, ?, ?)
            `,
            [
              value.submissionId,
              media.phase,
              media.mediaId,
              media.sortOrder,
            ],
          );
        }
        if (value.review) {
          await postgresQuery(
            runner,
            `
              INSERT INTO work_reviews (id, work_submission_id, reviewer_id,
                decision, note,
                reviewed_at)
              VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT (id) DO UPDATE SET decision = EXCLUDED.decision,
                note =
                EXCLUDED.note, reviewed_at = EXCLUDED.reviewed_at
            `,
            [
              value.submissionId,
              value.submissionId,
              null,
              value.review.decision,
              value.review.note,
              toDbDate(value.review.reviewedAt),
            ],
          );
        }
      },
    },
    timeline: {
      /** Looks up postgres report unit of work records by report ID. */
      findByReportId: async (reportId) => {
        const rows = await queryRows(
          runner,
          `
            SELECT id, report_id, sequence_no, event_type, label, note,
              occurred_at
            FROM report_timeline_events WHERE report_id = ? ORDER BY occurred_at
              ASC,
              sequence_no ASC
          `,
          [reportId],
        );
        return rows.map(mapTimeline);
      },
      /** Allocates the next sequence number for a report. */
      nextSequence: async (reportId) => {
        await queryRows(
          runner,
          'SELECT pg_advisory_xact_lock(hashtextextended(?, 0))',
          [reportId],
        );
        const rows = await queryRows(
          runner,
          `
          SELECT COALESCE(MAX(sequence_no), 0) + 1 AS next_sequence
          FROM report_timeline_events WHERE report_id = ?
        `,
          [reportId],
        );
        return numberValue(rows[0]?.next_sequence);
      },
      /** Appends postgres report unit of work data for the caller. */
      append: async (event) => {
        await postgresQuery(
          runner,
          `
          INSERT INTO report_timeline_events (
            id, report_id, sequence_no, event_type, label, note, occurred_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
        `,
          [
            event.eventId,
            event.reportId,
            event.sequenceNo,
            event.type,
            event.label,
            event.note,
            toDbDate(event.occurredAt),
          ],
        );
      },
    },
    workflowIdempotency: {
      /** Looks up postgres report unit of work data for the caller. */
      find: async (key) => {
        const rows = await queryRows(
          runner,
          `
          SELECT idempotency_key, action, resource_id, result_id, fingerprint
          FROM workflow_idempotency WHERE idempotency_key = ? LIMIT 1 FOR UPDATE
        `,
          [key],
        );
        return rows[0] ? mapWorkflowMutation(rows[0]) : null;
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (record) => {
        await postgresQuery(
          runner,
          `
            INSERT INTO workflow_idempotency (idempotency_key, action,
              resource_id, result_id,
              fingerprint)
            VALUES (?, ?, ?, ?, ?)
          `,
          [
            record.key,
            record.action,
            record.resourceId,
            record.resultId,
            record.fingerprint,
          ],
        );
      },
    },
    publicFeedback: {
      /** Looks up postgres report unit of work records by ID. */
      findById: async (id) => {
        const rows = await loadFeedback(
          runner,
          'id = ?',
          [id],
        );
        return rows[0]
          ? PublicReportFeedback.rehydrate(rows[0])
          : null;
      },
      /**
       * Looks up postgres report unit of work records by work submission
       * ID.
       */
      findByWorkSubmissionId: async (workSubmissionId) => {
        const rows = await loadFeedback(runner, 'work_submission_id = ?', [
          workSubmissionId,
        ]);
        return rows[0]
          ? PublicReportFeedback.rehydrate(rows[0])
          : null;
      },
      /** Looks up postgres report unit of work records by report ID. */
      findByReportId: async (reportId) => {
        const rows = await loadFeedback(
          runner,
          'report_id = ?',
          [reportId],
        );
        return rows.map(
          (value) => PublicReportFeedback.rehydrate(value),
        );
      },
      /** Looks up all. */
      findAll: async () => {
        const rows = await loadFeedback(runner, '1 = 1', []);
        return rows.map(
          (value) => PublicReportFeedback.rehydrate(value),
        );
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (feedback) => {
        const value = feedback.toSnapshot();
        await postgresQuery(
          runner,
          `
            INSERT INTO public_report_feedback (
              id, report_id, work_submission_id, rating, comment,
                photo_media_id,
                public_display_consent_at,
              feedback_status, moderation_status, submitted_at,
                moderated_by_user_id,
                moderated_at,
              moderation_reason, published_at, invalidated_at,
                invalidation_reason,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              rating = EXCLUDED.rating, comment = EXCLUDED.comment,
                photo_media_id =
                EXCLUDED.photo_media_id,
              public_display_consent_at = EXCLUDED.public_display_consent_at,
              feedback_status = EXCLUDED.feedback_status, moderation_status =
                EXCLUDED.moderation_status,
              moderated_by_user_id = EXCLUDED.moderated_by_user_id,
                moderated_at =
                EXCLUDED.moderated_at,
              moderation_reason = EXCLUDED.moderation_reason, published_at =
                EXCLUDED.published_at,
              invalidated_at = EXCLUDED.invalidated_at, invalidation_reason =
                EXCLUDED.invalidation_reason,
              updated_at = EXCLUDED.updated_at
          `,
          [
            value.id,
            value.reportId,
            value.workSubmissionId,
            value.rating,
            value.comment,
            value.photoMediaId,
            toDbDate(value.publicDisplayConsentAt),
            value.feedbackStatus,
            value.moderationStatus,
            toDbDate(value.submittedAt),
            value.moderatedByUserId,
            toDbDate(value.moderatedAt),
            value.moderationReason,
            toDbDate(value.publishedAt),
            toDbDate(value.invalidatedAt),
            value.invalidationReason,
            toDbDate(value.createdAt),
            toDbDate(value.updatedAt),
          ],
        );
      },
    },
    feedbackIdempotency: {
      /** Looks up postgres report unit of work records by key. */
      findByKey: async (key) => {
        const rows = await queryRows(
          runner,
          `
            SELECT idempotency_key, report_id, work_submission_id, fingerprint,
              feedback_id,
              response_json
            FROM public_feedback_idempotency WHERE idempotency_key = ? LIMIT 1
              FOR UPDATE
          `,
          [key],
        );
        return rows[0] ? mapFeedbackSubmission(rows[0]) : null;
      },
      /** Saves postgres report unit of work data for the caller. */
      save: async (record) => {
        await postgresQuery(
          runner,
          `
            INSERT INTO public_feedback_idempotency (
              idempotency_key, report_id, work_submission_id, fingerprint,
                feedback_id,
                response_json
            ) VALUES (?, ?, ?, ?, ?, ?)
          `,
          [
            record.key,
            record.reportId,
            record.workSubmissionId,
            record.fingerprint,
            record.feedbackId,
            JSON.stringify(record.response),
          ],
        );
      },
    },
  };
}

/** Executes the query and returns its rows to the report repository. */
async function queryRows(
  runner: QueryRunner,
  sql: string,
  parameters: readonly unknown[] = [],
): Promise<SqlRow[]> {
  return postgresQuery(
    runner,
    sql,
    parameters,
  ) as Promise<SqlRow[]>;
}

/** Loads work submissions. */
async function loadWorkSubmissions(
  runner: QueryRunner,
  predicate: string,
  parameters: readonly unknown[],
): Promise<WorkSubmissionSnapshot[]> {
  const submissions = await queryRows(
    runner,
    `
      SELECT ws.id, ws.report_id, ws.assignment_officer_id, ws.version,
        ws.submitted_by,
        ws.result_note,
             ws.submitted_at, ws.supersedes_submission_id,
             wr.decision, wr.note AS review_note, wr.reviewed_at
      FROM work_submissions ws
      LEFT JOIN work_reviews wr ON wr.work_submission_id = ws.id
      WHERE
    ` +
      `${predicate}` +
      '\n' +
      '    ORDER BY ws.version ASC, ws.id ASC\n' +
      '  ',
    parameters,
  );
  if (submissions.length === 0) return [];
  const ids = submissions.map((row) => stringValue(row.id));
  const placeholders = ids.map(() => '?').join(', ');
  const mediaRows = await queryRows(
    runner,
    `
    SELECT work_submission_id, phase, media_object_id, sort_order
    FROM work_submission_media WHERE work_submission_id IN (${placeholders})
    ORDER BY work_submission_id, sort_order
  `,
    ids,
  );
  return submissions.map((row) => ({
    submissionId: stringValue(row.id),
    reportId: stringValue(row.report_id),
    assignmentOfficerId: stringValue(row.assignment_officer_id),
    submittedBy: stringValue(row.submitted_by),
    version: numberValue(row.version),
    resultNote: stringValue(row.result_note),
    submittedAt: fromDbDate(row.submitted_at),
    supersedesSubmissionId: nullableString(
      row.supersedes_submission_id,
    ),
    media: mediaRows
      .filter(
        (media) => stringValue(
          media.work_submission_id,
        ) === stringValue(row.id),
      )
      .map((media) => ({
        mediaId: stringValue(media.media_object_id),
        phase: stringValue(
          media.phase,
        ) as WorkSubmissionSnapshot['media'][number]['phase'],
        sortOrder: numberValue(media.sort_order),
      })),
    review: row.decision
      ? {
          decision: stringValue(
            row.decision,
          ) as 'APPROVE' | 'REQUEST_REPAIR',
          note: nullableString(row.review_note),
          reviewedAt: fromDbDate(row.reviewed_at),
        }
      : null,
  }));
}

/** Loads feedback. */
async function loadFeedback(
  runner: QueryRunner,
  predicate: string,
  parameters: readonly unknown[],
): Promise<PublicReportFeedbackSnapshot[]> {
  const rows = await queryRows(
    runner,
    `
    SELECT * FROM public_report_feedback WHERE ${
      predicate
    } ORDER BY submitted_at DESC, id DESC
  `,
    parameters,
  );
  return rows.map((row) => ({
    id: stringValue(row.id),
    reportId: stringValue(row.report_id),
    workSubmissionId: stringValue(row.work_submission_id),
    rating:
      numberValue(row.rating) as PublicReportFeedbackSnapshot['rating'],
    comment: nullableString(row.comment),
    photoMediaId: nullableString(row.photo_media_id),
    publicDisplayConsentAt: nullableDate(
      row.public_display_consent_at,
    ),
    feedbackStatus: stringValue(
      row.feedback_status,
    ) as PublicReportFeedbackSnapshot['feedbackStatus'],
    moderationStatus: stringValue(
      row.moderation_status,
    ) as PublicReportFeedbackSnapshot['moderationStatus'],
    submittedAt: fromDbDate(row.submitted_at),
    moderatedByUserId: nullableString(row.moderated_by_user_id),
    moderatedAt: nullableDate(row.moderated_at),
    moderationReason: nullableString(row.moderation_reason),
    publishedAt: nullableDate(row.published_at),
    invalidatedAt: nullableDate(row.invalidated_at),
    invalidationReason: nullableString(row.invalidation_reason),
    createdAt: fromDbDate(row.created_at),
    updatedAt: fromDbDate(row.updated_at),
  }));
}

/** Maps follow up. */
function mapFollowUp(row: SqlRow): PublicReportFollowUpSnapshot {
  return {
    id: stringValue(row.id),
    reportId: stringValue(row.report_id),
    reasonCode: stringValue(
      row.reason_code,
    ) as PublicReportFollowUpSnapshot['reasonCode'],
    note: stringValue(row.note),
    submittedAt: fromDbDate(row.submitted_at),
    createdAt: fromDbDate(row.created_at),
  };
}

/** Maps follow up submission. */
function mapFollowUpSubmission(row: SqlRow): FollowUpSubmissionRecord {
  return {
    key: stringValue(row.idempotency_key),
    reportId: stringValue(row.report_id),
    fingerprint: stringValue(row.fingerprint),
    followUpId: stringValue(row.follow_up_id),
    submittedAt: fromDbDate(row.submitted_at),
    nextEligibleAt: fromDbDate(row.next_eligible_at),
  };
}

/** Maps timeline. */
function mapTimeline(row: SqlRow): TimelineEventSnapshot {
  return {
    eventId: stringValue(row.id),
    reportId: stringValue(row.report_id),
    sequenceNo: numberValue(row.sequence_no),
    type: stringValue(row.event_type),
    label: stringValue(row.label),
    note: nullableString(row.note),
    occurredAt: fromDbDate(row.occurred_at),
  };
}

/** Maps workflow mutation. */
function mapWorkflowMutation(row: SqlRow): WorkflowMutationRecord {
  return {
    key: stringValue(row.idempotency_key),
    action: stringValue(row.action),
    resourceId: stringValue(row.resource_id),
    resultId: stringValue(row.result_id),
    fingerprint: stringValue(row.fingerprint),
  };
}

/** Maps feedback submission. */
function mapFeedbackSubmission(
  row: SqlRow,
): PublicFeedbackSubmissionRecord {
  return {
    key: stringValue(row.idempotency_key),
    reportId: stringValue(row.report_id),
    workSubmissionId: stringValue(row.work_submission_id),
    fingerprint: stringValue(row.fingerprint),
    feedbackId: stringValue(row.feedback_id),
    response: parseJson<PublicFeedbackSubmissionRecord['response']>(
      row.response_json,
    ),
  };
}

/** Maps audit entry. */
function mapAuditEntry(row: SqlRow): AuditEntry {
  return {
    eventId: stringValue(row.event_id),
    actorId: nullableString(row.actor_id),
    actorRole: stringValue(row.actor_role),
    action: stringValue(row.action),
    resourceType: stringValue(row.resource_type),
    resourceId: stringValue(row.resource_id),
    requestId: stringValue(row.request_id),
    createdAt: fromDbDate(row.created_at),
    previousState: nullableString(row.previous_state),
    nextState: nullableString(row.next_state),
    result:
      nullableString(row.result) as Exclude<
        AuditEntry['result'],
        undefined
      >,
    reasonSummary: nullableString(row.reason_summary),
    safeMetadata:
      row.safe_metadata === null
        ? null
        : parseJson<Record<string, unknown>>(row.safe_metadata),
  };
}

/** Aggregates ID from. */
function aggregateIdFrom(event: EventEnvelope<unknown>): string | null {
  if (!event.data || typeof event.data !== 'object') return null;
  const value = (event.data as Record<string, unknown>).reportId;
  return typeof value === 'string' ? value : null;
}

/** Parses JSON. */
function parseJson<T>(value: unknown): T {
  if (typeof value === 'string') return JSON.parse(value) as T;
  return value as T;
}

/** Resolves string value for postgres report unit of work. */
function stringValue(value: unknown): string {
  return String(value ?? '');
}

/** Reads an optional string value. */
function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

/** Converts a database result to a number for the application. */
function numberValue(value: unknown): number {
  return Number(value ?? 0);
}

/** Converts the input to DB date. */
function toDbDate(value: string | null): string | null {
  if (value === null) return null;
  return new Date(value).toISOString();
}

/**
 * Converts a date read from the database to the application representation.
 */
function fromDbDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const normalized = String(value).replace(' ', 'T');
  return new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(normalized)
      ? normalized
      : `${normalized}Z`,
  ).toISOString();
}

/** Reads an optional date value. */
function nullableDate(value: unknown): string | null {
  return value === null || value === undefined
    ? null
    : fromDbDate(value);
}
