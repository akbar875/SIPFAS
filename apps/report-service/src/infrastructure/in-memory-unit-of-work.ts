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
import { Report, type ReportSnapshot } from '../domain/report.js';
import { PublicReportFollowUp, type PublicReportFollowUpSnapshot } from '../domain/public-report-follow-up.js';
import { WorkSubmission, type TimelineEventSnapshot, type WorkSubmissionSnapshot } from '../domain/report-workflow.js';
import { PublicReportFeedback, type PublicReportFeedbackSnapshot } from '../domain/public-report-feedback.js';

export class InMemoryReportUnitOfWork implements ReportUnitOfWork {
  private readonly context = new AsyncLocalStorage<ReportTransaction>();
  private dynamicSnapshot: unknown = { workstreams: [], replays: [] };
  private reports = new Map<string, ReportSnapshot>();
  private publicFollowUps = new Map<string, PublicReportFollowUpSnapshot>();
  private followUpSubmissions = new Map<string, import('../application/ports.js').FollowUpSubmissionRecord>();
  private idempotency = new Map<string, IdempotencyRecord>();
  private outboxEvents: EventEnvelope<unknown>[] = [];
  private auditEntries: AuditEntry[] = [];
  private workSubmissions = new Map<string, WorkSubmissionSnapshot>();
  private timelineEvents: TimelineEventSnapshot[] = [];
  private workflowMutations = new Map<string, WorkflowMutationRecord>();
  private publicFeedback = new Map<string, PublicReportFeedbackSnapshot>();
  private feedbackIdempotency = new Map<string, PublicFeedbackSubmissionRecord>();
  private reporterContacts = new Map<string, ReporterContactLookupRecord>();
  private transactionTail: Promise<void> = Promise.resolve();

  async execute<T>(work: (transaction: ReportTransaction) => Promise<T>): Promise<T> {
    const nested = this.context.getStore();
    if (nested) return work(nested);
    const previous = this.transactionTail;
    let release: (() => void) | undefined;
    this.transactionTail = new Promise<void>((resolve) => { release = resolve; });
    await previous;

    try {
    const reports = new Map(this.reports);
    const publicFollowUps = new Map(this.publicFollowUps);
    const followUpSubmissions = new Map(this.followUpSubmissions);
    const idempotency = new Map(this.idempotency);
    const outboxEvents = [...this.outboxEvents];
    const auditEntries = [...this.auditEntries];
    const workSubmissions = new Map(this.workSubmissions);
    const timelineEvents = this.timelineEvents.map((event) => ({ ...event }));
    const workflowMutations = new Map(this.workflowMutations);
    const publicFeedback = new Map(this.publicFeedback);
    const feedbackIdempotency = new Map(this.feedbackIdempotency);
    const reporterContacts = new Map(this.reporterContacts);
    let dynamicSnapshot = structuredClone(this.dynamicSnapshot);

    const transaction: ReportTransaction = {
      dynamicState: { load: async () => structuredClone(dynamicSnapshot), save: async (snapshot) => { dynamicSnapshot = structuredClone(snapshot); } },
      reports: {
        findById: async (id) => {
          const snapshot = reports.get(id);
          return snapshot ? Report.rehydrate(snapshot) : null;
        },
        findAll: async () => [...reports.values()].map((snapshot) => Report.rehydrate(snapshot)),
        save: async (report) => {
          reports.set(report.id, report.toSnapshot());
        },
      },
      reporterContacts: {
        save: async (record) => { reporterContacts.set(record.reportId, { ...record }); },
        findReportIds: async (channel, lookupHash) => [...reporterContacts.values()]
          .filter((record) => (channel === 'EMAIL' ? record.emailLookupHash : record.phoneLookupHash) === lookupHash)
          .map((record) => record.reportId),
      } satisfies ReporterContactLookupRepository,
      idempotency: {
        findByKey: async (key) => idempotency.get(key) ?? null,
        save: async (record) => {
          idempotency.set(record.key, record);
        },
      } satisfies IdempotencyRepository,
      outbox: {
        append: async (event) => {
          if (outboxEvents.some((existing) => existing.eventId === event.eventId)) return;
          outboxEvents.push(event);
        },
      } satisfies OutboxWriter,
      audit: {
        append: async (entry) => {
          auditEntries.push(entry);
        },
      } satisfies AuditWriter,
      publicFollowUps: {
        findByReportId: async (reportId) => [...publicFollowUps.values()]
          .filter((snapshot) => snapshot.reportId === reportId)
          .sort((left, right) => left.submittedAt.localeCompare(right.submittedAt))
          .map((snapshot) => PublicReportFollowUp.rehydrate(snapshot)),
        findLatestByReportId: async (reportId) => {
          const latest = [...publicFollowUps.values()]
            .filter((snapshot) => snapshot.reportId === reportId)
            .sort((left, right) => right.submittedAt.localeCompare(left.submittedAt))[0];
          return latest ? PublicReportFollowUp.rehydrate(latest) : null;
        },
        save: async (followUp) => {
          publicFollowUps.set(followUp.id, followUp.toSnapshot());
        },
        findSubmissionByKey: async (key) => followUpSubmissions.get(key) ?? null,
        saveSubmission: async (record) => {
          followUpSubmissions.set(record.key, record);
        },
      } satisfies PublicReportFollowUpRepository,
      workSubmissions: {
        findById: async (id) => {
          const snapshot = workSubmissions.get(id);
          return snapshot ? WorkSubmission.rehydrate(snapshot) : null;
        },
        findByReportId: async (reportId) => [...workSubmissions.values()]
          .filter((submission) => submission.reportId === reportId)
          .sort((left, right) => left.version - right.version)
          .map((submission) => WorkSubmission.rehydrate(submission)),
        save: async (submission) => { workSubmissions.set(submission.id, submission.toSnapshot()); },
      },
      timeline: {
        findByReportId: async (reportId) => timelineEvents
          .filter((event) => event.reportId === reportId)
          .sort((left, right) => left.occurredAt.localeCompare(right.occurredAt) || left.sequenceNo - right.sequenceNo)
          .map((event) => ({ ...event })),
        nextSequence: async (reportId) => timelineEvents.filter((event) => event.reportId === reportId)
          .reduce((maximum, event) => Math.max(maximum, event.sequenceNo), 0) + 1,
        append: async (event) => {
          if (!timelineEvents.some((existing) => existing.eventId === event.eventId)) timelineEvents.push({ ...event });
        },
      },
      workflowIdempotency: {
        find: async (key) => workflowMutations.get(key) ?? null,
        save: async (record) => { workflowMutations.set(record.key, { ...record }); },
      },
      publicFeedback: {
        findById: async (id) => {
          const snapshot = publicFeedback.get(id);
          return snapshot ? PublicReportFeedback.rehydrate(snapshot) : null;
        },
        findByWorkSubmissionId: async (workSubmissionId) => {
          const snapshot = [...publicFeedback.values()].find((item) => item.workSubmissionId === workSubmissionId);
          return snapshot ? PublicReportFeedback.rehydrate(snapshot) : null;
        },
        findByReportId: async (reportId) => [...publicFeedback.values()]
          .filter((snapshot) => snapshot.reportId === reportId)
          .sort((left, right) => right.submittedAt.localeCompare(left.submittedAt))
          .map((snapshot) => PublicReportFeedback.rehydrate(snapshot)),
        findAll: async () => [...publicFeedback.values()]
          .sort((left, right) => right.submittedAt.localeCompare(left.submittedAt))
          .map((snapshot) => PublicReportFeedback.rehydrate(snapshot)),
        save: async (feedback) => { publicFeedback.set(feedback.id, feedback.toSnapshot()); },
      } satisfies PublicReportFeedbackRepository,
      feedbackIdempotency: {
        findByKey: async (key) => feedbackIdempotency.get(key) ?? null,
        save: async (record) => { feedbackIdempotency.set(record.key, { ...record }); },
      },
    };

    const result = await this.context.run(transaction, () => work(transaction));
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

  getOutboxEvents(): readonly EventEnvelope<unknown>[] {
    return this.outboxEvents;
  }

  getAuditEntries(): readonly AuditEntry[] {
    return this.auditEntries;
  }

  getFeedbacks(): readonly PublicReportFeedbackSnapshot[] {
    return [...this.publicFeedback.values()].map((feedback) => ({ ...feedback }));
  }
}
