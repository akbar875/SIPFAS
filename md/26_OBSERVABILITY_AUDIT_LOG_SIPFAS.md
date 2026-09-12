# Observability and Audit Log SIPFAS

## Tujuan
Observability membantu developer dan operator mengetahui kondisi sistem tanpa membuka data sensitif.

Pisahkan:
- application log
- error log
- security event
- audit log
- metric

## Structured Log
Field:
- timestamp
- level
- service
- request_id
- route
- method
- status_code
- duration_ms
- actor_id jika aman
- event

## Redaction
Jangan log:
- password
- password hash
- session token
- Authorization header
- cookie
- reset token
- storage secret
- API key
- file binary

PII seperti email/phone hanya dicatat jika benar-benar perlu, sebaiknya dimasking.

## Request ID
Setiap request mendapat correlation ID.

Safe error response boleh menyertakan request ID agar support dapat melacak masalah.

## Metrics
Pantau:
- request rate
- error rate
- p95 latency
- DB connection pool
- upload failure
- storage failure
- overdue job status
- login failure
- forbidden request
- export count

## Audit Events
Wajib:
- login privileged user
- account status change
- role/scope change
- report verification
- reject
- routing
- priority change
- assignment
- reassignment
- deadline override
- approve/reject result
- reopen
- export

## Audit Structure
- actor
- role
- action
- resource type
- resource id
- old value
- new value
- timestamp
- request id

## Immutability
Audit log tidak dapat diedit oleh role aplikasi normal.

## Alert
Contoh kondisi:
- 5xx spike
- login failure spike
- forbidden spike
- storage unavailable
- DB unavailable
- scheduled overdue worker gagal
- disk/storage mendekati limit

## Retention
Application log dan audit log boleh memiliki retention berbeda.
Nilai final harus mengikuti kebijakan organisasi.

## Dashboard Operasional
Minimal:
- uptime
- error rate
- latency
- DB health
- upload health
- scheduler last success
