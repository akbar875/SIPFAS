import type { MigrationInterface, QueryRunner } from 'typeorm';

export class HardenTrackingSessions1840000000000
  implements MigrationInterface
{
  name = 'HardenTrackingSessions1840000000000';
  /**
   * Applies the database changes for harden tracking sessions1840000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    // Legacy bearer sessions cannot be converted because only their raw
    // values were stored.
    await queryRunner.query(
      `
        DROP TABLE tracking_sessions;
        CREATE TABLE tracking_sessions (
          session_hash CHAR(64) PRIMARY KEY, report_id UUID NOT NULL REFERENCES
            reports(id) ON
            DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_tracking_sessions_expiry ON tracking_sessions
          (expires_at);
        CREATE INDEX IDX_tracking_sessions_report ON tracking_sessions
          (report_id, expires_at);
      `,
    );
  }
  /**
   * Rolls back the database changes for harden tracking
   * sessions1840000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        DROP TABLE tracking_sessions;
          CREATE TABLE tracking_sessions (session_id UUID PRIMARY KEY,
            report_id UUID NOT NULL
          REFERENCES reports(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL, expires_at
          TIMESTAMPTZ NOT NULL);
          CREATE INDEX IDX_tracking_sessions_expiry ON tracking_sessions
            (expires_at);
          CREATE INDEX IDX_tracking_sessions_report ON tracking_sessions
            (report_id,
          expires_at);
      `,
    );
  }
}
