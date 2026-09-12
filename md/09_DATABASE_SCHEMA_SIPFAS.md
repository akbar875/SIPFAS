# Database Schema SIPFAS

## Database
Gunakan PostgreSQL dan migration versioned.

## users
Field:
- id UUID primary key
- email varchar unique not null
- password_hash text not null
- role enum not null
- status enum not null
- created_at timestamptz
- updated_at timestamptz
- last_login_at timestamptz nullable

Role:
CITIZEN, ADMIN, OFFICER, SUPERVISOR.

Status:
ACTIVE, INACTIVE, LOCKED.

## citizen_profiles
- user_id UUID primary key FK users
- full_name varchar(150)
- phone varchar(30)
- created_at
- updated_at

## officer_profiles
- user_id UUID primary key FK users
- full_name
- employee_code
- department_id
- division_id
- team_name
- is_available
- timestamps

## departments
- id UUID PK
- code unique
- name
- is_active
- timestamps

Seed awal:
PUPR, DISHUB, DLH, BPBD.

## divisions
- id UUID PK
- department_id FK
- code
- name
- is_active
- timestamps

Unique:
department_id + code.

## categories
- id UUID PK
- code unique
- name
- default_department_id nullable
- default_division_id nullable
- is_active
- timestamps

## reports
- id UUID PK
- report_number varchar unique
- citizen_id FK users
- category_id FK categories
- description varchar(500)
- status enum
- priority enum nullable
- department_id nullable
- division_id nullable
- created_at
- updated_at
- verified_at nullable
- assigned_at nullable
- started_at nullable
- completed_at nullable
- verified_completed_at nullable
- target_response_at nullable
- target_completion_at nullable
- is_overdue boolean default false
- reopened_count int default 0

Index:
status, priority, category_id, department_id, division_id, citizen_id, created_at, target_completion_at, is_overdue.

## report_locations
- report_id UUID PK FK reports
- latitude numeric(9,6)
- longitude numeric(9,6)
- address text nullable
- landmark text nullable
- created_at

Constraint:
latitude -90 sampai 90.
longitude -180 sampai 180.

## report_photos
- id UUID PK
- report_id FK
- type enum
- storage_key
- thumbnail_key nullable
- mime_type
- size_bytes
- created_by
- created_at

Type:
REPORT_INITIAL, WORK_BEFORE, WORK_PROGRESS, WORK_AFTER, CITIZEN_REOPEN_EVIDENCE.

## report_status_history
- id UUID PK
- report_id FK
- from_status nullable
- to_status
- actor_id
- note nullable
- created_at

## assignments
- id UUID PK
- report_id FK
- officer_id nullable
- team_name nullable
- assigned_by
- assigned_at
- target_completion_at
- note
- status
- ended_at nullable

Satu report hanya boleh memiliki satu assignment aktif.

## verifications
- id UUID PK
- report_id FK
- verification_type
- decision
- verified_by
- reason nullable
- created_at

## escalations
- id UUID PK
- report_id FK
- level
- reason
- action_taken
- created_by
- created_at
- resolved_at nullable

## follow_ups
- id UUID PK
- report_id FK
- citizen_id
- reason_code
- description
- created_at

## notifications
- id UUID PK
- user_id
- type
- title
- message
- entity_type
- entity_id
- created_at
- read_at nullable

## ratings
- id UUID PK
- report_id UUID unique
- citizen_id
- score smallint check 1..5
- comment nullable
- created_at

## audit_logs
- id UUID PK
- actor_id nullable
- action
- resource_type
- resource_id
- old_value jsonb nullable
- new_value jsonb nullable
- request_id
- created_at

Audit log tidak dapat diedit melalui flow normal.

## Transaction wajib
Gunakan transaction untuk:
- create report
- verification dan status history
- assignment atau reassignment
- submit work result
- result approval
- reopen
- merge duplicate
- SLA override
