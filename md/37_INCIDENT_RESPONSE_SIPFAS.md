# Incident Response SIPFAS

## Tujuan
Memberi prosedur jika terjadi dugaan kebocoran, kompromi akun, serangan, atau corruption.

## Severity Draft

SEV-1:
- data sensitif bocor
- admin compromise
- database destructive incident
- service tidak tersedia luas

SEV-2:
- sebagian fungsi utama gagal
- suspicious privileged activity
- storage issue

SEV-3:
- bug terbatas
- non-critical degradation

## Immediate Actions
Jika compromise dicurigai:
1. jangan hapus log
2. catat waktu
3. batasi akses bila diperlukan
4. revoke session yang terdampak
5. rotate secret terkait
6. preserve evidence
7. identifikasi scope

## Account Compromise
- disable/restrict account
- revoke all sessions
- reset credential
- review audit
- review actions selama window compromise

## Secret Leak
- rotate secret
- revoke old secret
- search repository/history/log
- redeploy
- monitor misuse

## Database Incident
Jika corruption:
- stop write jika diperlukan
- snapshot state
- tentukan recovery point
- gunakan backup procedure

## Malicious Upload
- quarantine/remove object
- review access log
- review processing service
- block vector

## Data Exposure
Identifikasi:
- jenis data
- jumlah record
- periode
- actor/access path
- siapa yang terdampak

Ikuti proses pemberitahuan organisasi yang berlaku.

## Root Cause
Setelah containment:
1. reproduce
2. identify cause
3. patch
4. regression test
5. deploy
6. monitor

## Post Incident Review
Dokumentasikan:
- timeline
- impact
- root cause
- containment
- fix
- prevention
- owner
- due date

## Drills
Lakukan tabletop exercise sebelum production jika memungkinkan.
