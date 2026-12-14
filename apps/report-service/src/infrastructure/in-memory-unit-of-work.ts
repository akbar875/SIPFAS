import type { EventEnvelope } from '@sipfas/shared-types';
import { AsyncLocalStorage } from 'node:async_hooks';
import type {
  AuditEntry,
  AuditWriter,
  IdempotencyRecord,
  IdempotencyRepository,
  OutboxWriter,
  PublicReportFeedbackRepository,
  PublicReportFollowUpRepository,
  PublicFeedbackSubmissionRecord,
  ReportTransaction,
  ReportUnitOfWork,
  WorkflowMutationRecord,
  ReporterContactLookupRecord,
  ReporterContactLookupRepository,
} from '../application/ports.js';
import {
  Report,
  type ReportSnapshot,
} from '../domain/report.js';
import {
  PublicReportFollowUp,
  type PublicReportFollowUpSnapshot,
} from '../domain/public-report-follow-up.js';
import {
  WorkSubmission,
  type TimelineEventSnapshot,
  type WorkSubmissionSnapshot,
} from '../domain/report-workflow.js';
import {
  PublicReportFeedback,
  type PublicReportFeedbackSnapshot,
} from '../domain/public-report-feedback.js';

export class InMemoryReportUnitOfWork implements ReportUnitOfWork {
  private readonly context = new AsyncLocalStorage<ReportTransaction>();
  private dynamicSnapshot: unknown = {
    workstreams: [],
    replays: [],
  };
  private reports = new Map<string, ReportSnapshot>();
  private publicFollowUps = new Map<string, PublicReportFollowUpSnapshot>();
  private followUpSubmissions = new Map<
    string,
    import('../application/ports.js').FollowUpSubmissionRecord
  >();
  private idempotency = new Map<string, IdempotencyRecord>();
  private outboxEvents: EventEnvelope<unknown>[] = [];
  private auditEntries: AuditEntry[] = [];
  private workSubmissions = new Map<string, WorkSubmissionSnapshot>();
  private timelineEvents: TimelineEventSnapshot[] = [];
  private workflowMutations = new Map<string, WorkflowMutationRecord>();
  private publicFeedback = new Map<string, PublicReportFeedbackSnapshot>();
  private feedbackIdempotency = new Map<
    string,
    PublicFeedbackSubmissionRecord
  >();
  private reporterContacts = new Map<string, ReporterContactLookupRecord>();
  private transactionTail: Promise<void> = Promise.resolve();

  /** Executes in memory report unit of work data for the caller. */
  async execute<T>(
    work: (transaction: ReportTransaction) => Promise<T>,
  ): Promise<T> {
    const nested = this.context.getStore();
    if (nested) return work(nested);
    const previous = this.transactionTail;
    let release: (() => void) | undefined;
    this.transactionTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

    try {
      const reports = new Map(this.reports);
      const publicFollowUps = new Map(this.publicFollowUps);
      const followUpSubmissions = new Map(this.followUpSubmissions);
      const idempotency = new Map(this.idempotency);
      const outboxEvents = [...this.outboxEvents];
      const auditEntries = [...this.auditEntries];
      const workSubmissions = new Map(this.workSubmissions);
      const timelineEvents = this.timelineEvents.map(
        (event) => ({ ...event }),
      );
      const workflowMutations = new Map(this.workflowMutations);
      const publicFeedback = new Map(this.publicFeedback);
      const feedbackIdempotency = new Map(this.feedbackIdempotency);
      const reporterContacts = new Map(this.reporterContacts);
      let dynamicSnapshot = structuredClone(this.dynamicSnapshot);

      const transaction: ReportTransaction = {
        dynamicState: {
          /** Loads in memory report unit of work data for the caller. */
          load: async () => structuredClone(dynamicSnapshot),
          /** Saves in memory report unit of work data for the caller. */
          save: async (snapshot) => {
            dynamicSnapshot = structuredClone(snapshot);
          },
        },
        reports: {
          /** Looks up in memory report unit of work records by ID. */
          findById: async (id) => {
            const snapshot = reports.get(id);
            return snapshot ? Report.rehydrate(snapshot) : null;
          },
          /** Looks up all. */
          findAll: async () =>
            [...reports.values()].map(
              (snapshot) => Report.rehydrate(snapshot),
            ),
          /** Saves in memory report unit of work data for the caller. */
          save: async (report) => {
            reports.set(report.id, report.toSnapshot());
          },
        },
        reporterContacts: {
          /** Saves in memory report unit of work data for the caller. */
          save: async (record) => {
            reporterContacts.set(record.reportId, {
              ...record,
            });
          },
          /** Looks up report IDS. */
          findReportIds: async (channel, lookupHash) =>
            [...reporterContacts.values()]
              .filter(
                (record) =>
                  (channel === 'EMAIL'
                    ? record.emailLookupHash
                    : record.phoneLookupHash) ===
                  lookupHash,
              )
              .map((record) => record.reportId),
        } satisfies ReporterContactLookupRepository,
        idempotency: {
          /** Looks up in memory report unit of work records by key. */
          findByKey: async (key) => idempotency.get(key) ?? null,
          /** Saves in memory report unit of work data for the caller. */
          save: async (record) => {
            idempotency.set(record.key, record);
          },
        } satisfies IdempotencyRepository,
        outbox: {
          /** Appends in memory report unit of work data for the caller. */
          append: async (event) => {
            if (
              outboxEvents.some(
                (existing) => existing.eventId === event.eventId,
              )
            ) return;
            outboxEvents.push(event);
          },
        } satisfies OutboxWriter,
        audit: {
          /** Appends in memory report unit of work data for the caller. */
          append: async (entry) => {
            auditEntries.push(entry);
          },
        } satisfies AuditWriter,
        publicFollowUps: {
          /**
           * Looks up in memory report unit of work records by report ID.
           */
          findByReportId: async (reportId) =>
            [...publicFollowUps.values()]
              .filter((snapshot) => snapshot.reportId === reportId)
              .sort(
                (
                  left,
                  right,
                ) => left.submittedAt.localeCompare(
                  right.submittedAt,
                ),
              )
              .map(
                (snapshot) => PublicReportFollowUp.rehydrate(snapshot),
              ),
          /** Looks up latest by report ID. */
          findLatestByReportId: async (reportId) => {
            const latest = [...publicFollowUps.values()]
              .filter((snapshot) => snapshot.reportId === reportId)
              .sort(
                (
                  left,
                  right,
                ) => right.submittedAt.localeCompare(
                  left.submittedAt,
                ),
              )[0];
            return latest
              ? PublicReportFollowUp.rehydrate(latest)
              : null;
          },
          /** Saves in memory report unit of work data for the caller. */
          save: async (followUp) => {
            publicFollowUps.set(followUp.id, followUp.toSnapshot());
          },
          /** Looks up submission by key. */
          findSubmissionByKey: async (key) => followUpSubmissions.get(key) ??
            null,
          /** Saves submission. */
          saveSubmission: async (record) => {
            followUpSubmissions.set(record.key, record);
          },
        } satisfies PublicReportFollowUpRepository,
        workSubmissions: {
          /** Looks up in memory report unit of work records by ID. */
          findById: async (id) => {
            const snapshot = workSubmissions.get(id);
            return snapshot
              ? WorkSubmission.rehydrate(snapshot)
              : null;
          },
          /**
           * Looks up in memory report unit of work records by report ID.
           */
          findByReportId: async (reportId) =>
            [...workSubmissions.values()]
              .filter(
                (submission) => submission.reportId === reportId,
              )
              .sort((
                left,
                right,
              ) => left.version - right.version)
              .map(
                (submission) => WorkSubmission.rehydrate(submission),
              ),
          /** Saves in memory report unit of work data for the caller. */
          save: async (submission) => {
            workSubmissions.set(
              submission.id,
              submission.toSnapshot(),
            );
          },
        },
        timeline: {
          /**
           * Looks up in memory report unit of work records by report ID.
           */
          findByReportId: async (reportId) =>
            timelineEvents
              .filter((event) => event.reportId === reportId)
              .sort(
                (left, right) =>
                  left.occurredAt.localeCompare(right.occurredAt) ||
                  left.sequenceNo - right.sequenceNo,
              )
              .map((event) => ({ ...event })),
          /** Allocates the next sequence number for a report. */
          nextSequence: async (reportId) =>
            timelineEvents
              .filter((event) => event.reportId === reportId)
              .reduce(
                (maximum, event) => Math.max(
                  maximum,
                  event.sequenceNo,
                ),
                0,
              ) + 1,
          /** Appends in memory report unit of work data for the caller. */
          append: async (event) => {
            if (
              !timelineEvents.some(
                (existing) => existing.eventId === event.eventId,
              )
            )
              timelineEvents.push({ ...event });
          },
        },
        workflowIdempotency: {
          /** Looks up in memory report unit of work data for the caller. */
          find: async (key) => workflowMutations.get(key) ?? null,
          /** Saves in memory report unit of work data for the caller. */
          save: async (record) => {
            workflowMutations.set(record.key, { ...record });
          },
        },
        publicFeedback: {
          /** Looks up in memory report unit of work records by ID. */
          findById: async (id) => {
            const snapshot = publicFeedback.get(id);
            return snapshot
              ? PublicReportFeedback.rehydrate(snapshot)
              : null;
          },
          /**
           * Looks up in memory report unit of work records by work
           * submission ID.
           */
          findByWorkSubmissionId: async (workSubmissionId) => {
            const snapshot = [...publicFeedback.values()].find(
              (item) => item.workSubmissionId === workSubmissionId,
            );
            return snapshot
              ? PublicReportFeedback.rehydrate(snapshot)
              : null;
          },
          /**
           * Looks up in memory report unit of work records by report ID.
           */
          findByReportId: async (reportId) =>
            [...publicFeedback.values()]
              .filter((snapshot) => snapshot.reportId === reportId)
              .sort(
                (
                  left,
                  right,
                ) => right.submittedAt.localeCompare(
                  left.submittedAt,
                ),
              )
              .map(
                (snapshot) => PublicReportFeedback.rehydrate(snapshot),
              ),
          /** Looks up all. */
          findAll: async () =>
            [...publicFeedback.values()]
              .sort(
                (
                  left,
                  right,
                ) => right.submittedAt.localeCompare(
                  left.submittedAt,
                ),
              )
              .map(
                (snapshot) => PublicReportFeedback.rehydrate(snapshot),
              ),
          /** Saves in memory report unit of work data for the caller. */
          save: async (feedback) => {
            publicFeedback.set(feedback.id, feedback.toSnapshot());
          },
        } satisfies PublicReportFeedbackRepository,
        feedbackIdempotency: {
          /** Looks up in memory report unit of work records by key. */
          findByKey: async (key) => feedbackIdempotency.get(key) ??
            null,
          /** Saves in memory report unit of work data for the caller. */
          save: async (record) => {
            feedbackIdempotency.set(record.key, { ...record });
          },
        },
      };

      const result = await this.context.run(
        transaction,
        () => work(transaction),
      );
      this.dynamicSnapshot = dynamicSnapshot;
      this.reports = reports;
      this.publicFollowUps = publicFollowUps;
      this.followUpSubmissions = followUpSubmissions;
      this.idempotency = idempotency;
      this.outboxEvents = outboxEvents;
      this.auditEntries = auditEntries;
      this.workSubmissions = workSubmissions;
      this.timelineEvents = timelineEvents;
      this.workflowMutations = workflowMutations;
      this.publicFeedback = publicFeedback;
      this.feedbackIdempotency = feedbackIdempotency;
      this.reporterContacts = reporterContacts;
      return result;
    } finally {
      release?.();
    }
  }

  /** Returns outbox events. */
  getOutboxEvents(): readonly EventEnvelope<unknown>[] {
    return this.outboxEvents;
  }

  /** Returns audit entries. */
  getAuditEntries(): readonly AuditEntry[] {
    return this.auditEntries;
  }

  /** Returns feedbacks. */
  getFeedbacks(): readonly PublicReportFeedbackSnapshot[] {
    return [...this.publicFeedback.values()].map(
      (feedback) => ({ ...feedback }),
    );
  }
}
