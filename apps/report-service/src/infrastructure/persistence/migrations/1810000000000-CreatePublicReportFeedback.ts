import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePublicReportFeedback1810000000000
  implements MigrationInterface
{
  name = 'CreatePublicReportFeedback1810000000000';
  /**
   * Applies the database changes for create public report
   * feedback1810000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        CREATE TABLE public_report_feedback (
          id UUID PRIMARY KEY, report_id UUID NOT NULL REFERENCES reports(id) ON
            DELETE
            RESTRICT,
          work_submission_id UUID NOT NULL UNIQUE REFERENCES
            work_submissions(id) ON DELETE
            RESTRICT,
          rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
            comment VARCHAR(500),
          public_display_consent_at TIMESTAMPTZ, feedback_status VARCHAR(40) NOT
            NULL,
          moderation_status VARCHAR(40) NOT NULL,
            submitted_at TIMESTAMPTZ NOT NULL,
          moderated_by_user_id VARCHAR(100), moderated_at TIMESTAMPTZ,
            moderation_reason
            VARCHAR(500),
          published_at TIMESTAMPTZ, invalidated_at TIMESTAMPTZ,
            invalidation_reason
            VARCHAR(120),
          created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_public_report_feedback_report ON public_report_feedback
          (report_id);
        CREATE INDEX IDX_public_report_feedback_status_submitted ON
          public_report_feedback
          (feedback_status, submitted_at);
        CREATE INDEX IDX_public_report_feedback_moderation_submitted ON
          public_report_feedback
          (moderation_status, submitted_at);
        CREATE INDEX IDX_public_report_feedback_rating_submitted ON
          public_report_feedback
          (rating, submitted_at);
      `,
    );
  }
  /**
   * Rolls back the database changes for create public report
   * feedback1810000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE public_report_feedback');
  }
}
