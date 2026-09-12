# MCP Tool Specification SIPFAS

## 1. Tujuan

Dokumen ini mendefinisikan tool MCP yang boleh tersedia.

Default rollout dimulai read-only.

## 2. Common Tool Contract

Setiap tool:

- memiliki schema strict
- tidak menerima role
- tidak menerima userId untuk impersonation
- menggunakan actor dari authorization context
- menggunakan application service
- menghasilkan structured output
- memiliki timeout
- memiliki rate limit
- diaudit

## 3. Read Tools

### Tool: get_report

Purpose:
Mengambil detail laporan yang boleh dilihat actor.

Input:

```json
{
  "reportId": "uuid-or-report-number"
}
```

Output:

```json
{
  "reportNumber": "LP-2026-000125",
  "category": "Jalan Berlubang",
  "status": "SEDANG_DITANGANI",
  "priority": "HIGH",
  "createdAt": "2026-09-03T09:42:00+07:00",
  "targetCompletionAt": "2026-09-06T09:42:00+07:00"
}
```

Roles:
CITIZEN owner, ADMIN scope, OFFICER assigned, SUPERVISOR scope.

Side effect:
NONE.

Confirmation:
No.

### Tool: list_reports

Input:

- status optional
- category optional
- priority optional
- department optional
- limit max 50
- cursor optional

Server applies scope automatically.

Do not support `all=true` that bypasses scope.

### Tool: get_report_timeline

Returns safe timeline.

Citizen gets public-safe timeline.

Internal actor may receive operational timeline based on permission.

### Tool: get_overdue_reports

Roles:
ADMIN, SUPERVISOR.

Output limit required.

### Tool: get_officer_tasks

Role:
OFFICER own tasks.
SUPERVISOR scope if supported.

### Tool: get_report_statistics

Roles:
ADMIN, SUPERVISOR.

Output:
aggregated metrics.

PII:
none.

## 4. Citizen Write Tools

### Tool: create_follow_up

Input:

```json
{
  "reportId": "...",
  "reasonCode": "NOT_HANDLED",
  "description": "..."
}
```

Server checks:

- ownership
- allowed status
- cooldown
- description length

Side effect:
LOW.

Confirmation:
Recommended.

### Tool: confirm_report_resolution

Input:

```json
{
  "reportId": "...",
  "resolved": true,
  "reason": null
}
```

If `resolved=false`, reason required.

## 5. Admin Write Tools

### Tool: verify_report

Role:
ADMIN.

Input:

- reportId
- categoryId
- departmentId
- divisionId optional
- priority

Preconditions:

- report status Menunggu Verifikasi
- admin scope

Side effect:
MEDIUM.

Confirmation:
Yes.

### Tool: reject_report

Input:

- reportId
- reason

Reason required.

Confirmation:
Yes.

### Tool: assign_officer

Input:

```json
{
  "reportId": "...",
  "officerId": "...",
  "targetCompletionAt": "...",
  "note": "..."
}
```

Preconditions:

- report valid
- officer active
- officer scope valid

Confirmation:
Yes.

### Tool: change_priority

Roles:
ADMIN or SUPERVISOR according policy.

Input:

- reportId
- priority
- reason

Reason required for override.

## 6. Officer Write Tools

### Tool: start_inspection

Role:
OFFICER assigned.

Precondition:
status DIJADWALKAN.

### Tool: start_work

Precondition:
status PEMERIKSAAN_LAPANGAN.

### Tool: submit_work_result

Input:

- reportId
- note
- uploadedPhotoIds

Server verifies photos belong to current actor/session upload workflow and report context.

Status result:
MENUNGGU_VERIFIKASI_HASIL.

Officer cannot set final status.

## 7. Supervisor Write Tools

### Tool: approve_work_result

Role:
SUPERVISOR.

Input:

- reportId
- optional note

Precondition:
MENUNGGU_VERIFIKASI_HASIL.

Effect:
status Selesai.

Confirmation:
Required.

### Tool: reject_work_result

Input:

- reportId
- reason

Effect:
PERLU_PERBAIKAN.

Confirmation:
Required.

### Tool: reopen_report

Input:

- reportId
- reason

Precondition:
SELESAI or MENUNGGU_EVALUASI according policy.

Confirmation:
Required.

### Tool: reassign_officer

Input:

- reportId
- officerId
- reason
- target optional

Audit:
required.

### Tool: override_deadline

Input:

- reportId
- targetCompletionAt
- reason

Confirmation:
Required.

Audit:
required old and new deadline.

## 8. Export Tool

### Tool: export_report_summary

Role:
ADMIN/SUPERVISOR.

Default:
aggregated or filtered operational export.

Do not expose arbitrary columns.

Input:

- filters
- format
- includePersonalData default false

If personal data is required:
separate permission and stronger confirmation.

## 9. Prohibited Tool Designs

Never create:

```text
execute_sql(query)
execute_command(command)
fetch_any_url(url)
read_file(path)
write_file(path, content)
set_role(userId, role)
run_admin_action(action, payload)
database_query(query)
```

## 10. Tool Output Rules

Limit:

- number of records
- string length
- photo URLs
- nested depth

Redact:

- citizen email/phone unless business need and permission
- auth data
- internal secrets

## 11. Error Contract

Example:

```json
{
  "isError": true,
  "code": "MCP_FORBIDDEN",
  "message": "Anda tidak memiliki izin untuk menjalankan tindakan ini.",
  "requestId": "req_..."
}
```

No stack trace.

## 12. Confirmation Classes

Read-only:
No confirmation.

Citizen low-risk write:
optional/recommended.

Operational write:
confirmation required.

Privileged write:
strong confirmation required.

## 13. Tool Versioning

Avoid breaking schema silently.

If breaking:

- add new tool version/name
- deprecate old
- document migration
- monitor usage
- remove after transition period
