# Release Roadmap SIPFAS

## Tujuan
Memecah pengerjaan menjadi release yang dapat diuji.

## Milestone 0 Foundation
Deliverable:
- repository
- lint
- typecheck
- DB
- migration
- auth base
- logging
- CI

Exit:
build dan test dasar lulus.

## Milestone 1 Citizen Reporting
Deliverable:
- register/login
- landing
- report wizard
- photo
- location
- review
- report number
- laporan saya
- detail
- timeline

Exit:
Citizen dapat submit report end-to-end.

## Milestone 2 Admin Operations
Deliverable:
- Admin dashboard
- incoming report
- verification
- reject/request info
- routing
- priority
- SLA
- assignment

Exit:
report dapat berubah menjadi tugas.

## Milestone 3 Officer
Deliverable:
- dashboard
- task list
- detail
- map
- inspection
- work
- documentation
- submit result

Exit:
hasil pekerjaan masuk queue Supervisor.

## Milestone 4 Supervisor
Deliverable:
- result verification
- overdue
- escalation
- reassign
- deadline override
- reopen

Exit:
workflow pemerintah lengkap.

## Milestone 5 Citizen Closure
Deliverable:
- completion view
- confirmation
- unresolved flow
- rating
- internal notification

Exit:
flow sampai citizen closure lengkap.

## Milestone 6 Operational Features
Deliverable:
- map dashboard
- duplicate candidate
- search/filter
- rekap
- export
- performance metric

## Milestone 7 Hardening
Deliverable:
- security test
- IDOR test
- upload hardening
- rate limit
- CSP/HSTS
- backup
- restore test
- observability
- E2E

## Milestone 8 Release Candidate
Criteria:
- P0 complete
- blocker 0
- critical security 0
- UAT pass
- migration tested
- rollback ready

## Backlog Setelah V1
- PWA
- web push jika dibutuhkan
- heatmap
- advanced analytics
- AI-assisted duplicate/photo comparison setelah privacy review
- integrasi sistem pemerintah
