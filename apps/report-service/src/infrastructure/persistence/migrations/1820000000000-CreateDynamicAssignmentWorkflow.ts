import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDynamicAssignmentWorkflow1820000000000
  implements MigrationInterface
{
  name = 'CreateDynamicAssignmentWorkflow1820000000000';
  /**
   * Applies the database changes for create dynamic assignment
   * workflow1820000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        CREATE TABLE field_resources (
          id UUID PRIMARY KEY, user_id VARCHAR(100) NOT NULL UNIQUE,
            agency_id VARCHAR(100)
            NOT NULL,
          organizational_unit_id VARCHAR(100) NOT NULL,
            active BOOLEAN NOT NULL DEFAULT TRUE,
          pic_eligible BOOLEAN NOT NULL DEFAULT FALSE,
            max_concurrent_assignments INTEGER
            CHECK (max_concurrent_assignments >= 0),
          home_work_zone VARCHAR(100), employment_status VARCHAR(50),
            created_at TIMESTAMPTZ
            NOT NULL, updated_at TIMESTAMPTZ NOT NULL
        );
        CREATE INDEX IDX_field_resources_agency_active ON field_resources
          (agency_id, active);
        CREATE TABLE skills (id UUID PRIMARY KEY,
          code VARCHAR(100) NOT NULL UNIQUE, name
          VARCHAR(200) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE);
        CREATE TABLE resource_skills (
          resource_id UUID NOT NULL REFERENCES field_resources(id) ON DELETE
            RESTRICT,
          skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
        qualification_status VARCHAR(32) NOT NULL CHECK (qualification_status IN
          (
          'QUALIFIED', 'EXPERT', 'TEMPORARILY_SUSPENDED', 'EXPIRED'
        )),
          skill_level VARCHAR(16) NOT NULL CHECK (skill_level IN
            ('QUALIFIED','EXPERT')),
          valid_from TIMESTAMPTZ NOT NULL, valid_until TIMESTAMPTZ,
            verified_by VARCHAR(100),
            PRIMARY KEY (resource_id, skill_id)
        );
        CREATE TABLE resource_availability (
          id UUID PRIMARY KEY, resource_id UUID NOT NULL REFERENCES
            field_resources(id) ON
            DELETE RESTRICT,
        status VARCHAR(16) NOT NULL CHECK (status IN (
          'AVAILABLE', 'BUSY', 'UNAVAILABLE', 'OFF_DUTY', 'ON_LEAVE', 'INACTIVE'
        )),
          starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ,
            source VARCHAR(100) NOT NULL,
            reason_code VARCHAR(100)
        );
        CREATE INDEX IDX_resource_availability_lookup ON resource_availability
          (resource_id,
          starts_at, ends_at);
        CREATE TABLE report_agency_workstreams (
          id UUID PRIMARY KEY, report_id UUID NOT NULL REFERENCES reports(id) ON
            DELETE
            RESTRICT,
          agency_id VARCHAR(100) NOT NULL, division_id VARCHAR(100) NOT NULL,
            phase
            VARCHAR(80) NOT NULL,
          routing_note VARCHAR(1000), routed_by_admin_id VARCHAR(100) NOT NULL,
            routed_at
            TIMESTAMPTZ NOT NULL,
          approved_at TIMESTAMPTZ, cancelled_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL,
          CONSTRAINT UQ_report_agency_workstreams_report_agency UNIQUE
            (report_id, agency_id)
        );
        CREATE INDEX IDX_report_agency_workstreams_phase ON
          report_agency_workstreams
          (agency_id, phase);
        CREATE TABLE inspection_assignments (
          id UUID PRIMARY KEY, report_agency_workstream_id UUID NOT NULL
            REFERENCES
            report_agency_workstreams(id) ON DELETE RESTRICT,
          resource_id UUID NOT NULL REFERENCES field_resources(id) ON DELETE
            RESTRICT,
          assignment_role VARCHAR(10) NOT NULL CHECK (assignment_role IN
            ('LEAD','MEMBER')),
          assigned_by_supervisor_id VARCHAR(100) NOT NULL,
            assigned_at TIMESTAMPTZ NOT NULL,
          started_at TIMESTAMPTZ, ended_at TIMESTAMPTZ
        );
        CREATE INDEX IDX_inspection_assignments_workstream ON
          inspection_assignments
          (report_agency_workstream_id, ended_at);
        CREATE TABLE workstream_resource_requirements (
          id UUID PRIMARY KEY, workstream_id UUID NOT NULL UNIQUE REFERENCES
            report_agency_workstreams(id) ON DELETE RESTRICT,
          inspection_id UUID, required_headcount INTEGER NOT NULL CHECK
            (required_headcount >
            0),
          estimated_duration_minutes INTEGER NOT NULL CHECK
            (estimated_duration_minutes > 0),
            work_zone VARCHAR(100),
          equipment_note VARCHAR(1000), created_by VARCHAR(100) NOT NULL,
            created_at
            TIMESTAMPTZ NOT NULL, confirmed_at TIMESTAMPTZ
        );
        CREATE TABLE workstream_required_skills (
          resource_requirement_id UUID NOT NULL REFERENCES
            workstream_resource_requirements(id) ON DELETE RESTRICT,
          skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
          minimum_level VARCHAR(16) NOT NULL CHECK (minimum_level IN
            ('QUALIFIED','EXPERT')),
          required_count INTEGER NOT NULL CHECK (required_count > 0),
            required BOOLEAN NOT
            NULL DEFAULT TRUE,
          PRIMARY KEY (resource_requirement_id, skill_id)
        );
        CREATE TABLE repair_crews (
          id UUID PRIMARY KEY, workstream_id UUID NOT NULL REFERENCES
            report_agency_workstreams(id) ON DELETE RESTRICT,
          work_cycle_id UUID NOT NULL, mode VARCHAR(10) NOT NULL DEFAULT
            'DYNAMIC' CHECK (mode
            IN ('DYNAMIC','FIXED')),
          required_headcount INTEGER NOT NULL CHECK (required_headcount > 0),
            instruction_note
            VARCHAR(1000),
          formed_by_supervisor_id VARCHAR(100) NOT NULL,
            formed_at TIMESTAMPTZ NOT NULL,
            active BOOLEAN NOT NULL DEFAULT TRUE,
          CONSTRAINT UQ_repair_crews_workstream_cycle UNIQUE (workstream_id,
            work_cycle_id)
        );
        CREATE TABLE repair_crew_members (
          id UUID PRIMARY KEY, repair_crew_id UUID NOT NULL REFERENCES
            repair_crews(id) ON
            DELETE RESTRICT,
          resource_id UUID NOT NULL REFERENCES field_resources(id) ON DELETE
            RESTRICT,
          crew_role VARCHAR(10) NOT NULL CHECK (crew_role IN ('PIC','MEMBER')),
          membership_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK
            (membership_status IN
            ('ACTIVE','REPLACED','REMOVED')),
          joined_at TIMESTAMPTZ NOT NULL, ended_at TIMESTAMPTZ
        );
        CREATE INDEX IDX_repair_crew_members_active ON repair_crew_members
          (repair_crew_id,
          membership_status);
        CREATE TABLE assignment_participation (
          id UUID PRIMARY KEY, repair_crew_member_id UUID NOT NULL UNIQUE
            REFERENCES
            repair_crew_members(id) ON DELETE RESTRICT,
        status VARCHAR(16) NOT NULL CHECK (status IN (
          'ASSIGNED', 'ACKNOWLEDGED', 'ACTIVE', 'COMPLETED',
          'UNAVAILABLE', 'REPLACED', 'REMOVED'
        )),
          acknowledged_at TIMESTAMPTZ, participation_started_at TIMESTAMPTZ,
            participation_ended_at TIMESTAMPTZ,
          unavailable_at TIMESTAMPTZ, updated_by VARCHAR(100) NOT NULL,
            updated_at TIMESTAMPTZ
            NOT NULL
        );
        CREATE TABLE crew_recommendation_snapshots (
          id UUID PRIMARY KEY, workstream_id UUID NOT NULL REFERENCES
            report_agency_workstreams(id) ON DELETE RESTRICT,
          resource_requirement_id UUID NOT NULL REFERENCES
            workstream_resource_requirements(id) ON DELETE RESTRICT,
          generated_at TIMESTAMPTZ NOT NULL, algorithm_version VARCHAR(100) NOT
            NULL,
            candidate_summary_safe_json JSONB NOT NULL
        );
        CREATE INDEX IDX_crew_recommendation_snapshots_workstream ON
          crew_recommendation_snapshots (workstream_id, generated_at);
        CREATE TABLE dynamic_process_slots (
          id UUID PRIMARY KEY, workstream_id UUID NOT NULL REFERENCES
            report_agency_workstreams(id) ON DELETE RESTRICT,
          slot_number SMALLINT NOT NULL CHECK (slot_number > 0),
            evidence_count INTEGER NOT
            NULL DEFAULT 0 CHECK (evidence_count >= 0),
          completed_at TIMESTAMPTZ, updated_by VARCHAR(100) NOT NULL,
            updated_at TIMESTAMPTZ
            NOT NULL,
          CONSTRAINT UQ_dynamic_process_slots_workstream_slot UNIQUE
            (workstream_id,
            slot_number)
        );
      `,
    );
  }
  /**
   * Rolls back the database changes for create dynamic assignment
   * workflow1820000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        DROP TABLE dynamic_process_slots;
          DROP TABLE crew_recommendation_snapshots;
          DROP TABLE assignment_participation;
          DROP TABLE repair_crew_members;
          DROP TABLE repair_crews;
          DROP TABLE workstream_required_skills;
          DROP TABLE workstream_resource_requirements;
          DROP TABLE inspection_assignments;
          DROP TABLE report_agency_workstreams;
          DROP TABLE resource_availability;
          DROP TABLE resource_skills;
          DROP TABLE skills;
          DROP TABLE field_resources;
      `,
    );
  }
}
