import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePublicReportFollowUps1760000000000
  implements MigrationInterface
{
  name = 'CreatePublicReportFollowUps1760000000000';
  /**
   * Applies the database changes for create public report follow
   * ups1760000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        ALTER TABLE reports ADD COLUMN last_public_follow_up_at TIMESTAMPTZ;
        ALTER TABLE reports ADD COLUMN admin_attention_at TIMESTAMPTZ;
        UPDATE reports SET admin_attention_at = created_at WHERE
          admin_attention_at IS NULL;
        ALTER TABLE reports ALTER COLUMN admin_attention_at SET NOT NULL;
        CREATE INDEX IDX_reports_admin_attention_at ON reports
          (admin_attention_at);
        CREATE TABLE report_public_follow_ups (
          id UUID PRIMARY KEY,
          report_id UUID NOT NULL REFERENCES reports(id) ON DELETE RESTRICT,
          reason_code VARCHAR(50) NOT NULL,
          note VARCHAR(500) NOT NULL,
          submitted_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_report_public_follow_ups_report_submitted ON
          report_public_follow_ups
          (report_id, submitted_at);
        CREATE INDEX IDX_report_public_follow_ups_submitted ON
          report_public_follow_ups
          (submitted_at);
      `,
    );
  }
  /**
   * Rolls back the database changes for create public report follow
   * ups1760000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        DROP TABLE report_public_follow_ups;
          DROP INDEX IDX_reports_admin_attention_at;
          ALTER TABLE reports DROP COLUMN admin_attention_at;
          ALTER TABLE reports DROP COLUMN last_public_follow_up_at;
      `,
    );
  }
}
