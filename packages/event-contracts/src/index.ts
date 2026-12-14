import type {
  EventEnvelope,
  PublicFollowUpReasonCode,
} from '@sipfas/shared-types';

export const EventType = {
  REPORT_CREATED: 'report.report.created.v1',
  REPORT_VERIFIED: 'report.report.verified.v1',
  REPORT_REJECTED: 'report.report.rejected.v1',
  REPORT_ROUTED: 'report.report.routed.v1',
  REPORT_PRIORITY_CHANGED: 'report.report.priority-changed.v1',
  REPORT_INFORMATION_REQUESTED: 'report.report.information-requested.v1',
  ASSIGNMENT_CREATED: 'assignment.assignment.created.v1',
  ASSIGNMENT_REASSIGNED: 'assignment.assignment.reassigned.v1',
  WORK_STARTED: 'workflow.work.started.v1',
  FIELD_INSPECTION_STARTED: 'workflow.inspection.started.v1',
  HANDLING_STARTED: 'workflow.handling.started.v1',
  WORK_RESULT_SUBMITTED: 'workflow.result.submitted.v1',
  WORK_REPAIR_REQUESTED: 'workflow.repair.requested.v1',
  WORK_RESULT_RESUBMITTED: 'workflow.result.resubmitted.v1',
  WORK_RESULT_APPROVED: 'workflow.result.approved.v1',
  REPORT_OVERDUE: 'sla.report.overdue.v1',
  PUBLIC_REPORT_FOLLOW_UP_SUBMITTED: 'PublicReportFollowUpSubmitted',
  PUBLIC_REPORT_FEEDBACK_SUBMITTED: 'PublicReportFeedbackSubmitted',
  PUBLIC_FEEDBACK_PUBLISHED: 'PublicFeedbackPublished',
  PUBLIC_FEEDBACK_HIDDEN: 'PublicFeedbackHidden',
  PUBLIC_REPORT_FEEDBACK_INVALIDATED: 'PublicReportFeedbackInvalidated',
  REPORT_REOPENED: 'report.report.reopened.v1',
  INSPECTION_ASSIGNMENT_CREATED:
    'workflow.inspection-assignment.created.v1',
  INSPECTION_ASSIGNMENT_ACKNOWLEDGED:
    'workflow.inspection-assignment.acknowledged.v1',
  RESOURCE_REQUIREMENT_CREATED:
    'workflow.resource-requirement.created.v1',
  CREW_RECOMMENDATION_GENERATED:
    'workflow.crew-recommendation.generated.v1',
  REPAIR_CREW_FORMED: 'workflow.repair-crew.formed.v1',
  REPAIR_CREW_MEMBER_REPLACED: 'workflow.repair-crew-member.replaced.v1',
  REPAIR_CREW_PIC_CHANGED: 'workflow.repair-crew.pic-changed.v1',
  PARTICIPATION_UPDATED: 'workflow.participation.updated.v1',
  WORK_PROCESS_EVIDENCE_UPDATED:
    'workflow.work-process.evidence-updated.v1',
  REPORT_ALL_WORKSTREAMS_COMPLETED: 'report.all-workstreams.completed.v1',
} as const;

export type PublicReportFollowUpSubmittedData = {
  departmentId?: string | null;
  reportId: string;
  reportNumber: string;
  followUpId: string;
  reasonCode: PublicFollowUpReasonCode;
  submittedAt: string;
};

export type PublicReportFeedbackSubmittedData = {
  feedbackId: string;
  reportId: string;
  workSubmissionId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  hasComment: boolean;
  publicDisplayConsent: boolean;
  submittedAt: string;
};

export type PublicFeedbackModerationData = {
  feedbackId: string;
  reportId: string;
  moderatedBy: string;
  occurredAt: string;
};

export type PublicReportFeedbackInvalidatedData = {
  feedbackId: string;
  reportId: string;
  workSubmissionId: string;
  occurredAt: string;
};

export type ReportWorkflowData = {
  reportId: string;
  reportNumber: string;
  status: string;
};

export type ReportCreatedData = {
  reportId: string;
  reportNumber: string;
  categoryId: string;
  status: 'MENUNGGU_VERIFIKASI';
};

export type ReportCreatedEvent = EventEnvelope<ReportCreatedData> & {
  eventType: typeof EventType.REPORT_CREATED;
};

/** Checks whether the input qualifies as report created event. */
export function isReportCreatedEvent(
  event: EventEnvelope<unknown>,
): event is ReportCreatedEvent {
  if (event.eventType !== EventType.REPORT_CREATED) return false;
  if (!event.data || typeof event.data !== 'object') return false;
  const data = event.data as Record<string, unknown>;
  return (
    typeof data.reportId === 'string' &&
    typeof data.reportNumber === 'string' &&
    typeof data.categoryId === 'string' &&
    data.status === 'MENUNGGU_VERIFIKASI'
  );
}

export interface OutboxEventRecord<
  TData = unknown,
> extends EventEnvelope<TData> {
  publishedAt: string | null;
  attempts: number;
}
