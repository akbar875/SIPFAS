import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import type {
  PublicFeedbackModerationStatus,
  PublicFeedbackStatus,
  PublicFeedbackRating,
} from '@sipfas/shared-types';

@Entity({ name: 'public_report_feedback' })
@Index(
  'UQ_public_report_feedback_work_submission',
  ['workSubmissionId'],
  { unique: true },
)
@Index('IDX_public_report_feedback_report', ['reportId'])
@Index(
  'IDX_public_report_feedback_status_submitted',
  ['feedbackStatus', 'submittedAt'],
)
@Index(
  'IDX_public_report_feedback_moderation_submitted',
  ['moderationStatus', 'submittedAt'],
)
@Index(
  'IDX_public_report_feedback_rating_submitted',
  ['rating', 'submittedAt'],
)
export class PublicReportFeedbackRecord {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Column({ name: 'report_id', type: 'uuid' })
  reportId!: string;

  @Column({ name: 'work_submission_id', type: 'uuid' })
  workSubmissionId!: string;

  @Column({ type: 'smallint' })
  rating!: PublicFeedbackRating;

  @Column({
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  comment!: string | null;

  @Column({
    name: 'photo_media_id',
    type: 'uuid',
    nullable: true,
  })
  photoMediaId!: string | null;

  @Column({
    name: 'public_display_consent_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
  })
  publicDisplayConsentAt!: Date | null;

  @Column({
    name: 'feedback_status',
    type: 'varchar',
    length: 40,
  })
  feedbackStatus!: PublicFeedbackStatus;

  @Column({
    name: 'moderation_status',
    type: 'varchar',
    length: 40,
  })
  moderationStatus!: PublicFeedbackModerationStatus;

  @Column(
    {
      name: 'submitted_at',
      type: 'timestamptz',
      precision: 3,
    },
  )
  submittedAt!: Date;

  @Column(
    {
      name: 'moderated_by_user_id',
      type: 'varchar',
      length: 100,
      nullable: true,
    },
  )
  moderatedByUserId!: string | null;

  @Column(
    {
      name: 'moderated_at',
      type: 'timestamptz',
      precision: 3,
      nullable: true,
    },
  )
  moderatedAt!: Date | null;

  @Column(
    {
      name: 'moderation_reason',
      type: 'varchar',
      length: 500,
      nullable: true,
    },
  )
  moderationReason!: string | null;

  @Column(
    {
      name: 'published_at',
      type: 'timestamptz',
      precision: 3,
      nullable: true,
    },
  )
  publishedAt!: Date | null;

  @Column(
    {
      name: 'invalidated_at',
      type: 'timestamptz',
      precision: 3,
      nullable: true,
    },
  )
  invalidatedAt!: Date | null;

  @Column(
    {
      name: 'invalidation_reason',
      type: 'varchar',
      length: 120,
      nullable: true,
    },
  )
  invalidationReason!: string | null;

  @Column({
    name: 'created_at',
    type: 'timestamptz',
    precision: 3,
  })
  createdAt!: Date;

  @Column({
    name: 'updated_at',
    type: 'timestamptz',
    precision: 3,
  })
  updatedAt!: Date;
}
