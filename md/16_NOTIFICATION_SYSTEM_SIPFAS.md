# Internal Notification System SIPFAS

## Scope
Versi awal hanya menggunakan notifikasi internal website.

Tidak menggunakan WhatsApp atau SMS.

## Data
Notification:
- id
- user_id
- type
- title
- message
- entity_type
- entity_id
- created_at
- read_at

## Citizen Events
- report created
- verified
- rejected
- routed
- assigned
- work started
- completed
- reopened
- information requested

## Admin Events
- new report
- citizen follow-up
- overdue
- work result submitted

## Officer Events
- new assignment
- priority changed
- deadline changed
- result rejected
- report reopened

## Supervisor Events
- overdue
- escalation
- verification pending
- citizen unresolved confirmation

## UI
- bell icon
- unread badge
- preview dropdown
- notification page
- mark as read
- mark all as read

## Copy
Title singkat.

Contoh:
`Laporan telah diverifikasi`

Message:
`Laporan LP-2026-000125 telah diverifikasi dan diteruskan ke Dinas PUPR.`

Jangan masukkan PII sensitif.

## Reliability
Notifikasi tidak boleh membuat transaksi utama gagal.
Jika transaction report sudah commit, kegagalan notifikasi diproses terpisah.

## Deduplication
Gunakan event key jika perlu.

Contoh:
`report:{id}:status:{status}`

## Read state
read_at null berarti unread.
Mark as read harus permission-aware.

## Retention
Notifikasi dapat memiliki retention lebih pendek daripada report timeline.
Timeline tetap menjadi histori bisnis utama.
