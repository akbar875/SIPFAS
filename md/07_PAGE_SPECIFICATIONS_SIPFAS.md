# SIPFAS Page Specifications

Dokumen ini memetakan halaman SIPFAS ke role, fitur, data, dan aksi utama.

Route dapat disesuaikan dengan struktur framework, tetapi permission dan tujuan halaman tidak boleh berubah tanpa perubahan requirement.

## 1. Public Pages

### PAGE-PUB-001 Landing Page
Route: `/`

Akses:
Publik.

Tujuan:
Menjelaskan fungsi SIPFAS dan memberi akses cepat ke pelaporan.

Komponen:
- Navbar
- Hero singkat
- CTA Buat Laporan
- CTA Cek/Lihat Laporan
- Kategori fasilitas
- Cara kerja
- Informasi layanan
- Footer

Aksi:
- Login
- Registrasi
- Mulai buat laporan

Catatan:
Jangan tampilkan PII atau daftar laporan privat.

### PAGE-PUB-002 Login
Route: `/login`

Field:
- Email
- Password

Aksi:
- Masuk
- Lupa password
- Ke registrasi

Error:
- Kredensial tidak valid
- Rate limit
- Session/auth service error

### PAGE-PUB-003 Registrasi Masyarakat
Route: `/register`

Field:
- Nama
- Email
- Nomor telepon
- Password
- Konfirmasi password
- Persetujuan ketentuan

Aksi:
- Daftar
- Kembali ke login

### PAGE-PUB-004 Lupa Password
Route: `/forgot-password`

Field:
- Email

Response:
Selalu gunakan pesan generik agar tidak melakukan user enumeration.

### PAGE-PUB-005 Reset Password
Route: `/reset-password`

Input:
Token dari proses reset.

Field:
- Password baru
- Konfirmasi password

## 2. Masyarakat Pages

### PAGE-CIT-001 Dashboard Masyarakat
Route: `/app`

Akses:
Masyarakat.

Komponen:
- Total laporan
- Aktif
- Sedang ditangani
- Terlambat
- Selesai
- Laporan terbaru
- Notifikasi terbaru
- CTA Buat Laporan

Data:
Hanya laporan milik user.

### PAGE-CIT-002 Pilih Kategori Laporan
Route: `/app/reports/new`

Komponen:
- Daftar kategori
- Penjelasan singkat
- Progress step

Aksi:
Pilih kategori dan lanjut.

### PAGE-CIT-003 Foto Laporan
Route: `/app/reports/new/photo`

Komponen:
- Ambil foto
- Pilih dari galeri
- Preview
- Hapus foto
- Counter 1-5

Validasi:
- format
- size
- count
- file content

### PAGE-CIT-004 Lokasi Laporan
Route: `/app/reports/new/location`

Komponen:
- Peta
- Marker
- Tombol Gunakan Lokasi Saya
- Panel koordinat latitude/longitude yang dapat diedit
- Satu kolom Alamat Lengkap untuk hasil otomatis dan input manual
- Patokan

Aksi:
- Gunakan Lokasi Saya meminta izin geolocation setelah klik; saat berhasil, koordinat dan marker langsung diperbarui dan alamat dicari otomatis tanpa tombol konfirmasi kedua.
- Reverse geocoding mengisi kolom Alamat Lengkap yang tetap dapat diedit manual.
- Klik/geser marker atau edit koordinat memperbarui titik yang sama dan mengisi ulang alamat secara otomatis.
- Perubahan koordinat manual diterapkan saat keluar dari kolom setelah valid; tidak ada tombol Gunakan Koordinat terpisah.
- Jika geolocation atau reverse geocoding gagal, user tetap dapat memilih titik dan mengisi alamat secara manual.
- lanjut

### PAGE-CIT-005 Deskripsi Laporan
Route: `/app/reports/new/description`

Field:
Deskripsi 10-500 karakter.

Komponen:
- textarea
- character counter
- info kategori terpilih

### PAGE-CIT-006 Review Laporan
Route: `/app/reports/new/review`

Komponen:
- kategori
- foto
- peta/lokasi
- alamat
- deskripsi
- tombol edit per section
- submit

Security:
Submit harus menggunakan server validation dan idempotency protection.

### PAGE-CIT-007 Laporan Berhasil
Route: `/app/reports/{id}/created`

Komponen:
- nomor laporan
- status
- waktu submit
- link detail

### PAGE-CIT-008 Laporan Saya
Route: `/app/reports`

Komponen:
- search nomor
- filter
- sorting
- report cards
- pagination

Data:
Ownership wajib divalidasi server.

### PAGE-CIT-009 Detail Laporan
Route: `/app/reports/{id}`

Komponen:
- nomor
- status
- kategori
- prioritas
- deskripsi
- foto awal
- lokasi
- instansi
- target
- timeline
- hasil pekerjaan
- follow-up
- konfirmasi jika eligible

Authorization:
Masyarakat hanya dapat membuka laporan miliknya atau data yang secara eksplisit publik.

### PAGE-CIT-010 Ajukan Tindak Lanjut
Route:
Modal/section dari detail laporan.

Field:
- alasan
- keterangan

Rule:
Cooldown default 24 jam.

### PAGE-CIT-011 Konfirmasi Hasil
Route:
Section/modal pada detail laporan selesai.

Pilihan:
- Masalah Sudah Selesai
- Masalah Belum Selesai

Jika belum:
- alasan wajib
- catatan
- foto opsional

### PAGE-CIT-012 Rating
Route:
Section setelah penyelesaian.

Field:
- rating 1-5
- komentar

### PAGE-CIT-013 Peta Laporan
Route: `/app/map`

Akses:
Masyarakat.

Scope:
Hanya data yang memang boleh dilihat Masyarakat.

Jangan tampilkan PII.

### PAGE-CIT-014 Notifikasi
Route: `/app/notifications`

Komponen:
- unread/all
- mark as read
- entity link

### PAGE-CIT-015 Profil
Route: `/app/profile`

Field editable:
- nama
- nomor telepon sesuai kebijakan

Aksi:
- update profil
- ubah password

Email change harus memiliki mekanisme verifikasi jika diimplementasikan.

## 3. Admin Pages

### PAGE-ADM-001 Dashboard Admin
Route: `/admin`

Komponen:
- total laporan
- hari ini
- menunggu verifikasi
- sedang ditangani
- selesai
- overdue
- ditolak
- dialihkan
- chart bulanan
- kategori
- wilayah
- latest reports

### PAGE-ADM-002 Laporan Masuk
Route: `/admin/reports/incoming`

Filter:
- tanggal
- kategori
- wilayah

Table:
- nomor
- kategori
- pelapor
- waktu
- lokasi singkat
- potensi duplikat
- action detail

### PAGE-ADM-003 Semua Laporan
Route: `/admin/reports`

Search:
- nomor
- pelapor
- alamat
- petugas

Filter:
- status
- prioritas
- kategori
- instansi
- bidang
- wilayah
- SLA
- tanggal

### PAGE-ADM-004 Detail Laporan Admin
Route: `/admin/reports/{id}`

Komponen:
- seluruh data operasional yang diizinkan
- timeline
- audit summary
- foto
- map
- assignment
- SLA
- follow-up
- result

Actions tergantung status:
- verifikasi
- reject
- route
- set priority
- assign
- update target sesuai permission

### PAGE-ADM-005 Verifikasi Laporan
Route: `/admin/reports/{id}/verification`

Komponen:
- foto
- lokasi
- deskripsi
- kategori
- duplicate candidate
- authority

Actions:
- Verifikasi
- Tolak
- Minta Informasi
- Ubah Kategori

Reason wajib untuk reject.

### PAGE-ADM-006 Routing
Route:
Section pada detail/verifikasi.

Field:
- instansi
- bidang
- alasan jika dialihkan

### PAGE-ADM-007 Prioritas dan SLA
Route:
Section pada detail.

Field:
- prioritas
- target response
- target completion

Baseline dapat diisi otomatis dari konfigurasi.

### PAGE-ADM-008 Penugasan
Route: `/admin/reports/{id}/assignment`

Field:
- petugas/tim
- target
- catatan

Rule:
Petugas inactive tidak dapat dipilih.

### PAGE-ADM-009 Laporan Terlambat
Route: `/admin/reports/overdue`

Table:
- nomor
- kategori
- prioritas
- petugas
- deadline
- keterlambatan
- status

### PAGE-ADM-010 Kandidat Duplikat
Route:
Section atau halaman detail.

Komponen:
- report utama
- kandidat
- jarak
- waktu
- kategori

Actions:
- Merge
- Ignore

### PAGE-ADM-011 Peta Admin
Route: `/admin/map`

Filter:
- status
- kategori
- priority
- instansi
- wilayah
- tanggal

### PAGE-ADM-012 Master Kategori
Route: `/admin/master/categories`

Action:
- create
- rename
- activate/deactivate

Hard delete kategori yang telah digunakan tidak boleh dilakukan.

### PAGE-ADM-013 Master Instansi
Route: `/admin/master/departments`

Action:
- create/update
- activate/deactivate
- manage divisions

### PAGE-ADM-014 Master Petugas
Route: `/admin/master/officers`

Action:
- list
- detail
- activate/deactivate
- assignment scope sesuai permission

### PAGE-ADM-015 Rekap
Route: `/admin/reports/summary`

Periode:
- harian
- mingguan
- bulanan
- tahunan

### PAGE-ADM-016 Export
Action:
Dari rekap/list.

Output:
- PDF
- XLSX

Export harus permission-aware dan diaudit.

### PAGE-ADM-017 Notifikasi Admin
Route: `/admin/notifications`

Event:
- report baru
- follow-up
- overdue
- work result

## 4. Petugas Lapangan Pages

### PAGE-FLD-001 Dashboard Petugas
Route: `/officer`

Cards:
- tugas baru
- hari ini
- sedang ditangani
- prioritas tinggi
- overdue
- selesai

### PAGE-FLD-002 Tugas Saya
Route: `/officer/tasks`

Filter:
- status
- prioritas
- target
- kategori

Data:
Hanya assignment petugas/tim yang valid.

### PAGE-FLD-003 Detail Tugas
Route: `/officer/tasks/{id}`

Komponen:
- nomor
- foto awal
- kategori
- deskripsi
- map
- target
- priority
- admin note
- timeline kerja

Actions:
- Mulai Pemeriksaan
- Mulai Penanganan
- Upload Dokumentasi

### PAGE-FLD-004 Dokumentasi Pekerjaan
Route: `/officer/tasks/{id}/result`

Upload:
- before
- process
- after

Field:
- catatan hasil

Rule:
Foto after minimal satu.

Submit:
Status menjadi Menunggu Verifikasi Hasil.

Petugas tidak boleh memilih Selesai.

### PAGE-FLD-005 Peta Tugas
Route: `/officer/map`

Scope:
Hanya tugas yang boleh diakses.

### PAGE-FLD-006 Riwayat Tugas
Route: `/officer/history`

Data:
Tugas selesai/ditolak/perlu perbaikan sesuai petugas.

### PAGE-FLD-007 Notifikasi Petugas
Route: `/officer/notifications`

Event:
- assignment
- priority change
- deadline change
- result rejected

## 5. Supervisor Pages

### PAGE-SUP-001 Dashboard Supervisor
Route: `/supervisor`

Cards:
- aktif
- darurat
- tinggi
- overdue
- escalation
- on-time SLA
- response time
- completion time
- reopen

### PAGE-SUP-002 Semua Laporan
Route: `/supervisor/reports`

Search/filter lengkap sesuai scope Supervisor.

### PAGE-SUP-003 Prioritas Tinggi dan Darurat
Route: `/supervisor/reports/priority`

Tujuan:
Fokus monitoring laporan berisiko.

### PAGE-SUP-004 Laporan Terlambat
Route: `/supervisor/reports/overdue`

Data:
- deadline
- delay
- assignment
- priority
- reason
- follow-up

### PAGE-SUP-005 Perlu Eskalasi
Route: `/supervisor/escalations`

Actions:
- reprioritize
- reassign
- change deadline
- instruction
- reason

Semua action diaudit.

### PAGE-SUP-006 Verifikasi Hasil
Route: `/supervisor/verifications`

Queue:
Menunggu Verifikasi Hasil.

### PAGE-SUP-007 Detail Verifikasi Hasil
Route: `/supervisor/verifications/{id}`

Compare:
- foto awal
- foto before
- foto process
- foto after
- catatan
- location
- timeline

Actions:
- Setujui
- Tolak
- Minta Perbaikan

Reason wajib jika tidak disetujui.

### PAGE-SUP-008 Evaluasi Konfirmasi Masyarakat
Route: `/supervisor/evaluations`

Queue:
Masyarakat memilih Masalah Belum Selesai.

Actions:
- pertahankan selesai dengan alasan jika kebijakan mengizinkan
- buka kembali
- assign ulang

### PAGE-SUP-009 Kinerja Petugas
Route: `/supervisor/officers/performance`

Metrics:
- active tasks
- completed
- on-time
- overdue
- average completion
- rejected results

Gunakan metric sebagai alat monitoring, bukan penilaian otomatis tanpa konteks.

### PAGE-SUP-010 Rekap Supervisor
Route: `/supervisor/reports/summary`

Data:
SLA dan performa lintas scope.

### PAGE-SUP-011 Notifikasi Supervisor
Route: `/supervisor/notifications`

Event:
- overdue
- escalation
- pending verification
- citizen disagreement

## 6. Shared Error Pages

### PAGE-SYS-001 Forbidden
HTTP 403.

Pesan:
Pengguna tidak memiliki akses.

Jangan memberi petunjuk cara mendapatkan permission ilegal.

### PAGE-SYS-002 Not Found
HTTP 404.

Gunakan response yang tidak mengungkap apakah resource private ada atau tidak jika disclosure menjadi risiko.

### PAGE-SYS-003 Server Error
HTTP 500.

Tampilkan:
- pesan aman
- request ID

Jangan tampilkan stack trace.

### PAGE-SYS-004 Offline/Network Failure
Jika relevan pada client:
- jelaskan koneksi gagal
- retry
- pertahankan draft jika aman

## 7. Page Access Matrix

| Page Group | Masyarakat | Admin | Petugas | Supervisor |
|---|---|---|---|---|
| Public | Ya | Ya | Ya | Ya |
| Citizen app | Ya | Tidak | Tidak | Tidak |
| Admin | Tidak | Ya | Tidak | Sesuai kebijakan |
| Officer | Tidak | Tidak | Ya | Tidak |
| Supervisor | Tidak | Tidak | Tidak | Ya |

Server tetap harus memvalidasi role. Matrix UI bukan security control.

## 8. Shared UI States

Setiap halaman data harus mempertimbangkan:

- Loading
- Empty
- Success
- Validation error
- Permission error
- Network/server error
- Partial data error jika dependency eksternal gagal

## 9. Responsive Rules

Masyarakat:
mobile-first.

Admin:
desktop/tablet priority.

Petugas:
mobile-first karena digunakan di lapangan.

Supervisor:
desktop/tablet priority.

## 10. Page Acceptance Gate

Setiap page dianggap selesai jika:

- route protection benar
- data scope benar
- loading state ada
- empty state ada
- error state ada
- form validation ada jika form
- keyboard/focus masuk akal
- responsive
- action server-side authorized
- tidak mengekspos PII/secret
- test relevan tersedia

## 11. Landing Page dan Penilaian Publik

- Kartu rating berizin tampil segera setelah feedback dikirim, tanpa menunggu moderasi awal.
- Kartu anonim menampilkan rating, komentar bila diisi, kategori laporan, waktu, dan foto hasil perbaikan bila diunggah.
- Foto unggahan bersifat opsional dan hanya dikirim untuk publikasi bila pelapor mengaktifkan consent.
- Admin dapat menandai feedback yang sudah ditinjau atau menyembunyikan dan menampilkannya kembali setelah tayang.
- Foto yang disembunyikan tidak tersedia melalui endpoint publik; Admin yang berwenang tetap dapat melihatnya pada daftar feedback.
