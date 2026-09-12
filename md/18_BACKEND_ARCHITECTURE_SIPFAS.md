# Backend Architecture SIPFAS

## Tujuan
Backend menjadi sumber kebenaran untuk authentication, authorization, workflow, SLA, dan integritas data.

## Layer

### Route / Controller
- parse request
- authenticate
- authorize
- validate schema
- call service
- map error

### Schema
- validation
- normalization
- allow-list

### Service
- orchestration
- transaction boundary

### Domain
- state machine
- authorization policy
- SLA rule
- duplicate rule

### Repository
- ORM/database query

### Infrastructure
- object storage
- map provider
- scheduler
- logging

## Struktur
```text
src/server/
  modules/
    auth/
    reports/
    assignments/
    sla/
    verification/
    notifications/
    audit/
  db/
  policies/
  jobs/
  storage/
```

## Service Methods
- createReport
- verifyReport
- rejectReport
- routeReport
- assignOfficer
- startInspection
- startWork
- submitWorkResult
- approveWorkResult
- rejectWorkResult
- reopenReport
- createFollowUp

## Actor Context
Service sensitif menerima actor.

Contoh:
`approveWorkResult(actor, reportId, input)`

Jangan mengandalkan actor dari request body.

## Transaction
Wajib untuk operasi multi-table.

## Concurrency
Pertimbangkan optimistic locking/version atau row lock untuk transition kritis.

Contoh:
dua Supervisor melakukan keputusan bersamaan.

## DTO
Pisahkan output:
- CitizenReportDTO
- AdminReportDTO
- OfficerTaskDTO
- SupervisorReportDTO

Jangan return raw ORM model.

## Error Domain
- NotFound
- Forbidden
- InvalidTransition
- Validation
- Conflict
- RateLimited

Map ke HTTP dengan pesan aman.

## Background Job
- overdue scanner
- orphan upload cleanup
- reset token cleanup
- aggregate metric bila perlu

Semua job harus idempotent.

## Security
- parameterized queries
- no dynamic raw SQL
- rate limit
- audit
- safe logs
- no hidden debug endpoint
