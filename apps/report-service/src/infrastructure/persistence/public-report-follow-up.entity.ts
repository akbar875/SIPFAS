import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import type {
  PublicFollowUpReasonCode,
} from '@sipfas/shared-types';

@Entity({ name: 'report_public_follow_ups' })
@Index(
  'IDX_report_public_follow_ups_report_submitted',
  ['reportId', 'submittedAt'],
)
@Index('IDX_report_public_follow_ups_submitted', ['submittedAt'])
export class ReportPublicFollowUpRecord {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Column({ name: 'report_id', type: 'uuid' })
  reportId!: string;

  @Column({
    name: 'reason_code',
    type: 'varchar',
    length: 50,
  })
  reasonCode!: PublicFollowUpReasonCode;

  @Column({ type: 'varchar', length: 500 })
  note!: string;

  @Column(
    {
      name: 'submitted_at',
      type: 'timestamptz',
      precision: 3,
    },
  )
  submittedAt!: Date;

  @Column({
    name: 'created_at',
    type: 'timestamptz',
    precision: 3,
  })
  createdAt!: Date;
}
