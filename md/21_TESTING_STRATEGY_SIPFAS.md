# Testing Strategy SIPFAS

## Tujuan
Test melindungi business rule, authorization, integritas data, dan flow utama.

## Test Pyramid
- unit test
- integration test
- component test
- E2E
- security test
- performance test

## Unit Test
Prioritas:
- state transition
- authorization policy
- SLA calculation
- follow-up cooldown
- duplicate candidate
- report number generator
- deadline override validation

## Integration Test
Test:
- create report transaction
- verification
- routing
- assignment
- work result
- approval/rejection
- reopen
- notification creation
- audit log
- merge duplicate

Gunakan test database terisolasi.

## Component Test
- form validation
- status badge
- upload UI
- map fallback
- table filter
- reason modal
- notification unread

## E2E
Flow utama:
Citizen
→ report
→ Admin verify
→ Admin assign
→ Officer work
→ Supervisor approve
→ Citizen confirm

## Negative E2E
- cross-user access
- wrong officer
- citizen calls admin API
- illegal status
- malicious upload
- expired session
- repeated follow-up
- deadline tampering

## Security Test
Minimum:
- auth bypass
- IDOR
- SQL injection payload
- XSS payload
- CSRF jika cookie auth
- upload spoof
- role tampering

## Performance
Test:
- report list
- dashboard
- map query
- export
- upload concurrency

## Test Data
Tidak menggunakan PII nyata.
Gunakan fixture sintetis.

## CI Gate
Wajib:
- lint
- typecheck
- unit
- integration
- build

E2E dijalankan pada pipeline yang memiliki staging/test environment.

## Coverage
Jangan mengejar angka semata.
Target awal:
80% pada domain/service kritis.

State machine dan authorization harus memiliki coverage tinggi.
