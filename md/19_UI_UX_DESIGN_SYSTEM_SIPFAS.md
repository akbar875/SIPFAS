# UI UX Design System SIPFAS

## Arah Visual
SIPFAS harus tampil sebagai layanan publik yang jelas, ringan, dan profesional.

Hindari dekorasi yang tidak membantu tugas pengguna.

## Prinsip
- hierarchy jelas
- mobile friendly
- accessible
- status mudah dibaca
- copy singkat
- interaksi konsisten
- aksi penting mudah ditemukan

## Design Tokens

### Color
Gunakan token semantik:
- background
- surface
- surface-muted
- text-primary
- text-secondary
- border
- primary
- success
- warning
- danger
- info

### Status
- pending
- verified
- scheduled
- in-progress
- review
- completed
- rejected
- overdue
- reopened

Setiap status punya:
- warna
- label
- icon

Jangan gunakan warna sebagai satu-satunya pembeda.

## Typography
Gunakan font sans-serif yang mudah dibaca.

Hierarchy:
- H1 untuk judul halaman
- H2 untuk section
- body untuk isi
- label untuk form
- caption untuk metadata

## Spacing
Gunakan skala konsisten:
4, 8, 12, 16, 24, 32, 48.

## Komponen
Wajib memiliki:
- Button
- Input
- Textarea
- Select
- Checkbox
- Radio
- Badge
- Alert
- Modal
- Drawer
- Card
- Table
- Timeline
- Pagination
- Skeleton
- EmptyState
- FileUploader
- MapPicker
- NotificationItem
- StatCard

## Form Laporan
Gunakan stepper:
1. kategori
2. foto
3. lokasi
4. deskripsi
5. review

Jangan menaruh semua field dalam satu layar panjang jika mengurangi kejelasan.

## Dashboard
Admin:
fokus antrean kerja.

Supervisor:
fokus SLA, overdue, eskalasi.

Petugas:
fokus tugas aktif.

Masyarakat:
fokus status laporan sendiri.

## Copy
Gunakan bahasa natural.

Contoh baik:
`Tambahkan foto kondisi fasilitas.`

Hindari copy promosi seperti:
`Mari bersama mewujudkan kota terbaik melalui pengalaman digital modern.`

## Confirmation
Aksi berikut wajib confirmation/reason sesuai requirement:
- reject
- reopen
- reassign
- change deadline
- merge duplicate

## Dark Mode
Opsional.
Jika dibuat, gunakan token dan pastikan kontras tetap memenuhi standar.

## Empty State
Berikan action relevan.

Contoh:
`Belum ada laporan. Buat laporan pertama Anda.`

## Error
Field error tampil dekat input.
Global error dipakai hanya untuk masalah global.

## Loading
- skeleton untuk list
- spinner/progress untuk submit
- progress upload untuk file
