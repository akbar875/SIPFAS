# Report State Machine SIPFAS

## Tujuan
Semua perubahan status harus mengikuti transition yang eksplisit.

## Status utama
- MENUNGGU_VERIFIKASI
- MENUNGGU_INFORMASI
- TERVERIFIKASI
- DIALIHKAN_KE_INSTANSI
- DIJADWALKAN
- PEMERIKSAAN_LAPANGAN
- SEDANG_DITANGANI
- MENUNGGU_VERIFIKASI_HASIL
- PERLU_PERBAIKAN
- SELESAI
- MENUNGGU_EVALUASI
- DIBUKA_KEMBALI
- DITOLAK
- DITUNDA
- PERLU_ESKALASI

Keterlambatan sebaiknya disimpan sebagai flag `is_overdue` agar status operasional tidak hilang.

## Flow normal
MENUNGGU_VERIFIKASI
→ TERVERIFIKASI
→ DIALIHKAN_KE_INSTANSI
→ DIJADWALKAN
→ PEMERIKSAAN_LAPANGAN
→ SEDANG_DITANGANI
→ MENUNGGU_VERIFIKASI_HASIL
→ SELESAI

## Verifikasi awal
MENUNGGU_VERIFIKASI:
- approve → TERVERIFIKASI
- request info → MENUNGGU_INFORMASI
- reject → DITOLAK

MENUNGGU_INFORMASI:
- citizen melengkapi → MENUNGGU_VERIFIKASI

## Hasil pekerjaan
MENUNGGU_VERIFIKASI_HASIL:
- Supervisor approve → SELESAI
- Supervisor reject → PERLU_PERBAIKAN

PERLU_PERBAIKAN:
- Officer mulai ulang → SEDANG_DITANGANI
- Officer submit ulang → MENUNGGU_VERIFIKASI_HASIL

## Konfirmasi masyarakat
SELESAI:
- citizen setuju → tetap SELESAI
- citizen tidak setuju → MENUNGGU_EVALUASI

MENUNGGU_EVALUASI:
- supervisor mempertahankan → SELESAI
- supervisor reopen → DIBUKA_KEMBALI

DIBUKA_KEMBALI:
→ DIJADWALKAN atau SEDANG_DITANGANI sesuai kondisi.

## Role
Admin:
verifikasi, route, priority, schedule.

Officer:
inspection, work, submit result.

Supervisor:
approve result, reject, escalation, reopen.

Citizen:
submit, update requested info, follow-up, confirmation.

## Implementasi
Gunakan domain function:
`canTransition(current, next, actorRole)`

Lalu:
`transitionReport(actor, reportId, nextStatus, metadata)`

Dalam satu transaction:
1. baca status terkini
2. validasi transition
3. update report
4. update timestamp
5. insert history
6. insert audit
7. create notification jika diperlukan

Jangan menyediakan endpoint generic `PATCH status` tanpa policy.
