# SIPFAS Codex Implementation Plan

Dokumen ini memberi urutan pengerjaan agar Codex tidak membangun project secara acak.

## 1. Default Technical Direction

Jika repo masih kosong, gunakan arsitektur web full-stack yang sederhana dan stabil.

Rekomendasi:

Frontend:
- Next.js
- React
- TypeScript strict
- Tailwind CSS atau CSS utility setara

Backend:
- Next.js server routes/actions atau API layer yang jelas
- Service/domain layer terpisah

Database:
- PostgreSQL
- Prisma atau typed ORM setara

Validation:
- Zod atau schema validator setara

Authentication:
- framework auth mature
- server-side session
- role-based authorization

Map:
- Leaflet/OpenStreetMap atau provider yang disetujui

File:
- local private development storage
- S3-compatible private object storage production

Testing:
- unit test
- integration test
- Playwright E2E

Jika repo sudah memiliki stack, jangan mengganti stack tanpa alasan.

## 2. Phase 0. Repository Foundation

Buat:

- project structure
- env example
- lint
- formatter
- typecheck
- test runner
- database connection
- migration setup
- error handling
- logging base
- security headers
- CI base

Done jika:

- install berhasil
- lint lulus
- typecheck lulus
- test sample lulus
- build lulus

## 3. Phase 1. Data Model

Buat model:

- User
- Role
- CitizenProfile
- OfficerProfile
- Department
- Division
- Category
- Report
- ReportPhoto
- ReportLocation
- ReportStatusHistory
- Assignment
- Verification
- SLA/ReportDeadline
- Escalation
- FollowUp
- Notification
- Rating
- AuditLog

Buat index dan constraint.

Gunakan migration.

Jangan membuat semua field nullable hanya agar cepat.

## 4. Phase 2. Authentication and Authorization

Implement:

- register Masyarakat
- login
- logout
- reset password
- session
- route protection
- role policy
- object ownership policy

Test:

- unauthenticated
- wrong role
- cross-user report
- inactive officer

Jangan lanjut ke feature sensitif sebelum authorization base lulus.

## 5. Phase 3. Master Data

Implement:

- category
- department
- division
- officer status

Siapkan seed development yang aman.

Seed tidak boleh berisi credential production.

## 6. Phase 4. Masyarakat Report Flow

Pages:

- landing
- register
- login
- dashboard masyarakat
- buat laporan
- review laporan
- success
- laporan saya
- detail laporan

Implement:

- category
- photo
- location
- description
- validation
- upload
- report number
- timestamp
- timeline
- notification

Security:

- upload validation
- ownership
- private storage
- rate limit
- double submit protection

## 7. Phase 5. Admin Verification

Pages:

- admin dashboard
- incoming reports
- report detail
- verification

Implement:

- verify
- reject
- request info
- change category
- routing
- priority
- SLA target

Setiap action:

- authorization
- validation
- timeline
- audit
- notification

## 8. Phase 6. Assignment

Implement:

- officer/team selection
- assignment
- target
- notes
- reassignment
- inactive officer guard

Petugas harus langsung melihat tugas setelah transaksi berhasil.

## 9. Phase 7. Field Officer Flow

Pages:

- petugas dashboard
- tugas saya
- detail tugas
- upload hasil

Implement state:

- Dijadwalkan
- Pemeriksaan Lapangan
- Sedang Ditangani
- Menunggu Verifikasi Hasil

Upload:

- before
- process
- after

Petugas tidak dapat set Selesai.

## 10. Phase 8. Supervisor

Pages:

- supervisor dashboard
- overdue
- escalation
- result verification
- officer performance

Implement:

- approve
- reject
- request repair
- reprioritize
- reassign
- change deadline with reason
- reopen

## 11. Phase 9. SLA and Escalation

Implement server-side deadline calculation.

Buat job idempotent:

- detect overdue
- create/update overdue flag
- create escalation event jika diperlukan
- avoid duplicate notification

Test time boundary.

Gunakan waktu server dan test clock/mock.

## 12. Phase 10. Internal Notification

Buat notification table dan UI.

Jangan pakai WhatsApp.

Notifikasi:

Masyarakat:
- created
- verified
- rejected
- routed
- work started
- completed
- reopened

Admin:
- new report
- follow-up
- overdue
- work result

Petugas:
- assignment
- priority change
- deadline change
- result rejected

Supervisor:
- overdue
- escalation
- verification pending
- citizen disagreement

## 13. Phase 11. Citizen Confirmation

Implement:

- Sudah Selesai
- Belum Selesai
- reason
- optional new photo
- supervisor evaluation
- reopen

## 14. Phase 12. Duplicate Candidate

Implement candidate only.

Do not auto merge.

Use:

- same category
- configurable distance
- time window

Merge must preserve source report history.

## 15. Phase 13. Map

Implement:

- citizen report pin selection
- admin/supervisor report map
- officer task map
- filters
- permission aware detail

Jangan expose PII.

## 16. Phase 14. Dashboard

Gunakan query yang efisien.

Masyarakat:
- own metrics

Admin:
- operational metrics

Petugas:
- own tasks

Supervisor:
- SLA and performance

Jangan mengisi dashboard dengan metric yang tidak punya tindakan.

## 17. Phase 15. Search, Filter, Export

Implement server-side filtering.

Allow-list sort.

Pagination.

Export:

- PDF
- XLSX
- minimal PII
- permission check
- audit export

## 18. Phase 16. Security Hardening

Baca `04_SECURITY_PRIVACY_SIPFAS.md`.

Verify:

- auth
- authorization
- IDOR
- injection
- XSS
- CSRF
- upload
- rate limit
- CSP
- HSTS
- CORS
- secrets
- logs
- audit
- production config

Tidak boleh ada critical/high vulnerability yang diabaikan tanpa mitigasi tertulis.

## 19. Phase 17. Testing

Unit:

- state machine
- SLA
- authorization policy
- duplicate candidate
- priority rule

Integration:

- create report
- verification
- assignment
- work submit
- approval
- reopen

E2E:

1. citizen register/login
2. create report
3. admin verify
4. admin assign
5. officer work
6. supervisor approve
7. citizen confirm

Negative E2E:

- citizen A open citizen B report
- officer A open officer B task
- citizen calls admin API
- illegal state transition
- malicious upload

## 20. Phase 18. Production Readiness

Before deploy:

- env check
- migration check
- backup plan
- restore test
- object storage private
- security headers
- HTTPS
- no debug
- no test account default
- no secret
- audit active
- monitoring active
- rate limit active

## 21. UI Notes

Jangan membuat UI yang terlalu ramai.

Gunakan:

- whitespace yang cukup
- hierarchy jelas
- status badge
- map seperlunya
- card hanya jika informasinya cocok
- table untuk data admin
- step form untuk laporan jika membantu

Copy contoh:

Baik:
`Foto kondisi fasilitas`
`Gunakan lokasi saya`
`Laporan sedang diverifikasi`

Kurang baik:
`Mari wujudkan kota impian yang lebih baik bersama SIPFAS!`

Hindari copy yang terdengar generik atau dibuat AI.

## 22. Comment Notes

Komentar kode sedikit saja.

Komentar wajib jika:

- security check tidak terlihat jelas
- business rule memiliki alasan khusus
- workaround library
- transaction order penting

Jangan komentar setiap function.

## 23. Definition of Done per Phase

Phase selesai hanya jika:

- functional requirement terkait terpenuhi
- NFR terkait diperiksa
- authorization lulus
- validation lulus
- error state ada
- tests lulus
- lint lulus
- typecheck lulus
- build lulus
- git diff bersih dari debug/secret
