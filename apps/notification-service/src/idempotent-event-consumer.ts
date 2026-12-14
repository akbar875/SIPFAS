import type { EventEnvelope } from '@sipfas/shared-types';
import type {
  PublicReportFollowUpSubmittedData,
} from '@sipfas/event-contracts';

export interface Notification {
  id: string;
  recipientId: string;
  eventId: string;
  type:
    | 'REPORT_CREATED'
    | 'REPORT_VERIFIED'
    | 'REPORT_INFORMATION_REQUESTED'
    | 'PUBLIC_REPORT_FOLLOW_UP'
    | 'ASSIGNMENT_CREATED'
    | 'INSPECTION_ASSIGNMENT_CREATED'
    | 'FIELD_ASSESSMENT_SUBMITTED'
    | 'REPAIR_CREW_ASSIGNED'
    | 'WORK_RESULT_SUBMITTED'
    | 'WORK_REPAIR_REQUESTED';
  title: string;
  message: string;
  entityType: 'REPORT';
  entityId: string;
  href: string;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationStore {
  hasProcessed(
    eventId: string,
    recipientId: string,
  ): Promise<boolean>;
  save(notification: Notification): Promise<void>;
  markProcessed(
    eventId: string,
    recipientId: string,
  ): Promise<void>;
  listForRecipient(recipientId: string): Promise<Notification[]>;
  unreadCount(recipientId: string): Promise<number>;
  markRead(
    notificationId: string,
    recipientId: string,
    readAt: string,
  ): Promise<void>;
  markAllRead(
    recipientId: string,
    readAt: string,
  ): Promise<void>;
}

export interface NotificationSqlExecutor {
  query(
    sql: string,
    parameters?: readonly unknown[],
  ): Promise<unknown>;
}

export interface ReportCreatedNotificationData {
  reportId: string;
  reportNumber: string;
  categoryId: string;
  status: 'MENUNGGU_VERIFIKASI';
}

export class ReportCreatedNotificationConsumer {
  /**
   * Initializes the dependencies and starting state for report created
   * notification consumer.
   */
  constructor(private readonly notifications: NotificationStore) {}

  /**
   * Processes the event and updates the state or notifications it affects.
   */
  async handle(
    event: EventEnvelope<ReportCreatedNotificationData>,
    recipientId: string,
  ): Promise<void> {
    // A replayed create request has a different transport event id, but it
    // must
    // not create a second inbox item for the same report and recipient.
    const deliveryEventId = `report-created:${event.data.reportId}`;
    if (
      await this.notifications.hasProcessed(
        deliveryEventId,
        recipientId,
      )
    ) return;
    await this.notifications.save({
      id: `${deliveryEventId}:${recipientId}`,
      recipientId,
      eventId: deliveryEventId,
      type: 'REPORT_CREATED',
      title: 'Laporan baru diterima',
      message: `${event.data.reportNumber} menunggu verifikasi.`,
      entityType: 'REPORT',
      entityId: event.data.reportId,
      href: `/admin/reports/${encodeURIComponent(
        event.data.reportId,
      )}`,
      createdAt: event.occurredAt,
      readAt: null,
    });
    await this.notifications.markProcessed(
      deliveryEventId,
      recipientId,
    );
  }
}

export interface ReportStatusNotificationInput {
  eventId: string;
  reportId: string;
  reportNumber: string;
  type: 'REPORT_VERIFIED' | 'REPORT_INFORMATION_REQUESTED';
  recipientIds: readonly string[];
  occurredAt: string;
}

export class ReportStatusNotificationConsumer {
  /**
   * Initializes the dependencies and starting state for report status
   * notification consumer.
   */
  constructor(private readonly notifications: NotificationStore) {}

  /**
   * Processes the event and updates the state or notifications it affects.
   */
  async handle(input: ReportStatusNotificationInput): Promise<void> {
    const copy = {
      REPORT_VERIFIED: [
        'Laporan diverifikasi',
        `${
          input.reportNumber
        } telah diverifikasi dan siap diteruskan untuk penanganan.`,
      ],
      REPORT_INFORMATION_REQUESTED: [
        'Informasi tambahan diperlukan',
        `${input.reportNumber} menunggu informasi tambahan dari pelapor.`,
      ],
    } as const;
    for (const recipientId of new Set(input.recipientIds)) {
      if (
        await this.notifications.hasProcessed(
          input.eventId,
          recipientId,
        )
      )
        continue;
      await this.notifications.save({
        id: `${input.eventId}:${recipientId}`,
        recipientId,
        eventId: input.eventId,
        type: input.type,
        title: copy[input.type][0],
        message: copy[input.type][1],
        entityType: 'REPORT',
        entityId: input.reportId,
        href: `/admin/reports/${encodeURIComponent(input.reportId)}`,
        createdAt: input.occurredAt,
        readAt: null,
      });
      await this.notifications.markProcessed(
        input.eventId,
        recipientId,
      );
    }
  }
}

const reasonLabels = {
  NOT_HANDLED: {
    id: 'Belum ditangani',
    en: 'Not handled yet',
  },
  CONDITION_WORSENED: {
    id: 'Kerusakan memburuk',
    en: 'Condition has worsened',
  },
  DANGEROUS: { id: 'Berbahaya', en: 'Dangerous' },
  TRAFFIC_DISRUPTION: {
    id: 'Mengganggu lalu lintas',
    en: 'Disrupting traffic',
  },
  FLOODING: {
    id: 'Mengakibatkan banjir',
    en: 'Causing flooding',
  },
  OTHER: { id: 'Lainnya', en: 'Other' },
} as const;

export class PublicReportFollowUpNotificationConsumer {
  /**
   * Initializes the dependencies and starting state for public report
   * follow up notification
   * consumer.
   */
  constructor(private readonly notifications: NotificationStore) {}

  /**
   * Processes the event and updates the state or notifications it affects.
   */
  async handle(
    event: EventEnvelope<PublicReportFollowUpSubmittedData>,
    adminRecipientIds: readonly string[],
  ): Promise<void> {
    const label = reasonLabels[event.data.reasonCode];
    for (const recipientId of new Set(adminRecipientIds)) {
      if (
        await this.notifications.hasProcessed(
          event.eventId,
          recipientId,
        )
      )
        continue;
      await this.notifications.save({
        id: `${event.eventId}:${recipientId}`,
        recipientId,
        eventId: event.eventId,
        type: 'PUBLIC_REPORT_FOLLOW_UP',
        title: 'Tindak lanjut baru dari masyarakat',
        message:
          `Laporan ${
            event.data.reportNumber
          } menerima tindak lanjut: ${
            label.id
          }.`,
        entityType: 'REPORT',
        entityId: event.data.reportId,
        href: `/admin/reports/${encodeURIComponent(
          event.data.reportId,
        )}`,
        createdAt: event.occurredAt,
        readAt: null,
      });
      await this.notifications.markProcessed(
        event.eventId,
        recipientId,
      );
    }
  }
}

export class WorkflowNotificationConsumer {
  /**
   * Initializes the dependencies and starting state for workflow
   * notification consumer.
   */
  constructor(private readonly notifications: NotificationStore) {}

  /**
   * Hanya nomor laporan dan aksi yang dikirim, tidak ada identitas pelapor
   * di pesan.
   */
  async handle(input: {
    eventId: string;
    reportId: string;
    reportNumber: string;
    type:
      | 'ASSIGNMENT_CREATED'
      | 'INSPECTION_ASSIGNMENT_CREATED'
      | 'FIELD_ASSESSMENT_SUBMITTED'
      | 'REPAIR_CREW_ASSIGNED'
      | 'WORK_RESULT_SUBMITTED'
      | 'WORK_REPAIR_REQUESTED';
    recipientIds: readonly string[];
    occurredAt: string;
  }): Promise<void> {
    const copy = {
      ASSIGNMENT_CREATED: [
        'Tugas baru',
        `${input.reportNumber} ditugaskan kepada Anda.`,
      ],
      INSPECTION_ASSIGNMENT_CREATED: [
        'Tugas inspeksi baru',
        `${input.reportNumber} menunggu inspeksi lapangan Anda.`,
      ],
      FIELD_ASSESSMENT_SUBMITTED: [
        'Hasil inspeksi diterima',
        `${input.reportNumber} menunggu pembentukan tim kerja.`,
      ],
      REPAIR_CREW_ASSIGNED: [
        'Tugas penanganan baru',
        `${input.reportNumber} siap dikerjakan oleh tim Anda.`,
      ],
      WORK_RESULT_SUBMITTED: [
        'Hasil pekerjaan menunggu verifikasi',
        `${input.reportNumber} siap ditinjau.`,
      ],
      WORK_REPAIR_REQUESTED: [
        'Perbaikan pekerjaan diminta',
        `${input.reportNumber} memerlukan perbaikan.`,
      ],
    } as const;
    for (const recipientId of new Set(input.recipientIds)) {
      if (
        await this.notifications.hasProcessed(
          input.eventId,
          recipientId,
        )
      )
        continue;
      await this.notifications.save({
        id: `${input.eventId}:${recipientId}`,
        recipientId,
        eventId: input.eventId,
        type: input.type,
        title: copy[input.type][0],
        message: copy[input.type][1],
        entityType: 'REPORT',
        entityId: input.reportId,
        href: `/admin/reports/${encodeURIComponent(input.reportId)}`,
        createdAt: input.occurredAt,
        readAt: null,
      });
      await this.notifications.markProcessed(
        input.eventId,
        recipientId,
      );
    }
  }
}

export class InMemoryNotificationStore implements NotificationStore {
  private readonly notifications = new Map<string, Notification>();
  private readonly processed = new Set<string>();

  /** Checks for processed. */
  async hasProcessed(
    eventId: string,
    recipientId: string,
  ): Promise<boolean> {
    return this.processed.has(
      this.processingKey(eventId, recipientId),
    );
  }

  /** Saves in memory notification store data for the caller. */
  async save(notification: Notification): Promise<void> {
    const key = this.processingKey(
      notification.eventId,
      notification.recipientId,
    );
    if (!this.notifications.has(key))
      this.notifications.set(key, { ...notification });
  }

  /** Marks in memory notification store as processed. */
  async markProcessed(
    eventId: string,
    recipientId: string,
  ): Promise<void> {
    this.processed.add(this.processingKey(eventId, recipientId));
  }

  /**
   * Lists in memory notification store entries visible to the recipient.
   */
  async listForRecipient(recipientId: string): Promise<Notification[]> {
    return [...this.notifications.values()]
      .filter(
        (notification) => notification.recipientId === recipientId,
      )
      .sort(
        (left, right) =>
          right.createdAt.localeCompare(left.createdAt) ||
          right.id.localeCompare(left.id),
      )
      .map((notification) => ({ ...notification }));
  }

  /** Counts notifications that the current recipient has not read. */
  async unreadCount(recipientId: string): Promise<number> {
    return [...this.notifications.values()].filter(
      (notification) =>
        notification.recipientId === recipientId &&
          notification.readAt === null,
    ).length;
  }

  /** Marks in memory notification store as read. */
  async markRead(
    notificationId: string,
    recipientId: string,
    readAt: string,
  ): Promise<void> {
    for (const [key, notification] of this.notifications) {
      if (
        notification.id === notificationId &&
        notification.recipientId === recipientId
      ) {
        this.notifications.set(key, {
          ...notification,
          readAt,
        });
        return;
      }
    }
  }

  /** Marks all read. */
  async markAllRead(
    recipientId: string,
    readAt: string,
  ): Promise<void> {
    for (const [key, notification] of this.notifications) {
      if (
        notification.recipientId === recipientId &&
        notification.readAt === null
      ) {
        this.notifications.set(key, {
          ...notification,
          readAt,
        });
      }
    }
  }

  /**
   * Builds the key used to recognize an event that has already been
   * processed.
   */
  private processingKey(
    eventId: string,
    recipientId: string,
  ): string {
    return `${eventId}\u0000${recipientId}`;
  }
}

export class PostgreSqlNotificationStore implements NotificationStore {
  /**
   * Initializes the dependencies and starting state for postgre SQL
   * notification store.
   */
  constructor(private readonly database: NotificationSqlExecutor) {}

  /** Checks for processed. */
  async hasProcessed(
    eventId: string,
    recipientId: string,
  ): Promise<boolean> {
    const rows = (await this.database.query(
      `
      SELECT 1 AS processed FROM internal_notifications
      WHERE event_id = ? AND recipient_id = ? LIMIT 1
    `,
      [eventId, recipientId],
    )) as Array<Record<string, unknown>>;
    return rows.length > 0;
  }

  /** Saves postgre SQL notification store data for the caller. */
  async save(notification: Notification): Promise<void> {
    await this.database.query(
      `
        INSERT INTO internal_notifications (
          id, recipient_id, event_id, type, title, message, entity_type,
            entity_id, href,
            created_at, read_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
      `,
      [
        notification.id,
        notification.recipientId,
        notification.eventId,
        notification.type,
        notification.title,
        notification.message,
        notification.entityType,
        notification.entityId,
        notification.href,
        toDatabaseDate(notification.createdAt),
        toDatabaseDate(notification.readAt),
      ],
    );
  }

  /** Marks postgre SQL notification store as processed. */
  async markProcessed(
    _eventId: string,
    _recipientId: string,
  ): Promise<void> {
    // The unique notification row is the durable idempotency marker.
  }

  /**
   * Lists postgre SQL notification store entries visible to the recipient.
   */
  async listForRecipient(recipientId: string): Promise<Notification[]> {
    const rows = (await this.database.query(
      `
        SELECT id, recipient_id, event_id, type, title, message, entity_type,
          entity_id, href,
          created_at, read_at
        FROM internal_notifications WHERE recipient_id = ? ORDER BY created_at
          DESC, id DESC
      `,
      [recipientId],
    )) as Array<Record<string, unknown>>;
    return rows.map(mapNotification);
  }

  /** Counts notifications that the current recipient has not read. */
  async unreadCount(recipientId: string): Promise<number> {
    const rows = (await this.database.query(
      `
      SELECT COUNT(*) AS unread_count FROM internal_notifications
      WHERE recipient_id = ? AND read_at IS NULL
    `,
      [recipientId],
    )) as Array<Record<string, unknown>>;
    return Number(rows[0]?.unread_count ?? 0);
  }

  /** Marks postgre SQL notification store as read. */
  async markRead(
    notificationId: string,
    recipientId: string,
    readAt: string,
  ): Promise<void> {
    await this.database.query(
      `
      UPDATE internal_notifications SET read_at = COALESCE(read_at, ?)
      WHERE id = ? AND recipient_id = ?
    `,
      [toDatabaseDate(readAt), notificationId, recipientId],
    );
  }

  /** Marks all read. */
  async markAllRead(
    recipientId: string,
    readAt: string,
  ): Promise<void> {
    await this.database.query(
      `
      UPDATE internal_notifications SET read_at = ?
      WHERE recipient_id = ? AND read_at IS NULL
    `,
      [toDatabaseDate(readAt), recipientId],
    );
  }
}

/** Maps notification. */
function mapNotification(row: Record<string, unknown>): Notification {
  return {
    id: String(row.id),
    recipientId: String(row.recipient_id),
    eventId: String(row.event_id),
    type: String(row.type) as Notification['type'],
    title: String(row.title),
    message: String(row.message),
    entityType: String(
      row.entity_type,
    ) as Notification['entityType'],
    entityId: String(row.entity_id),
    href: String(row.href),
    createdAt: fromDatabaseDate(row.created_at),
    readAt: nullableDatabaseDate(row.read_at),
  };
}

/** Converts the input to database date. */
function toDatabaseDate(value: string | null): string | null {
  if (value === null) return null;
  return new Date(value).toISOString();
}

/**
 * Converts database date to the representation used by idempotent event
 * consumer.
 */
function fromDatabaseDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const normalized = String(value).replace(' ', 'T');
  return new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(normalized)
      ? normalized
      : `${normalized}Z`,
  ).toISOString();
}

/** Reads a database date and preserves an absent value as null. */
function nullableDatabaseDate(value: unknown): string | null {
  return value === null || value === undefined
    ? null
    : fromDatabaseDate(value);
}
