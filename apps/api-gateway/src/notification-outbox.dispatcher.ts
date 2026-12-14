import type { EventEnvelope } from '@sipfas/shared-types';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  PublicReportFollowUpNotificationConsumer,
  ReportCreatedNotificationConsumer,
  ReportStatusNotificationConsumer,
  WorkflowNotificationConsumer,
  type ReportCreatedNotificationData,
} from '@sipfas/notification-service';
import type {
  PublicReportFollowUpSubmittedData,
} from '@sipfas/event-contracts';
import type { OperationsSql } from './operations-store.js';

/**
 * Single-writer internal inbox dispatcher. Delivery markers do not consume
 * the broker outbox.
 */
export class NotificationOutboxDispatcher {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | undefined;
  private stopped = true;
  /**
   * Initializes the dependencies and starting state for notification outbox
   * dispatcher.
   */
  constructor(
    private readonly sql: OperationsSql | null,
    private readonly identity: AdminSessionService,
    private readonly created: ReportCreatedNotificationConsumer,
    private readonly status: ReportStatusNotificationConsumer,
    private readonly workflow: WorkflowNotificationConsumer,
    private readonly followUp: PublicReportFollowUpNotificationConsumer,
  ) {}
  /** Starts notification outbox dispatcher data for the caller. */
  start(): void {
    if (!this.sql || !this.stopped) return;
    this.stopped = false;
    /**
     * Processes the pending notification outbox entries for this dispatch
     * cycle.
     */
    const tick = async () => {
      this.running = this.drain().catch(() => {
        /*
         * Dependency health is reported by the readiness probe; retry on the
         * next tick.
         */
      });
      await this.running;
      if (!this.stopped) {
        this.timer = setTimeout(() => void tick(), 5000);
        this.timer.unref();
      }
    };
    void tick();
  }
  /** Stops notification outbox dispatcher data for the caller. */
  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.running;
  }
  /** Drains notification outbox dispatcher data for the caller. */
  async drain(): Promise<void> {
    if (!this.sql) return;
    const rows = (await this.sql.query(
      (
        "SELECT event_id, envelope_json, notification_attempts FROM " +
        "report_outbox "
      ) +
        'WHERE notification_delivered_at IS NULL ' +
        (
          "AND (notification_next_attempt_at IS NULL OR " +
          "notification_next_attempt_at <= NOW()) "
        ) +
        'ORDER BY occurred_at, event_id LIMIT 50',
    )) as Array<{
      event_id: string;
      envelope_json: EventEnvelope<Record<string, unknown>>;
      notification_attempts: number;
    }>;
    for (const row of rows) {
      try {
        await this.deliver(row.envelope_json);
        await this.sql.query(
          'UPDATE report_outbox SET notification_delivered_at = NOW(), ' +
            (
              "notification_attempts = notification_attempts + 1 WHERE " +
              "event_id = ?"
            ),
          [row.event_id],
        );
      } catch {
        const nextAttempt = new Date(
          Date.now() +
            Math.min(
              3600000,
              5000 * 2 ** Math.min(10, row.notification_attempts),
            ),
        ).toISOString();
        await this.sql.query(
          (
            "UPDATE report_outbox SET notification_attempts = " +
            "notification_attempts + 1, "
          ) +
            'notification_next_attempt_at = ? WHERE event_id = ?',
          [nextAttempt, row.event_id],
        );
      }
    }
  }
  /** Delivers notification outbox dispatcher data for the caller. */
  private async deliver(
    event: EventEnvelope<Record<string, unknown>>,
  ): Promise<void> {
    const data = event.data;
    const reportId = String(data.reportId ?? '');
    const reportNumber = String(data.reportNumber ?? '');
    let departmentId =
      typeof data.departmentId === 'string'
        ? data.departmentId
        : typeof data.agencyId === 'string'
          ? data.agencyId
          : null;
    const eventId =
      typeof data.notificationEventId === 'string'
        ? data.notificationEventId
        : event.eventId;
    const officerIds = Array.isArray(data.officerIds)
      ? data.officerIds.filter(
          (id): id is string =>
            typeof id === 'string' && this.identity.isActiveOfficer(id),
        )
      : typeof data.assignedOfficerId === 'string' &&
          this.identity.isActiveOfficer(data.assignedOfficerId)
        ? [data.assignedOfficerId]
        : [];
    if (event.eventType === 'report.report.created.v1') {
      const recipients = this.identity.dashboardNotificationRecipients(null);
      for (const recipient of recipients)
        await this.created.handle(
          event as EventEnvelope<unknown> as EventEnvelope<
            ReportCreatedNotificationData
          >,
          recipient,
        );
      return;
    }
    if (event.eventType === 'PublicReportFollowUpSubmitted') {
      if (!('departmentId' in data)) {
        const rows = (await this.sql!.query(
          'SELECT snapshot FROM reports WHERE id = ?',
          [reportId],
        )) as Array<{ snapshot: { departmentId: string | null } }>;
        departmentId = rows[0]?.snapshot.departmentId ?? null;
      }
      await this.followUp.handle(
        event as EventEnvelope<unknown> as EventEnvelope<
          PublicReportFollowUpSubmittedData
        >,
        this.identity.adminNotificationRecipients(departmentId),
      );
      return;
    }
    if (
      [
        'report.report.verified.v1',
        'report.report.information-requested.v1',
      ].includes(event.eventType)
    ) {
      await this.status.handle({
        eventId,
        reportId,
        reportNumber,
        type:
          event.eventType === 'report.report.verified.v1'
            ? 'REPORT_VERIFIED'
            : 'REPORT_INFORMATION_REQUESTED',
        recipientIds: this.identity.dashboardNotificationRecipients(
          departmentId,
        ),
        occurredAt: event.occurredAt,
      });
      return;
    }
    const legacy: Record<
      string,
      Parameters<WorkflowNotificationConsumer['handle']>[0]['type']
    > = {
      'assignment.assignment.created.v1': 'ASSIGNMENT_CREATED',
      'assignment.assignment.reassigned.v1': 'ASSIGNMENT_CREATED',
      'workflow.result.submitted.v1': 'WORK_RESULT_SUBMITTED',
      'workflow.result.resubmitted.v1': 'WORK_RESULT_SUBMITTED',
      'workflow.repair.requested.v1': 'WORK_REPAIR_REQUESTED',
    };
    const dynamic: Record<
      string,
      [
        Parameters<WorkflowNotificationConsumer['handle']>[0]['type'],
        string,
      ]
    > = {
      'workflow.inspectionassignmentcreated.v1': [
        'INSPECTION_ASSIGNMENT_CREATED',
        'inspection',
      ],
      'workflow.fieldassessmentsubmitted.v1': [
        'FIELD_ASSESSMENT_SUBMITTED',
        'assessment',
      ],
      'workflow.repaircrewformed.v1': ['REPAIR_CREW_ASSIGNED', 'crew'],
      'workflow.workresultsubmitted.v1': [
        'WORK_RESULT_SUBMITTED',
        'result',
      ],
      'workflow.workrepairrequested.v1': [
        'WORK_REPAIR_REQUESTED',
        'repair',
      ],
    };
    const dynamicType = dynamic[event.eventType];
    const type = dynamicType?.[0] ?? legacy[event.eventType];
    if (!type) return;
    const recipients = [
      'WORK_RESULT_SUBMITTED',
      'FIELD_ASSESSMENT_SUBMITTED',
    ].includes(type)
      ? this.identity.supervisorNotificationRecipients(departmentId)
      : officerIds;
    await this.workflow.handle({
      eventId: dynamicType
        ? `${dynamicType[1]}:${String(
          data.workstreamId,
        )}:${event.occurredAt}`
        : eventId,
      reportId,
      reportNumber,
      type,
      recipientIds: recipients,
      occurredAt: event.occurredAt,
    });
  }
}
