import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReportCore1700000000000 implements MigrationInterface {
  name = 'CreateReportCore1700000000000';

  /** Applies the database changes for create report core1700000000000. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE EXTENSION IF NOT EXISTS postgis',
    );
    await queryRunner.query(
      `
        CREATE TABLE reports (
          id UUID PRIMARY KEY,
          report_number VARCHAR(32) NOT NULL UNIQUE,
          category_id VARCHAR(80) NOT NULL,
          status VARCHAR(64) NOT NULL,
          priority VARCHAR(32),
          department_id VARCHAR(100),
          division_id VARCHAR(100),
          assigned_officer_id VARCHAR(100),
          is_overdue BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL,
          snapshot JSONB NOT NULL
        );
        CREATE INDEX IDX_reports_status_created ON reports (status, created_at);
        CREATE INDEX IDX_reports_category_created ON reports (category_id,
          created_at);
        CREATE INDEX IDX_reports_department_status ON reports (department_id,
          status);
        CREATE INDEX IDX_reports_officer_status ON reports (assigned_officer_id,
          status);
        CREATE INDEX IDX_reports_priority_status ON reports (priority, status);
        CREATE INDEX IDX_reports_overdue_updated ON reports (is_overdue,
          updated_at);
        CREATE TABLE report_number_sequences (
          sequence_year SMALLINT PRIMARY KEY CHECK (sequence_year > 0),
          next_value INTEGER NOT NULL CHECK (next_value > 0)
        );
        CREATE TABLE media_objects (
          media_id UUID PRIMARY KEY,
          purpose VARCHAR(40) NOT NULL,
          mime_type VARCHAR(40) NOT NULL,
          object_path VARCHAR(500) NOT NULL UNIQUE,
          size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
          owner_id VARCHAR(100),
          attached_report_id UUID REFERENCES reports(id) ON DELETE RESTRICT,
          deleted_at TIMESTAMPTZ,
          quarantined_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IDX_media_objects_report ON media_objects
          (attached_report_id);
        CREATE INDEX IDX_media_objects_owner ON media_objects (owner_id,
          purpose);
        CREATE TABLE internal_notifications (
          id VARCHAR(180) PRIMARY KEY,
          recipient_id VARCHAR(100) NOT NULL,
          event_id VARCHAR(120) NOT NULL,
          type VARCHAR(80) NOT NULL,
          title VARCHAR(200) NOT NULL,
          message VARCHAR(500) NOT NULL,
          entity_type VARCHAR(80) NOT NULL,
          entity_id VARCHAR(100) NOT NULL,
          href VARCHAR(500) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL,
          read_at TIMESTAMPTZ,
          CONSTRAINT UQ_internal_notifications_delivery UNIQUE (event_id,
            recipient_id)
        );
        CREATE INDEX IDX_internal_notifications_inbox ON internal_notifications
          (recipient_id,
          read_at, created_at);
        CREATE TABLE tracking_credentials (
          lookup_hash CHAR(64) PRIMARY KEY,
          report_id UUID NOT NULL REFERENCES reports(id) ON DELETE RESTRICT,
          verifier_hash CHAR(64) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL,
          last_used_at TIMESTAMPTZ,
          revoked_at TIMESTAMPTZ
        );
        CREATE INDEX IDX_tracking_credentials_report ON tracking_credentials
          (report_id,
          revoked_at, created_at);
        CREATE TABLE tracking_sessions (
          session_id UUID PRIMARY KEY,
          report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_tracking_sessions_expiry ON tracking_sessions
          (expires_at);
        CREATE INDEX IDX_tracking_sessions_report ON tracking_sessions
          (report_id, expires_at);
        CREATE TABLE admin_sessions (
          session_hash CHAR(64) PRIMARY KEY,
          actor_json JSONB NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IDX_admin_sessions_expiry ON admin_sessions (expires_at);
        CREATE TABLE tracking_recovery_challenges (
          challenge_id UUID PRIMARY KEY,
          channel VARCHAR(10) NOT NULL,
          candidate_report_ids JSONB NOT NULL,
          code_hash CHAR(64) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          attempt_count SMALLINT NOT NULL CHECK (attempt_count >= 0),
          verified_at TIMESTAMPTZ,
          consumed_at TIMESTAMPTZ
        );
        CREATE INDEX IDX_tracking_recovery_challenge_expiry ON
          tracking_recovery_challenges
          (expires_at);
        CREATE TABLE tracking_recovery_grants (
          grant_id UUID PRIMARY KEY,
          candidates_json JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          consumed_at TIMESTAMPTZ
        );
        CREATE INDEX IDX_tracking_recovery_grant_expiry ON
          tracking_recovery_grants
          (expires_at);
        CREATE TABLE report_idempotency (
          idempotency_key VARCHAR(100) PRIMARY KEY,
          report_id UUID NOT NULL REFERENCES reports(id) ON DELETE RESTRICT,
          fingerprint CHAR(64) NOT NULL,
          response_json JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE reporter_contact_lookup (
          report_id UUID PRIMARY KEY REFERENCES reports(id) ON DELETE RESTRICT,
          email_lookup_hash CHAR(64) NOT NULL,
          phone_lookup_hash CHAR(64) NOT NULL
        );
        CREATE INDEX IDX_reporter_contact_email ON reporter_contact_lookup
          (email_lookup_hash);
        CREATE INDEX IDX_reporter_contact_phone ON reporter_contact_lookup
          (phone_lookup_hash);
        CREATE TABLE report_outbox (
          event_id UUID PRIMARY KEY,
          event_type VARCHAR(120) NOT NULL,
          aggregate_id UUID,
          occurred_at TIMESTAMPTZ NOT NULL,
          envelope_json JSONB NOT NULL,
          published_at TIMESTAMPTZ,
          attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0)
        );
        CREATE INDEX IDX_report_outbox_pending ON report_outbox (published_at,
          occurred_at);
        CREATE TABLE report_audit_log (
          event_id UUID PRIMARY KEY,
          actor_id VARCHAR(100),
          actor_role VARCHAR(40) NOT NULL,
          action VARCHAR(120) NOT NULL,
          resource_type VARCHAR(80) NOT NULL,
          resource_id VARCHAR(100) NOT NULL,
          request_id VARCHAR(100) NOT NULL,
          previous_state VARCHAR(80),
          next_state VARCHAR(80),
          result VARCHAR(20),
          reason_summary VARCHAR(500),
          safe_metadata JSONB,
          created_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_report_audit_resource ON report_audit_log
          (resource_type,
          resource_id, created_at);
        CREATE INDEX IDX_report_audit_actor ON report_audit_log (actor_id,
          created_at);
        CREATE INDEX IDX_report_audit_action ON report_audit_log (action,
          created_at);
        CREATE TABLE workflow_idempotency (
          idempotency_key VARCHAR(100) PRIMARY KEY,
          action VARCHAR(120) NOT NULL,
          resource_id VARCHAR(100) NOT NULL,
          result_id VARCHAR(100) NOT NULL,
          fingerprint CHAR(64) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE public_follow_up_idempotency (
          idempotency_key VARCHAR(100) PRIMARY KEY,
          report_id UUID NOT NULL REFERENCES reports(id) ON DELETE RESTRICT,
          fingerprint CHAR(64) NOT NULL,
          follow_up_id UUID NOT NULL,
          submitted_at TIMESTAMPTZ NOT NULL,
          next_eligible_at TIMESTAMPTZ NOT NULL
        );
        CREATE TABLE public_feedback_idempotency (
          idempotency_key VARCHAR(100) PRIMARY KEY,
          report_id UUID NOT NULL REFERENCES reports(id) ON DELETE RESTRICT,
          work_submission_id UUID NOT NULL,
          fingerprint CHAR(64) NOT NULL,
          feedback_id UUID NOT NULL,
          response_json JSONB NOT NULL
        );
      `,
    );
  }

  /**
   * Rolls back the database changes for create report core1700000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE public_feedback_idempotency;
      DROP TABLE public_follow_up_idempotency;
      DROP TABLE workflow_idempotency;
      DROP TABLE report_audit_log;
      DROP TABLE report_outbox;
      DROP TABLE reporter_contact_lookup;
      DROP TABLE report_idempotency;
      DROP TABLE tracking_recovery_grants;
      DROP TABLE tracking_recovery_challenges;
      DROP TABLE admin_sessions;
      DROP TABLE tracking_sessions;
      DROP TABLE tracking_credentials;
      DROP TABLE internal_notifications;
      DROP TABLE media_objects;
      DROP TABLE report_number_sequences;
      DROP TABLE reports;
    `);
  }
}
