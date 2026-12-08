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
  private constructor(private readonly props: PublicReportFollowUpSnapshot) {}

  static create(input: PublicReportFollowUpSnapshot): PublicReportFollowUp {
    return new PublicReportFollowUp({ ...input });
  }

  static rehydrate(snapshot: PublicReportFollowUpSnapshot): PublicReportFollowUp {
    return new PublicReportFollowUp({ ...snapshot });
  }

  get id(): string { return this.props.id; }
  get reportId(): string { return this.props.reportId; }
  get reasonCode(): PublicFollowUpReasonCode { return this.props.reasonCode; }
  get note(): string { return this.props.note; }
  get submittedAt(): string { return this.props.submittedAt; }

  toPublicDto(): PublicReportFollowUpDto {
    return { followUpId: this.props.id, note: this.props.note, submittedAt: this.props.submittedAt };
  }

  toAdminDto(): AdminReportFollowUpDto {
    return { ...this.toPublicDto(), reasonCode: this.props.reasonCode };
  }

  toSnapshot(): PublicReportFollowUpSnapshot {
    return { ...this.props };
  }
}
