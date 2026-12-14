import type { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateAdminOperations1860000000000 implements MigrationInterface {
  name = 'CreateAdminOperations1860000000000';
  /**
   * Applies the database changes for create admin operations1860000000000.
   */
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      `
        CREATE TABLE operations_records (key VARCHAR(200) PRIMARY KEY,
          value JSONB NOT NULL,
          version INTEGER NOT NULL CHECK (version > 0));
              CREATE TABLE operations_audit (event_id UUID PRIMARY KEY,
                entry JSONB NOT NULL);
              CREATE TABLE dynamic_assignment_state (id INTEGER PRIMARY KEY
                CHECK (id = 1),
                snapshot JSONB NOT NULL);
              INSERT INTO dynamic_assignment_state VALUES (1,
                '{"workstreams":[],"replays":[]}');
      `,
    );
    await runner.query(
      `
        ALTER TABLE report_outbox ADD COLUMN notification_delivered_at
          TIMESTAMPTZ, ADD COLUMN
          notification_next_attempt_at TIMESTAMPTZ,
            ADD COLUMN notification_attempts INTEGER NOT
          NULL DEFAULT 0;
              CREATE INDEX IDX_outbox_notification_pending ON report_outbox
                (notification_next_attempt_at, occurred_at) WHERE
                  notification_delivered_at IS
                NULL;
      `,
    );
  }
  /**
   * Rolls back the database changes for create admin
   * operations1860000000000.
   */
  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      `
        DROP INDEX IDX_outbox_notification_pending;
          ALTER TABLE report_outbox DROP COLUMN notification_delivered_at,
            DROP COLUMN
          notification_next_attempt_at, DROP COLUMN notification_attempts;
          DROP TABLE dynamic_assignment_state;
          DROP TABLE operations_audit;
          DROP TABLE operations_records;
      `,
    );
  }
}
