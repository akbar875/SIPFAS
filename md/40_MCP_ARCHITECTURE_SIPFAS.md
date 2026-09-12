# MCP Architecture SIPFAS

## 1. Tujuan

Dokumen ini mendefinisikan arsitektur Model Context Protocol untuk SIPFAS jika AI assistant atau agent digunakan untuk membantu pengguna internal.

MCP bukan kebutuhan wajib untuk MVP SIPFAS. MCP harus diaktifkan hanya jika terdapat use case yang jelas.

## 2. Supported MCP Baseline

Gunakan MCP Specification 2026-07-28 atau versi stabil baru yang sudah direview sebelum implementasi.

Jangan mengimplementasikan protocol behavior berdasarkan contoh lama tanpa memeriksa compatibility SDK.

## 3. Tujuan MCP di SIPFAS

Use case yang diperbolehkan:

- mencari laporan
- merangkum laporan
- melihat timeline
- melihat laporan overdue
- membantu supervisor membaca backlog
- membantu admin melihat kandidat laporan
- mengambil statistik
- membantu petugas melihat tugas
- menjalankan aksi terkontrol dengan authorization dan confirmation

MCP tidak boleh digunakan sebagai jalur bypass UI atau policy SIPFAS.

## 4. Architecture

```text
User
  ↓
AI Host / MCP Client
  ↓
MCP Authorization
  ↓
SIPFAS MCP Gateway / Server
  ↓
Tool Policy
  ↓
SIPFAS Application Service
  ↓
Repository
  ↓
PostgreSQL / Object Storage
```

Dilarang:

```text
LLM
 ↓
MCP
 ↓
Raw Database
```

## 5. MCP Server Boundary

MCP Server tidak memiliki business rule duplikat.

MCP memanggil service layer SIPFAS yang sama dengan aplikasi web.

Contoh:

`mcp.list_reports()`
→ `ReportQueryService.listReports(actor, filter)`

`mcp.assign_officer()`
→ `AssignmentService.assign(actor, reportId, input)`

Dengan demikian authorization dan state transition tetap konsisten.

## 6. Stateless Design

Jika memakai MCP HTTP berdasarkan spec terbaru, desain server agar request dapat diproses secara stateless di protocol layer.

Application state tetap dapat berada di:

- database
- cache
- task storage

Jangan mengandalkan memory satu process untuk authorization state kritis.

## 7. Authentication Boundary

MCP request wajib membawa identity yang dapat diverifikasi.

Identity harus memiliki:

- subject/user ID
- role/scope
- issuer
- audience
- expiry

MCP server tidak menerima role dari tool input.

## 8. Authorization Boundary

Urutan call:

1. validate token/session
2. derive actor
3. resolve tool
4. check tool-level permission
5. validate schema
6. check resource-level permission
7. apply business rule
8. execute
9. sanitize output
10. audit

## 9. Tool Categories

### Read-only

- get_report
- list_reports
- get_report_timeline
- get_overdue_reports
- get_officer_tasks
- get_report_statistics

### Controlled write

- create_follow_up
- assign_officer
- change_priority
- verify_report
- reject_report
- submit_work_result
- approve_work_result
- reject_work_result
- reopen_report

### Prohibited

Do not expose:

- execute_sql
- execute_shell
- read_database
- update_user_role
- dump_users
- dump_database
- read_env
- read_secrets
- arbitrary_http_request
- arbitrary_file_read
- arbitrary_file_write

## 10. Tool Registry

Setiap tool harus memiliki:

- tool name
- description
- input schema
- output schema
- required role
- resource policy
- side effect class
- confirmation requirement
- rate limit
- audit category

## 11. Side Effect Classes

### NONE
Read-only.

### LOW
Minor reversible action.

### MEDIUM
Operational change.

### HIGH
Critical workflow change.

Contoh HIGH:

- approve_work_result
- reopen_report
- change_deadline
- reassign_officer

HIGH harus membutuhkan explicit human confirmation.

## 12. Data Access

MCP tool hanya mengembalikan field minimum.

Citizen request tidak boleh mendapatkan:

- officer private phone
- admin identity internal
- other citizen PII
- audit internals

## 13. Resource Support

Jika MCP resources digunakan:

Resource harus:

- read-only kecuali spec/tool terpisah
- permission-aware
- redact PII
- memiliki stable URI yang tidak bocor secret

Contoh:

`report://LP-2026-000125/summary`

Resource handler tetap mengecek authorization.

## 14. Prompts

Server prompt tidak boleh menyisipkan data report sebagai instruction.

Data user harus dibungkus sebagai untrusted content.

## 15. Output

Tool output harus structured.

Prefer:

```json
{
  "reportNumber": "LP-2026-000125",
  "status": "SEDANG_DITANGANI",
  "priority": "HIGH"
}
```

Hindari output HTML atau command text.

## 16. Infrastructure

MCP Server dapat berupa:

- module dalam backend SIPFAS
- service terpisah

Untuk awal, prefer module/service dekat application layer.

Jika dipisah:

- service-to-service auth
- network restriction
- separate deployment
- observability
- no direct DB privilege

## 17. Failure Handling

Tool error:

- safe code
- safe message
- no stack trace
- no raw SQL
- no secret

## 18. Audit

Setiap tool call catat:

- actor
- MCP client ID
- tool
- resource
- decision
- side effect
- request ID
- timestamp

## 19. Kill Switch

Production harus dapat:

- disable MCP globally
- disable one tool
- disable write tools
- revoke MCP client

Tanpa deploy source baru jika memungkinkan.

## 20. Rollout

Phase 1:
read-only MCP.

Phase 2:
low-risk write.

Phase 3:
privileged write setelah security review.

Jangan membuka semua write tools sejak awal.
