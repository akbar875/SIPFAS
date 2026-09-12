# SLA and Escalation Rules SIPFAS

## Tujuan
SLA mengukur waktu respons dan penyelesaian. Eskalasi memastikan laporan yang terlambat tidak berhenti tanpa tindak lanjut.

## Baseline SLA
| Prioritas | Respons Awal | Penyelesaian Awal |
|---|---:|---:|
| Darurat | 4 jam | Sesuai kondisi |
| Tinggi | 1 hari | 3 hari untuk pekerjaan sederhana |
| Sedang | 3 hari | 7 hari |
| Rendah | 5 hari | 14 hari |

Semua nilai harus configurable.

## Timestamp wajib
- created_at
- verified_at
- assigned_at
- started_at
- completed_at
- target_response_at
- target_completion_at

## Penentuan target
1. Admin menetapkan priority.
2. Server membaca SLA config.
3. Server menghitung target response dan completion.
4. Deadline disimpan di database.
5. Deadline tampil sesuai hak akses.

## Overdue
Jika:
`now > target_completion_at`
dan report belum selesai:
`is_overdue = true`

Perhitungan menggunakan waktu server.

## Scheduled job
Worker memeriksa report aktif secara berkala.
Job harus idempotent.
Jangan membuat escalation event sama berkali-kali.

## Level eskalasi
Level 1:
Deadline baru terlewati.
Notifikasi Admin.

Level 2:
Melewati grace period.
Masuk queue Supervisor.

Level 3:
Terlambat berat atau prioritas Darurat.
Supervisor wajib mengambil tindakan.

## Tindakan Supervisor
- menaikkan prioritas
- mengganti petugas
- mengubah target
- memberi instruksi
- mengisi alasan keterlambatan

## Override deadline
Wajib menyimpan:
- old deadline
- new deadline
- reason
- actor
- timestamp

Masuk audit log.

## Citizen follow-up
Boleh jika:
- tidak ada progres
- report overdue
- kondisi memburuk

Cooldown default:
24 jam.

## Dashboard SLA
Tampilkan:
- on-time %
- overdue count
- average response
- average completion
- overdue by category
- overdue by department
- reopened count

## Penundaan
Status Ditunda tidak menghapus histori SLA.
Alasan penundaan wajib dicatat.
