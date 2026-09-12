# UAT and Release Checklist SIPFAS

## Tujuan
Menentukan apakah fitur telah siap diterima pengguna dan dirilis.

## Citizen UAT
Verifikasi:
- registrasi
- login
- lupa password
- buat laporan
- ambil/upload foto
- lokasi
- review
- submit
- nomor laporan
- laporan saya
- timeline
- follow-up
- hasil pekerjaan
- konfirmasi
- rating
- notifikasi

## Admin UAT
Verifikasi:
- dashboard
- laporan masuk
- detail laporan
- verifikasi
- reject dengan alasan
- request info
- routing
- priority
- SLA
- assignment
- duplicate candidate
- overdue list
- map
- rekap
- export

## Officer UAT
Verifikasi:
- dashboard tugas
- tugas saya
- lokasi
- foto awal
- inspection
- start work
- before/progress/after
- work note
- submit result
- hasil rejection
- tidak dapat set status Selesai

## Supervisor UAT
Verifikasi:
- dashboard
- high priority
- overdue
- escalation
- reassign
- deadline override
- result verification
- reject result
- reopen
- citizen disagreement
- performance view

## Cross-Role UAT
- Citizen tidak dapat membuka Admin
- Officer tidak dapat approve
- Admin scope terbatas
- Supervisor scope terbatas
- direct API unauthorized ditolak

## Security Checklist
- HTTPS
- secure session
- CSP
- rate limiting
- upload validation
- private storage
- secret scan
- dependency scan
- IDOR test
- SQL injection test
- XSS test
- audit active

## Performance Checklist
- landing memenuhi target
- list memakai pagination
- image thumbnail
- map tidak overload
- dashboard query tidak lambat
- export memiliki limit

## Data Checklist
- nomor laporan unik
- status history lengkap
- timestamps dari server
- assignment history
- verification history
- audit entries
- file reference valid

## Release Gate
Release jika:
- P0 complete
- blocker bug 0
- critical security issue 0
- high issue resolved atau risk acceptance resmi
- migration tested
- backup ready
- restore pernah diuji
- staging E2E pass
- rollback siap
- production env tervalidasi

## Post Release
Pantau:
- error rate
- latency
- login failure
- upload failure
- DB health
- storage health
- overdue worker
- notification creation

Lakukan smoke test setelah deploy.
