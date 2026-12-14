import type {
  AdminReportFollowUpDto,
  PublicFollowUpReasonCode,
  PublicReportFollowUpDto,
} from '@sipfas/shared-types';

export interface PublicReportFollowUpSnapshot {
  id: string;
  reportId: string;
  reasonCode: PublicFollowUpReasonCode;
  note: string;
  submittedAt: string;
  createdAt: string;
}

export class PublicReportFollowUp {
  /**
   * Initializes the dependencies and starting state for public report
   * follow up.
   */
  private constructor(
    private readonly props: PublicReportFollowUpSnapshot,
  ) {}

  /** Creates public report follow up data for the caller. */
  static create(input: PublicReportFollowUpSnapshot): PublicReportFollowUp {
    return new PublicReportFollowUp({ ...input });
  }

  /** Restores the domain object from its stored snapshot. */
  static rehydrate(
    snapshot: PublicReportFollowUpSnapshot,
  ): PublicReportFollowUp {
    return new PublicReportFollowUp({ ...snapshot });
  }

  /** Exposes the stable identifier used to reference this record. */
  get id(): string {
    return this.props.id;
  }
  /** Returns the identifier linking this record to its report. */
  get reportId(): string {
    return this.props.reportId;
  }
  /** Returns the reason recorded for the public follow-up. */
  get reasonCode(): PublicFollowUpReasonCode {
    return this.props.reasonCode;
  }
  /** Returns the note supplied with the public follow-up. */
  get note(): string {
    return this.props.note;
  }
  /** Returns the time at which the follow-up was submitted. */
  get submittedAt(): string {
    return this.props.submittedAt;
  }

  /** Converts the input to public DTO. */
  toPublicDto(): PublicReportFollowUpDto {
    return {
      followUpId: this.props.id,
      note: this.props.note,
      submittedAt: this.props.submittedAt,
    };
  }

  /** Converts the input to admin DTO. */
  toAdminDto(): AdminReportFollowUpDto {
    return {
      ...this.toPublicDto(),
      reasonCode: this.props.reasonCode,
    };
  }

  /** Converts the input to snapshot. */
  toSnapshot(): PublicReportFollowUpSnapshot {
    return { ...this.props };
  }
}
