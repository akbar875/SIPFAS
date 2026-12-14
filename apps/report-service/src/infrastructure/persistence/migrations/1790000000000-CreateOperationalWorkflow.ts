import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOperationalWorkflow1790000000000
  implements MigrationInterface
{
  name = 'CreateOperationalWorkflow1790000000000';
  /**
   * Applies the database changes for create operational
   * workflow1790000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        CREATE TABLE report_assignments (
          id UUID PRIMARY KEY, report_id UUID NOT NULL REFERENCES reports(id) ON
            DELETE
            RESTRICT,
          agency_id VARCHAR(100) NOT NULL, team_id VARCHAR(100) NOT NULL,
            officer_user_id
            VARCHAR(100) NOT NULL,
          target_completion_at TIMESTAMPTZ NOT NULL,
            instruction_note VARCHAR(1000),
            assigned_by VARCHAR(100) NOT NULL,
          assigned_at TIMESTAMPTZ NOT NULL, ended_at TIMESTAMPTZ,
            is_active BOOLEAN NOT NULL
            DEFAULT TRUE
        );
        CREATE INDEX IDX_report_assignments_report_active ON report_assignments
          (report_id,
          is_active);
        CREATE INDEX IDX_report_assignments_officer_active ON report_assignments
          (officer_user_id, is_active);
        CREATE TABLE work_submissions (
          id UUID PRIMARY KEY, report_id UUID NOT NULL REFERENCES reports(id) ON
            DELETE
            RESTRICT,
          assignment_officer_id VARCHAR(100) NOT NULL,
            version INTEGER NOT NULL CHECK (version
            > 0),
          submitted_by VARCHAR(100) NOT NULL, result_note VARCHAR(2000) NOT
            NULL, submitted_at
            TIMESTAMPTZ NOT NULL,
          supersedes_submission_id UUID REFERENCES work_submissions(id) ON
            DELETE RESTRICT,
          CONSTRAINT UQ_work_submissions_report_version UNIQUE (report_id,
            version)
        );
        CREATE INDEX IDX_work_submissions_report_submitted ON work_submissions
          (report_id,
          submitted_at);
        CREATE TABLE work_submission_media (
          work_submission_id UUID NOT NULL REFERENCES work_submissions(id) ON
            DELETE RESTRICT,
          phase VARCHAR(16) NOT NULL CHECK (phase IN
            ('BEFORE','PROCESS','AFTER')),
          media_object_id UUID NOT NULL, sort_order INTEGER NOT NULL CHECK
            (sort_order >= 0),
          PRIMARY KEY (work_submission_id, media_object_id)
        );
        CREATE INDEX IDX_work_submission_media_phase ON work_submission_media
          (work_submission_id, phase, sort_order);
        CREATE TABLE work_reviews (
          id UUID PRIMARY KEY, work_submission_id UUID NOT NULL UNIQUE
            REFERENCES
            work_submissions(id) ON DELETE RESTRICT,
        reviewer_id VARCHAR(100),
        decision VARCHAR(20) NOT NULL CHECK (decision IN ('APPROVE',
          'REQUEST_REPAIR')),
          note VARCHAR(2000), reviewed_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_work_reviews_submission_reviewed ON work_reviews
          (work_submission_id,
          reviewed_at);
        CREATE TABLE report_timeline_events (
          id UUID PRIMARY KEY, report_id UUID NOT NULL REFERENCES reports(id) ON
            DELETE
            RESTRICT,
          sequence_no INTEGER NOT NULL CHECK (sequence_no > 0),
            event_type VARCHAR(100) NOT
            NULL,
          label VARCHAR(200) NOT NULL, note VARCHAR(2000),
            occurred_at TIMESTAMPTZ NOT NULL,
          CONSTRAINT UQ_report_timeline_sequence UNIQUE (report_id, sequence_no)
        );
        CREATE INDEX IDX_report_timeline_order ON report_timeline_events
          (report_id,
          occurred_at, sequence_no);
      `,
    );
  }
  /**
   * Rolls back the database changes for create operational
   * workflow1790000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        DROP TABLE report_timeline_events;
          DROP TABLE work_reviews;
          DROP TABLE work_submission_media;
          DROP TABLE work_submissions;
          DROP TABLE report_assignments;
      `,
    );
  }
}
