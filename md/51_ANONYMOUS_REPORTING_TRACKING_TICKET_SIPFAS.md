# 51. Anonymous Reporting and Tracking Ticket SIPFAS

## 1. Tujuan Dokumen

Dokumen ini mendefinisikan perubahan alur Masyarakat pada SIPFAS. Masyarakat tidak diwajibkan registrasi atau login untuk membuat laporan fasilitas umum. Setelah laporan berhasil dikirim, sistem membuat Tracking Ticket yang digunakan seperti nomor resi untuk memantau progres laporan.

Masyarakat dapat:

1. Membuka landing page SIPFAS.
2. Memilih menu Buat Laporan.
3. Mengisi laporan tanpa akun.
4. Mengunggah foto.
5. Menentukan lokasi.
6. Mengirim laporan.
7. Menerima Report Number dan Tracking Ticket.
8. Menyimpan Tracking Ticket.
9. Membuka halaman Cek Laporan.
10. Memasukkan Tracking Ticket.
11. Melihat status, timeline, dan hasil penanganan.
12. Mengajukan tindak lanjut, konfirmasi hasil, dan rating jika memenuhi kondisi.

---

## 2. Perubahan Requirement

### 2.1 Alur Lama

```text
Masyarakat
→ Registrasi
→ Login
→ Membuat Laporan
→ Laporan tersimpan ke akun
→ Laporan Saya
```

### 2.2 Alur Baru

```text
Masyarakat
→ Landing Page
→ Buat Laporan
→ Isi Laporan
→ Review
→ Kirim
→ Sistem membuat Report Number
→ Sistem membuat Tracking Ticket
→ Masyarakat menyimpan Ticket
→ Cek Laporan
→ Masukkan Ticket
→ Lihat Progress
```

Tidak ada lagi kebutuhan wajib untuk:

- Registrasi Masyarakat.
- Login Masyarakat.
- Password Masyarakat.
- Dashboard akun Masyarakat.
- Profil akun Masyarakat.
- Menu Laporan Saya berbasis akun.

Sebagai pengganti `Laporan Saya`, digunakan `Cek Laporan` berbasis Tracking Ticket.

---

## 3. Aktor Sistem

### 3.1 Masyarakat

Masyarakat adalah pengguna publik tanpa akun.

Kemampuan:

- Membuat laporan.
- Mengunggah foto.
- Menentukan lokasi.
- Mendapat Tracking Ticket.
- Mengecek status menggunakan Tracking Ticket.
- Melihat timeline.
- Melihat dokumentasi hasil yang aman ditampilkan.
- Mengajukan tindak lanjut.
- Mengonfirmasi hasil.
- Memberikan rating.

### 3.2 Admin Pemerintah

Kemampuan:

- Melihat laporan masuk.
- Memverifikasi laporan.
- Mengubah kategori jika diperlukan.
- Menentukan instansi dan bidang.
- Menentukan prioritas.
- Menentukan SLA.
- Menugaskan petugas.
- Menolak laporan dengan alasan.
- Mengelola kandidat laporan duplikat.

### 3.3 Petugas Lapangan

Kemampuan:

- Menerima tugas.
- Melihat lokasi dan detail pekerjaan.
- Melakukan pemeriksaan.
- Melakukan penanganan.
- Mengunggah dokumentasi sebelum, proses, dan sesudah.
- Mengirim hasil untuk diverifikasi.

### 3.4 Supervisor

Kemampuan:

- Memantau SLA.
- Melihat laporan overdue.
- Melakukan eskalasi.
- Memverifikasi hasil pekerjaan.
- Menolak hasil dan meminta perbaikan.
- Membuka kembali laporan.

---

## 4. Report Number dan Tracking Ticket

SIPFAS menggunakan dua identifier berbeda.

### 4.1 Report Number

Contoh:

```text
LP-2026-000125
```

Fungsi:

- Identitas administrasi laporan.
- Mudah dibaca manusia.
- Digunakan Admin, Petugas, dan Supervisor.
- Dapat ditampilkan pada UI.
- Boleh digunakan pada komunikasi umum.

Report Number bukan credential.

Mengetahui Report Number tidak boleh memberikan akses terhadap detail tracking laporan.

### 4.2 Tracking Ticket

Contoh tampilan:

```text
SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z
```

Fungsi:

- Credential untuk membuka tracking laporan tertentu.
- Berfungsi seperti nomor resi paket.

Requirement:

- Unik.
- Non-sequential.
- Cryptographically secure random.
- Tidak berasal dari report number.
- Tidak berasal dari timestamp.
- Tidak mengandung email, nomor telepon, atau PII.
- Memiliki entropy tinggi, direkomendasikan sekitar 120 bit atau lebih.

---

## 5. Penyimpanan Tracking Ticket

Raw ticket tidak disimpan langsung di database.

Database menyimpan:

```text
tracking_token_hash
```

Flow:

```text
Generate Token
→ Return Raw Token sekali kepada Masyarakat
→ Derive/Hash Token untuk lookup
→ Simpan hasil aman
→ Raw Token tidak ditulis ke database/log
```

Untuk lookup yang efisien, implementasi dapat menggunakan keyed hash/HMAC atau mekanisme setara yang telah direview. Jangan membuat algoritma kriptografi sendiri.

---

## 6. Ticket sebagai Bearer Credential

Tracking Ticket diperlakukan sebagai bearer credential.

Artinya:

```text
Siapa yang memiliki ticket
→ dapat membuka tracking laporan tersebut
```

Karena itu UI wajib menampilkan peringatan:

```text
Simpan kode tracking ini dan jangan membagikannya kepada orang lain. Kode ini digunakan untuk melihat perkembangan laporan Anda.
```

Ticket tidak boleh tampil pada:

- Peta publik.
- Search engine.
- Export biasa.
- Analytics event.
- Application log.
- Browser console.
- URL permanen.

---

# 7. Use Case Overview

## Use Case Masyarakat

- UC-ANON-001 Buat Laporan Tanpa Login.
- UC-ANON-002 Terima Tracking Ticket.
- UC-ANON-003 Cek Laporan dengan Ticket.
- UC-ANON-004 Lihat Progress dan Timeline.
- UC-ANON-005 Ajukan Tindak Lanjut.
- UC-ANON-006 Konfirmasi Hasil.
- UC-ANON-007 Beri Rating.
- UC-ANON-008 Recovery Ticket opsional.

## Use Case Admin

- Verifikasi Laporan.
- Tolak Laporan.
- Ubah Kategori.
- Tentukan Instansi.
- Tentukan Bidang.
- Tentukan Prioritas.
- Tentukan SLA.
- Assign Petugas.
- Kelola Duplikat.

## Use Case Petugas

- Lihat Tugas.
- Pemeriksaan Lapangan.
- Mulai Penanganan.
- Upload Dokumentasi.
- Submit Hasil.

## Use Case Supervisor

- Monitor SLA.
- Eskalasi Laporan.
- Verifikasi Hasil.
- Minta Perbaikan.
- Reopen Laporan.

---

# 8. Use Case Diagram PlantUML

```plantuml
@startuml
left to right direction

actor "Masyarakat" as Citizen
actor "Admin Pemerintah" as Admin
actor "Petugas Lapangan" as Officer
actor "Supervisor" as Supervisor

rectangle SIPFAS {
  usecase "Buat Laporan" as UC1
  usecase "Upload Foto" as UC2
  usecase "Pilih Lokasi" as UC3
  usecase "Terima Tracking Ticket" as UC4
  usecase "Cek Status Laporan" as UC5
  usecase "Lihat Timeline" as UC6
  usecase "Ajukan Tindak Lanjut" as UC7
  usecase "Konfirmasi Penyelesaian" as UC8
  usecase "Beri Rating" as UC9

  usecase "Verifikasi Laporan" as UC10
  usecase "Tentukan Instansi" as UC11
  usecase "Tentukan Prioritas" as UC12
  usecase "Assign Petugas" as UC13

  usecase "Pemeriksaan Lapangan" as UC14
  usecase "Mulai Penanganan" as UC15
  usecase "Upload Hasil Pekerjaan" as UC16

  usecase "Monitor SLA" as UC17
  usecase "Verifikasi Hasil" as UC18
  usecase "Eskalasi" as UC19
  usecase "Reopen Laporan" as UC20
}

Citizen --> UC1
UC1 .> UC2 : <<include>>
UC1 .> UC3 : <<include>>
UC1 .> UC4 : <<include>>
Citizen --> UC5
UC5 .> UC6 : <<include>>
Citizen --> UC7
Citizen --> UC8
Citizen --> UC9

Admin --> UC10
Admin --> UC11
Admin --> UC12
Admin --> UC13

Officer --> UC14
Officer --> UC15
Officer --> UC16

Supervisor --> UC17
Supervisor --> UC18
Supervisor --> UC19
Supervisor --> UC20
@enduml
```

---

# 9. UC-ANON-001 Buat Laporan Tanpa Login

## Aktor

Masyarakat.

## Tujuan

Masyarakat dapat mengirim laporan fasilitas umum tanpa akun.

## Trigger

Masyarakat menekan `Buat Laporan` pada landing page.

## Precondition

- Website dapat diakses.
- Kategori aktif tersedia.
- Layanan upload tersedia.
- Tidak diperlukan session akun Masyarakat.

## Data Input

- Kategori.
- Foto.
- Lokasi.
- Alamat/patokan.
- Deskripsi.
- Kontak opsional jika organisasi membutuhkannya.

## Main Flow

1. Masyarakat membuka landing page.
2. Masyarakat memilih `Buat Laporan`.
3. Sistem membuka form laporan publik.
4. Masyarakat memilih kategori.
5. Masyarakat mengambil atau memilih foto.
6. Sistem melakukan validasi awal foto.
7. Masyarakat menentukan lokasi fasilitas.
8. Masyarakat dapat menggunakan GPS atau memilih marker manual.
9. Masyarakat mengisi alamat/patokan.
10. Masyarakat mengisi deskripsi.
11. Sistem menampilkan halaman review.
12. Masyarakat memeriksa data.
13. Masyarakat menekan `Kirim Laporan`.
14. Backend memvalidasi semua input kembali.
15. Backend memvalidasi upload.
16. Backend menjalankan rate limit dan abuse protection.
17. Backend menjalankan idempotency protection.
18. Sistem membuat laporan.
19. Sistem membuat Report Number.
20. Sistem membuat Tracking Ticket.
21. Sistem menyimpan representasi hash/derived credential yang aman.
22. Sistem mencatat waktu server.
23. Sistem membuat timeline awal.
24. Status awal menjadi `MENUNGGU_VERIFIKASI`.
25. Sistem menampilkan halaman sukses.
26. Masyarakat menerima Report Number dan Tracking Ticket.

## Postcondition

- Laporan tersimpan utuh.
- Ticket aktif.
- Laporan dapat dilacak tanpa akun.

---

# 10. Alternative Flow Pembuatan Laporan

## AF-001 Foto Tidak Valid

Jika file bukan gambar, terlalu besar, rusak, atau tidak lolos pemeriksaan:

1. Sistem menolak file.
2. Menampilkan pesan aman.
3. Data form lain tetap dipertahankan jika aman.
4. User diminta mengganti file.

## AF-002 Geolocation Ditolak

1. Sistem tidak menggagalkan form.
2. Sistem membuka map manual.
3. User memilih titik sendiri pada peta atau mengisi latitude dan longitude di panel koordinat yang sama.
4. Sistem mengisi alamat melalui reverse geocoding ke kolom Alamat Lengkap yang sama; kolom tersebut tetap dapat diedit.
5. Jika alamat otomatis tidak tersedia, user dapat mengetik alamat secara manual pada kolom tersebut.

## AF-003 GPS Tidak Akurat

User dapat:

- Menggeser marker.
- Mengubah titik pada peta atau mengedit koordinat di panel yang sama.
- Mengoreksi alamat hasil reverse geocoding pada kolom Alamat Lengkap yang sama.
- Mengisi patokan.

## AF-004 Submit Gagal

1. Transaction dibatalkan jika belum commit.
2. UI menampilkan error aman.
3. User dapat retry.
4. Idempotency mencegah laporan ganda.

## AF-005 Kandidat Duplikat

1. Sistem dapat menandai laporan sebagai candidate duplicate.
2. Laporan tetap diterima.
3. Admin memutuskan merge atau ignore.

---

# 11. UC-ANON-002 Terima Tracking Ticket

## Trigger

Laporan berhasil disimpan.

## Flow

1. Sistem membuat Report Number.
2. Sistem menghasilkan Tracking Ticket random.
3. Sistem menyimpan hash/derived credential.
4. Raw ticket dikirim sekali melalui response sukses.
5. UI menampilkan ticket.
6. UI menyediakan `Salin Kode`.
7. UI dapat menyediakan `Cetak/Unduh Bukti`.
8. UI memberi peringatan agar ticket disimpan.
9. UI menyediakan tombol `Cek Laporan`.

## Halaman Sukses

```text
Laporan berhasil dikirim

Nomor Laporan
LP-2026-000125

Kode Tracking
SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z

Status
Menunggu Verifikasi

Tanggal dan Waktu
10 September 2026, 10:52 WIB
```

---

# 12. UC-ANON-003 Cek Laporan dengan Ticket

## Trigger

Masyarakat membuka `Cek Laporan`.

## Precondition

Masyarakat memiliki Tracking Ticket.

## Main Flow

1. Masyarakat membuka landing page.
2. Masyarakat memilih `Cek Laporan`.
3. Sistem menampilkan input ticket.
4. Masyarakat memasukkan ticket.
5. Sistem melakukan normalisasi format yang aman.
6. Sistem menerapkan rate limit.
7. Sistem memverifikasi token terhadap credential tersimpan.
8. Jika valid, sistem membuat temporary tracking session.
9. Tracking session terikat ke satu report.
10. Sistem menampilkan detail tracking.
11. Masyarakat dapat melihat status, timeline, dan hasil yang diizinkan.

---

# 13. Tracking Session

Setelah ticket diverifikasi, user tidak perlu memasukkan ticket pada setiap request.

Sistem membuat tracking session sementara.

Requirement cookie production:

- HttpOnly.
- Secure.
- SameSite sesuai arsitektur.
- Expiry pendek.
- Tidak berisi raw ticket.

Baseline expiry:

```text
30 sampai 60 menit
```

Tracking session hanya memberikan akses ke satu `report_id`.

---

# 14. Invalid Ticket Flow

Jika ticket tidak valid:

```text
Kode tracking tidak ditemukan atau tidak valid. Periksa kembali kode yang Anda masukkan.
```

Jangan memberi hint apakah sebagian kode benar.

Server menerapkan:

- Rate limit.
- Progressive delay bila dibutuhkan.
- Monitoring kegagalan berulang.
- Temporary blocking untuk abuse.

---

# 15. UC-ANON-004 Lihat Progress

## Data yang Ditampilkan

### Ringkasan

- Report Number.
- Kategori.
- Tanggal laporan.
- Status.
- Prioritas jika aman ditampilkan.
- Instansi terkait.
- Target penanganan jika tersedia.
- Last update.

### Lokasi

- Map.
- Alamat.
- Patokan.

### Laporan Awal

- Foto.
- Deskripsi.

### Timeline

Contoh:

```text
10 Sep 2026 10:52
Laporan diterima

10 Sep 2026 11:15
Laporan diverifikasi

10 Sep 2026 11:24
Diteruskan ke Dinas PUPR

10 Sep 2026 13:05
Petugas ditugaskan

11 Sep 2026 08:15
Pemeriksaan lapangan

11 Sep 2026 09:20
Sedang ditangani
```

Data yang tidak boleh ditampilkan:

- Nomor HP petugas.
- Email internal.
- Internal note sensitif.
- Raw audit metadata.
- Security events.
- Tracking token hash.

---

# 16. UC-ANON-005 Ajukan Tindak Lanjut

## Preconditions

- Tracking session valid.
- Report sesuai session.
- Status memenuhi syarat.
- Cooldown terpenuhi.

## Reason Code

- NOT_HANDLED.
- CONDITION_WORSENED.
- DANGEROUS.
- ACCESS_DISRUPTION.
- FLOODING_RISK.
- OTHER.

## Flow

1. User membuka detail tracking.
2. User menekan `Ajukan Tindak Lanjut`.
3. User memilih alasan.
4. User mengisi keterangan.
5. Server resolve report dari tracking session.
6. Server mengecek cooldown.
7. Follow-up disimpan.
8. Timeline dibuat.
9. Admin/Supervisor mendapat notifikasi internal.

Baseline cooldown:

```text
24 jam
```

Harus configurable.

---

# 17. UC-ANON-006 Konfirmasi Hasil

Setelah Supervisor menyetujui hasil, tracking page menampilkan dokumentasi hasil.

Pilihan:

```text
Masalah Sudah Selesai
Masalah Belum Selesai
```

## Sudah Selesai

1. Tracking session diverifikasi.
2. Confirmation disimpan.
3. Laporan tetap `SELESAI`.
4. Rating tersedia.

## Belum Selesai

1. Alasan wajib.
2. Foto bukti opsional.
3. Status menjadi `MENUNGGU_EVALUASI`.
4. Supervisor menerima notifikasi.
5. Supervisor dapat membuka kembali laporan.

---

# 18. UC-ANON-007 Rating

## Precondition

- Ticket/tracking session valid.
- Report selesai.
- Rating belum diberikan.

## Input

- Score 1 sampai 5.
- Komentar opsional.

Tidak perlu meminta identitas baru untuk rating.

---

# 19. End-to-End Use Flow

```text
Landing Page
→ Buat Laporan
→ Pilih Kategori
→ Upload Foto
→ Pilih Lokasi
→ Isi Deskripsi
→ Review
→ Kirim
→ Sistem Validasi
→ Sistem Membuat Report Number
→ Sistem Membuat Tracking Ticket
→ Halaman Berhasil
→ Masyarakat Menyimpan Ticket
→ Admin Verifikasi
→ Admin Menentukan Instansi
→ Admin Menentukan Prioritas dan SLA
→ Admin Assign Petugas
→ Petugas Pemeriksaan
→ Petugas Menangani
→ Petugas Upload Hasil
→ Supervisor Verifikasi
→ Masyarakat membuka Cek Laporan
→ Masukkan Tracking Ticket
→ Lihat Progress
→ Konfirmasi Hasil
→ Selesai / Evaluasi Ulang
```

---

# 20. Case Flow per Aktor

## Masyarakat

```text
Landing Page
→ Buat Laporan
→ Lengkapi Data
→ Kirim
→ Terima Ticket
→ Simpan Ticket
→ Cek Laporan
→ Masukkan Ticket
→ Lihat Progress
→ Lihat Hasil
→ Konfirmasi
```

## Sistem

```text
Validasi Input
→ Validasi Upload
→ Anti-Spam
→ Buat Report Number
→ Generate Ticket
→ Simpan Token Hash
→ Buat Timeline
→ Set Menunggu Verifikasi
→ Verifikasi Ticket Saat Tracking
→ Buat Tracking Session
→ Tampilkan Public-Safe Data
```

## Admin

```text
Laporan Masuk
→ Verifikasi
→ Routing
→ Priority
→ SLA
→ Assign Petugas
```

## Petugas

```text
Terima Tugas
→ Cek Lokasi
→ Pemeriksaan
→ Penanganan
→ Upload Dokumentasi
→ Submit Hasil
```

## Supervisor

```text
Monitor
→ Cek Overdue
→ Eskalasi jika Perlu
→ Verifikasi Hasil
→ Approve / Minta Perbaikan
→ Reopen jika Dibutuhkan
```

---

# 21. Status Flow

## Normal

```text
MENUNGGU_VERIFIKASI
→ TERVERIFIKASI
→ DIALIHKAN_KE_INSTANSI
→ DIJADWALKAN
→ PEMERIKSAAN_LAPANGAN
→ SEDANG_DITANGANI
→ MENUNGGU_VERIFIKASI_HASIL
→ SELESAI
```

## Reject

```text
MENUNGGU_VERIFIKASI
→ DITOLAK
```

## Perbaikan Hasil

```text
MENUNGGU_VERIFIKASI_HASIL
→ PERLU_PERBAIKAN
→ SEDANG_DITANGANI
→ MENUNGGU_VERIFIKASI_HASIL
→ SELESAI
```

## Citizen Tidak Setuju

```text
SELESAI
→ MENUNGGU_EVALUASI
→ DIBUKA_KEMBALI
→ DIJADWALKAN
→ ...
```

`TERLAMBAT` direkomendasikan sebagai flag `is_overdue`, bukan mengganti status operasional utama.

---

# 22. Page Specification

## PAGE-PUB-001 Landing Page

Route:

```text
/
```

Section:

- Navbar.
- Hero.
- CTA Buat Laporan.
- CTA Cek Laporan.
- Kategori fasilitas.
- Cara kerja.
- Informasi layanan.
- Footer.

Navbar:

```text
Beranda
Cara Kerja
Buat Laporan
Cek Laporan
```

Tidak ada login/register Masyarakat.

---

# 23. PAGE-PUB-002 Buat Laporan

Route:

```text
/lapor
```

Stepper:

```text
1 Kategori
2 Foto
3 Lokasi
4 Deskripsi
5 Review
```

---

# 24. PAGE-PUB-003 Kategori

Input:

`categoryId`

Kategori minimum:

- Jalan Berlubang.
- Jalan Retak.
- Jalan Amblas.
- Drainase Tersumbat.
- Drainase Rusak.
- Genangan.
- Trotoar Rusak.
- Jembatan Rusak.
- Lampu Jalan.
- Rambu.
- Halte.
- Taman.
- Tempat Sampah.
- Lainnya.

---

# 25. PAGE-PUB-004 Foto

Requirement:

- Minimum 1.
- Maksimum 5.
- JPG/JPEG/PNG/WEBP.
- Maksimum 5 MB per foto.

Action:

- Ambil Foto.
- Pilih dari Galeri.
- Preview.
- Hapus.

---

# 26. PAGE-PUB-005 Lokasi

Field:

- latitude.
- longitude.
- address (kolom Alamat Lengkap yang sama untuk hasil otomatis dan input manual).
- landmark.

Perilaku:

- Peta menampilkan satu marker untuk titik lokasi fasilitas yang dilaporkan.
- Tombol Gunakan Lokasi Saya meminta lokasi perangkat satu kali. Setelah izin diberikan, sistem langsung memperbarui koordinat dan marker serta mencari alamat secara otomatis; user tidak perlu menekan tombol konfirmasi lokasi kedua.
- Reverse geocoding mengisi kolom Alamat Lengkap. User dapat mengedit atau mengganti alamat itu secara manual di kolom yang sama.
- Memilih atau menggeser marker, serta mengubah latitude/longitude pada panel koordinat yang sama, memperbarui titik dan mencoba mengisi alamat pada kolom Alamat Lengkap yang sama.
- Tidak ada tombol terpisah Gunakan Koordinat. Perubahan koordinat manual diterapkan saat user keluar dari kolom setelah nilai valid.
- Detail lokasi atau patokan tetap tersedia sebagai field terpisah.
- Lokasi perangkat hanya digunakan jika user menekan tombol dan harus dimaksudkan sebagai lokasi fasilitas yang dilaporkan.

Fallback:

- Jika izin lokasi ditolak, perangkat tidak mendukung geolocation, atau permintaan melewati batas waktu, user tetap dapat menentukan lokasi lewat peta atau koordinat manual.
- Jika reverse geocoding gagal, user tetap dapat mengetik atau mengoreksi alamat secara manual pada kolom Alamat Lengkap.
- Jika penyedia peta gagal dimuat, form tetap mempertahankan koordinat dan alamat yang sudah ada serta menyediakan cara manual yang tersedia untuk melanjutkan.

---

# 27. PAGE-PUB-006 Deskripsi

Field:

`description`

Minimum 10 karakter.

Maksimum 500 karakter.

Helper:

```text
Jelaskan kondisi fasilitas dan patokan lokasi agar petugas lebih mudah melakukan pemeriksaan.
```

---

# 28. PAGE-PUB-007 Review

Tampilkan:

- Kategori.
- Foto.
- Map.
- Alamat.
- Deskripsi.

Action:

- Edit Kategori.
- Edit Foto.
- Edit Lokasi.
- Edit Deskripsi.
- Kirim Laporan.

---

# 29. PAGE-PUB-008 Laporan Berhasil

Route:

```text
/lapor/berhasil
```

Data:

- Report Number.
- Tracking Ticket.
- Created At.
- Initial Status.

Action:

- Salin Ticket.
- Cetak/Unduh Bukti.
- Cek Laporan.
- Kembali Beranda.

Jangan menaruh raw ticket sebagai query parameter URL.

---

# 30. PAGE-PUB-009 Cek Laporan

Route:

```text
/cek-laporan
```

Field:

`Tracking Ticket`

Placeholder:

```text
SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z
```

Action:

`Cek Status`

Security:

- Rate limit.
- Generic error.
- No token logging.
- Bot protection bila abuse meningkat.

---

# 31. PAGE-PUB-010 Detail Tracking

Route disarankan:

```text
/cek-laporan/status
```

Akses menggunakan temporary tracking session.

Hindari:

```text
/cek-laporan/SPF-RAW-SECRET-TOKEN
```

karena URL dapat masuk browser history, access log, analytics, screenshot, dan referrer.

---

# 32. Tracking Detail Sections

## Header

- Report Number.
- Status.

## Summary

- Kategori.
- Lokasi.
- Tanggal.
- Instansi.
- Target.
- Last update.

## Timeline

Vertical progress timeline.

## Initial Report

- Foto awal.
- Deskripsi.
- Lokasi.

## Work Result

Tampil setelah tersedia.

## Conditional Actions

- Ajukan Tindak Lanjut.
- Konfirmasi Hasil.
- Beri Rating.

---

# 33. Data Model Changes

## reports

Requirement lama yang bergantung pada akun Masyarakat harus diubah.

Jika sistem ingin mendukung anonymous dan future account:

```text
citizen_id UUID NULL
reporter_type ENUM NOT NULL
```

Reporter type:

```text
ANONYMOUS_PUBLIC
REGISTERED_CITIZEN
```

Untuk MVP anonymous-only, `citizen_id` selalu null.

---

# 34. report_tracking_credentials

Table baru:

```text
id UUID PK
report_id UUID UNIQUE FK reports
lookup_hash TEXT UNIQUE NOT NULL
created_at TIMESTAMPTZ NOT NULL
last_used_at TIMESTAMPTZ NULL
revoked_at TIMESTAMPTZ NULL
```

Raw ticket tidak disimpan.

---

# 35. Optional Reporter Contact

Jika organisasi memerlukan komunikasi tambahan, kontak dapat dibuat opsional:

```text
reporter_name
reporter_email
reporter_phone
```

Tracking tidak boleh bergantung pada field tersebut.

Tidak perlu meminta:

- NIK.
- Foto KTP.
- Tanggal lahir.
- Alamat rumah.

kecuali ada dasar bisnis/regulasi yang jelas.

---

# 36. Ticket Recovery

Anonymous reporting memiliki konsekuensi: jika ticket hilang dan tidak ada akun/kontak recovery, sistem tidak memiliki bukti kuat siapa pemilik laporan.

## Option A: Tanpa Recovery

Paling sederhana dan privacy-first.

UI:

```text
Simpan kode tracking dengan baik. Jika kode hilang, akses tracking tidak dapat dipulihkan.
```

## Option B: Akses kembali melalui Kontak Terdaftar

Form laporan menyimpan email dan nomor telepon pelapor. Jika ticket hilang, pelapor dapat memilih salah satu kontak tersebut pada halaman Cek Laporan.

Recovery langsung:

1. User memasukkan email atau nomor telepon yang dipakai saat membuat laporan.
2. Sistem mencari laporan dengan hash kontak terdaftar dan membuka laporan yang cocok langsung pada halaman Cek Laporan.
3. Jika satu kontak cocok dengan beberapa laporan, user memilih nomor laporan yang ingin dibuka.
4. Sistem membuat tracking session terbatas 45 menit. Ticket lama tidak berubah.

Flow ini tidak meminta kode 6 digit atau tautan. Kontak yang cocok diperlakukan sebagai kunci akses. Siapa pun yang mengetahui email atau nomor telepon terdaftar dapat membuka detail publik laporan tersebut; form tidak menampilkan nama, email, atau nomor telepon pelapor.

Pencarian dibatasi dengan rate limit. Recovery link satu kali tetap tersedia sebagai opsi delivery terpisah jika webhook email/SMS dikonfigurasi; konfigurasi delivery tidak diperlukan untuk akses langsung melalui kontak.

---

# 37. Public API Changes

## Create Report

```text
POST /api/v1/public/reports
```

Tidak membutuhkan login.

Wajib:

- Input validation.
- Rate limit.
- Anti-spam.
- File security.
- Idempotency.
- Transaction.

---

# 38. Create Report Request

```json
{
  "categoryId": "uuid",
  "description": "Jalan berlubang cukup dalam di dekat halte.",
  "location": {
    "latitude": -6.200000,
    "longitude": 106.816666,
    "address": "Jl. Contoh",
    "landmark": "Dekat halte"
  },
  "photoIds": ["temp-photo-id"],
  "idempotencyKey": "uuid"
}
```

---

# 39. Create Report Response

```json
{
  "report": {
    "reportNumber": "LP-2026-000125",
    "status": "MENUNGGU_VERIFIKASI",
    "createdAt": "2026-09-10T10:52:00+07:00"
  },
  "tracking": {
    "ticket": "SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z"
  }
}
```

Raw ticket diberikan pada response sukses dan tidak dikirim pada response lain tanpa recovery flow resmi.

---

# 40. Verify Tracking Ticket API

```text
POST /api/v1/public/tracking/verify
```

Request:

```json
{
  "ticket": "SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z"
}
```

Server:

1. Rate limit.
2. Normalize token.
3. Derive lookup hash.
4. Cari credential.
5. Periksa revoked state.
6. Resolve report.
7. Buat temporary tracking session.
8. Return success tanpa mengembalikan raw token kembali.

---

# 41. Tracking Status API

```text
GET /api/v1/public/tracking/report
```

Requires temporary tracking session.

Server mengambil report ID dari session, bukan dari input bebas user.

---

# 42. Public Tracking DTO

Contoh:

```json
{
  "reportNumber": "LP-2026-000125",
  "category": "Jalan Berlubang",
  "description": "Jalan berlubang cukup dalam.",
  "status": "SEDANG_DITANGANI",
  "priority": "HIGH",
  "department": "Dinas PUPR",
  "location": {
    "latitude": -6.200000,
    "longitude": 106.816666,
    "address": "Jl. Contoh"
  },
  "createdAt": "2026-09-10T10:52:00+07:00",
  "lastUpdatedAt": "2026-09-11T09:20:00+07:00",
  "timeline": []
}
```

Gunakan serializer/DTO khusus. Jangan return model ORM mentah.

---

# 43. Public Tracking Security

Threat utama:

```text
Attacker mencoba menebak ticket
```

Mitigation:

- Ticket high entropy.
- Non-sequential.
- Rate limit.
- Generic errors.
- Token hash storage.
- Monitoring failed lookup.
- No raw ticket logging.
- Temporary tracking session.

---

# 44. Bot dan Spam Protection

Karena laporan tidak membutuhkan akun, risiko spam meningkat.

Gunakan defense-in-depth.

## Rate Limit

Baseline contoh:

```text
5 laporan per jam per IP
```

Nilai harus configurable dan jangan terlalu agresif karena banyak masyarakat dapat memakai NAT/jaringan yang sama.

## Honeypot

Hidden field dapat digunakan sebagai sinyal bot tambahan.

## Time-Based Detection

Submission yang sangat cepat dapat menaikkan risk score.

## CAPTCHA Adaptif

Aktifkan jika sinyal abuse tinggi, bukan harus selalu muncul untuk semua user.

## Duplicate Detection

Gunakan kombinasi:

- kategori.
- lokasi.
- waktu.
- hash gambar opsional.
- similarity deskripsi opsional.

Keputusan merge tetap dilakukan Admin.

---

# 45. Ticket Brute Force Protection

Dilarang membuat ticket:

```text
000001
000002
000003
```

atau hanya menggunakan:

```text
LP-2026-000125
```

Ticket harus random.

Server juga wajib:

- Membatasi attempts.
- Memonitor kegagalan.
- Melakukan temporary block bila abuse.
- Mendeteksi distributed guessing jika monitoring mendukung.

---

# 46. Ticket Regeneration

Jika recovery tersedia:

```text
Recovery Verified
→ Revoke Old Ticket
→ Generate New Ticket
→ Store New Hash
→ Return/Send New Ticket
```

Ticket dengan `revoked_at` harus ditolak.

---

# 47. Ticket Lifetime

Ticket harus valid sepanjang laporan aktif.

Untuk laporan selesai, retention dapat diatur.

Contoh baseline:

```text
Aktif     : valid
Selesai   : valid 180 hari
Archived  : tracking ditutup
```

Nilai final mengikuti kebijakan organisasi.

---

# 48. Privacy Model

Karena anonymous, data pribadi dapat diminimalkan.

Data minimum:

- kategori.
- foto.
- lokasi fasilitas.
- deskripsi.

Tidak membutuhkan:

- username.
- password.
- NIK.
- KTP.
- tanggal lahir.

Kontak hanya opsional jika ada kebutuhan jelas.

---

# 49. Audit Anonymous Activity

Gunakan actor type:

```text
PUBLIC_ANONYMOUS
```

Audit event:

- report created.
- tracking verified.
- follow-up submitted.
- confirmation submitted.
- rating submitted.

Jangan menyimpan raw ticket pada audit.

---

# 50. Public Timeline vs Internal Audit

## Public Timeline

Contoh:

- Laporan diterima.
- Laporan diverifikasi.
- Diteruskan ke Dinas PUPR.
- Petugas ditugaskan.
- Pemeriksaan dilakukan.
- Sedang ditangani.
- Hasil sedang diverifikasi.
- Selesai.

## Internal Audit

Dapat berisi:

- actor ID internal.
- old/new status.
- SLA override.
- assignment change.
- request ID.
- security context yang diperlukan.

Internal audit tidak tampil pada tracking page.

---

# 51. Follow-Up Authorization

Follow-up hanya melalui tracking session valid.

Lebih aman:

```text
Tracking Session
→ Bound Report ID
→ Create Follow-Up untuk Bound Report
```

Jangan membiarkan report ID bebas menjadi satu-satunya dasar authorization.

---

# 52. Confirmation Authorization

Server:

1. Validasi tracking session.
2. Resolve report dari session.
3. Cek status report.
4. Validasi input.
5. Simpan confirmation.
6. Buat timeline/audit.

---

# 53. Rating Authorization

Server memastikan:

- Tracking session valid.
- Report sesuai session.
- Status Selesai.
- Rating belum ada.

---

# 54. Landing Page UX

Dua CTA utama:

Primary:

```text
Buat Laporan
```

Secondary:

```text
Cek Laporan
```

Contoh hero:

```text
SIPFAS

Laporkan kerusakan fasilitas umum dengan mudah dan pantau progres penanganannya.

[Buat Laporan] [Cek Laporan]
```

---

# 55. Tracking UX

Input ticket dapat:

- trim whitespace.
- uppercase.
- normalize dash separator.

Jangan menggunakan fuzzy matching.

Kode yang salah tetap ditolak.

---

# 56. Functional Requirements Tambahan

## FR-ANON-001

Sistem harus memungkinkan Masyarakat membuat laporan tanpa registrasi.

## FR-ANON-002

Sistem harus memungkinkan Masyarakat membuat laporan tanpa login.

## FR-ANON-003

Sistem harus membuat Tracking Ticket untuk setiap laporan publik yang berhasil dibuat.

## FR-ANON-004

Tracking Ticket harus unik dan non-sequential.

## FR-ANON-005

Tracking Ticket harus dibuat menggunakan cryptographically secure random generator.

## FR-ANON-006

Raw Tracking Ticket tidak boleh disimpan dalam database.

## FR-ANON-007

Sistem harus menyimpan representasi hash/derived credential untuk verifikasi ticket.

## FR-ANON-008

Sistem harus menampilkan Tracking Ticket setelah laporan berhasil dibuat.

## FR-ANON-009

Sistem harus menyediakan tombol Salin Ticket.

## FR-ANON-010

Sistem harus menyediakan halaman Cek Laporan.

## FR-ANON-011

Sistem harus memverifikasi ticket sebelum menampilkan data laporan.

## FR-ANON-012

Satu ticket hanya memberikan akses terhadap satu laporan.

## FR-ANON-013

Report Number tidak boleh digunakan sebagai credential tracking.

## FR-ANON-014

Sistem harus menampilkan timeline setelah tracking authorization berhasil.

## FR-ANON-015

Sistem harus memungkinkan follow-up melalui tracking session.

## FR-ANON-016

Sistem harus memungkinkan confirmation hasil melalui tracking session.

## FR-ANON-017

Sistem harus memungkinkan rating setelah laporan selesai.

## FR-ANON-018

Sistem harus menerapkan rate limit pada endpoint tracking.

## FR-ANON-019

Sistem harus menerapkan abuse protection pada anonymous submission.

## FR-ANON-020

Sistem harus membuat temporary tracking session setelah ticket valid.

## FR-ANON-021

Tracking session harus terikat pada satu report.

## FR-ANON-022

Tracking session harus memiliki expiry.

## FR-ANON-023

Tracking ticket tidak boleh dicatat pada application log.

## FR-ANON-024

Tracking ticket tidak boleh menjadi URL permanen.

## FR-ANON-025

Masyarakat dapat menggunakan fungsi pelaporan dan tracking tanpa password.

## FR-ANON-026

Sistem harus mencatat waktu laporan menggunakan waktu server.

## FR-ANON-027

Status awal anonymous report harus Menunggu Verifikasi.

## FR-ANON-028

Sistem harus menolak perubahan report lain meskipun attacker mengetahui Report Number-nya.

## FR-ANON-029

Jika ticket direvoke, seluruh tracking session lama yang terkait harus dapat dibatalkan.

## FR-ANON-030

Kontak recovery, jika digunakan, harus bersifat opsional untuk submission normal.

---

# 57. Non-Functional Requirements Tambahan

## NFR-ANON-SEC-001

Tracking Ticket harus memiliki entropy tinggi sehingga brute force tidak praktis.

## NFR-ANON-SEC-002

Tracking endpoint harus memiliki rate limiting.

## NFR-ANON-SEC-003

Failed lookup menggunakan error generik.

## NFR-ANON-SEC-004

Raw ticket tidak boleh masuk log, analytics, atau error monitoring.

## NFR-ANON-SEC-005

Tracking session production harus menggunakan cookie HttpOnly dan Secure jika cookie digunakan.

## NFR-ANON-SEC-006

Tracking session tidak dapat digunakan untuk report lain.

## NFR-ANON-SEC-007

Tracking DTO meminimalkan PII dan data internal.

## NFR-ANON-SEC-008

Anonymous submission memiliki anti-abuse controls.

## NFR-ANON-SEC-009

Upload mengikuti File Upload Security SIPFAS.

## NFR-ANON-SEC-010

State-changing tracking action harus divalidasi server-side.

## NFR-ANON-SEC-011

Ticket verification tidak boleh membocorkan timing/detail yang sengaja membantu enumeration.

## NFR-ANON-SEC-012

Tracking page tidak boleh diindeks search engine jika mengandung detail laporan individual.

## NFR-ANON-SEC-013

Cache/CDN tidak boleh menyimpan private tracking response secara publik.

## NFR-ANON-SEC-014

Response tracking harus menggunakan cache-control yang sesuai untuk data private.

---

# 58. Abuse Cases

## ABUSE-001 Guess Ticket

Attacker mencoba token random secara massal.

Mitigation:

- High entropy.
- Rate limit.
- Monitoring.
- Blocking.

## ABUSE-002 Enumerate Report Number

Attacker mencoba report number berurutan.

Expected:

Tidak mendapat detail tanpa ticket.

## ABUSE-003 Shared Ticket

Pelapor membagikan screenshot ticket.

Mitigation:

- Warning.
- Minimal data.
- Regenerate jika recovery tersedia.

## ABUSE-004 Spam Report

Mitigation:

- Rate limit.
- Honeypot.
- Risk scoring.
- CAPTCHA adaptif.
- Duplicate candidate.

## ABUSE-005 XSS Description

Input seperti `<script>` disimpan sebagai text dan di-escape saat render.

## ABUSE-006 Malicious Photo

Fake image/executable harus ditolak oleh validation pipeline.

## ABUSE-007 Tracking Session IDOR

Session Report A mencoba membuka Report B.

Expected:

Denied.

---

# 59. Sequence Flow Create Report

```text
Citizen
  |
  | Open /lapor
  v
Web Client
  |
  | submit
  v
Public Report API
  |
  | validate schema
  | rate limit
  | anti-spam
  | validate photo
  v
CreateAnonymousReportService
  |
  | create Report
  | generate Report Number
  | generate Tracking Ticket
  | derive/hash ticket
  v
Database Transaction
  |
  | save report
  | save credential
  | save timeline
  v
CreateAnonymousReportService
  |
  | return raw ticket once
  v
Web Client
  |
  | display ticket
  v
Citizen
```

---

# 60. Sequence Flow Tracking

```text
Citizen
  |
  | Input Ticket
  v
Tracking API
  |
  | Rate Limit
  | Normalize
  | Verify Credential
  v
TrackingCredentialRepository
  |
  | Resolve Report
  v
TrackingSessionService
  |
  | Create temporary session
  v
Browser
  |
  | GET tracking detail
  v
GetTrackedReportService
  |
  | Resolve report from session
  | Apply PublicTrackingPolicy
  | Build DTO
  v
Citizen
```

---

# 61. OOP Domain Additions

## TrackingTicket

Value Object.

Responsibilities:

- Validate format.
- Normalize representation.
- Dibuat melalui secure generator.

Raw value hanya tersedia pada creation/recovery boundary.

## TrackingCredential

Entity.

Properties:

- reportId.
- tokenLookupHash.
- createdAt.
- lastUsedAt.
- revokedAt.

Behavior:

- revoke().
- isActive().
- touch().

## TrackingSession

Entity/value depending implementation.

Properties:

- sessionId.
- reportId.
- createdAt.
- expiresAt.
- revokedAt.

## PublicTrackingPolicy

Menentukan:

- Field yang boleh dibaca.
- Action yang tersedia.
- Status yang memungkinkan follow-up.
- Status yang memungkinkan confirmation/rating.

---

# 62. Application Services

Gunakan service terpisah:

- `CreateAnonymousReportService`.
- `GenerateTrackingTicketService` atau helper domain yang sesuai.
- `VerifyTrackingTicketService`.
- `GetTrackedReportService`.
- `CreateAnonymousFollowUpService`.
- `ConfirmAnonymousReportService`.
- `RateAnonymousReportService`.
- `RecoverTrackingTicketService` jika recovery dibuat.

Hindari satu `AnonymousService` besar.

---

# 63. Repository Interfaces

```ts
interface TrackingCredentialRepository {
  findByLookupHash(hash: string): Promise<TrackingCredential | null>;
  findByReportId(reportId: string): Promise<TrackingCredential | null>;
  save(credential: TrackingCredential): Promise<void>;
}
```

```ts
interface TrackingSessionRepository {
  findActive(sessionId: string): Promise<TrackingSession | null>;
  save(session: TrackingSession): Promise<void>;
  revokeByReportId(reportId: string): Promise<void>;
}
```

---

# 64. Authorization Model Baru

## Masyarakat Lama

```text
Authenticated Citizen
AND
report.citizen_id == session.user.id
```

## Masyarakat Baru

```text
Valid Tracking Session
AND
Tracking Session.report_id == Requested Report
AND
Requested Action Allowed by PublicTrackingPolicy
```

Admin, Petugas, dan Supervisor tetap menggunakan authentication + RBAC + scope.

---

# 65. Acceptance Criteria

## AC-ANON-001

Given user belum login, when memilih Buat Laporan, then form dapat digunakan.

## AC-ANON-002

Given input valid, when submit, then sistem membuat satu laporan dan satu Tracking Ticket.

## AC-ANON-003

Given ticket valid, when diverifikasi, then tracking detail dapat dibuka.

## AC-ANON-004

Given hanya Report Number, then detail tracking tidak dapat dibuka.

## AC-ANON-005

Given ticket salah, then sistem memberi error generik.

## AC-ANON-006

Given percobaan ticket berulang, then rate limit diterapkan.

## AC-ANON-007

Given tracking session Report A, when mencoba Report B, then request ditolak.

## AC-ANON-008

Given report selesai, then user dapat melihat dokumentasi hasil yang diizinkan.

## AC-ANON-009

Given user memilih Belum Selesai, then report masuk Menunggu Evaluasi.

## AC-ANON-010

Given database diperiksa, raw Tracking Ticket tidak tersimpan.

## AC-ANON-011

Given application logs diperiksa, raw ticket tidak muncul.

## AC-ANON-012

Given anonymous report submission dipanggil dua kali dengan idempotency key sama, then hanya satu laporan dibuat.

---

# 66. Test Cases

- TEST-ANON-001 anonymous create report happy path.
- TEST-ANON-002 create report tanpa foto ditolak.
- TEST-ANON-003 invalid category ditolak.
- TEST-ANON-004 invalid coordinate ditolak.
- TEST-ANON-005 malicious image ditolak.
- TEST-ANON-006 duplicate submit hanya membuat satu report.
- TEST-ANON-007 valid ticket membuat tracking session.
- TEST-ANON-008 invalid ticket memberi generic error.
- TEST-ANON-009 brute-force attempt terkena rate limit.
- TEST-ANON-010 Report Number tanpa ticket tidak memberi akses.
- TEST-ANON-011 session report A tidak dapat report B.
- TEST-ANON-012 expired tracking session meminta verifikasi ticket kembali.
- TEST-ANON-013 revoked ticket ditolak.
- TEST-ANON-014 follow-up valid membuat timeline/notifikasi.
- TEST-ANON-015 follow-up sebelum cooldown ditolak.
- TEST-ANON-016 unresolved confirmation masuk evaluasi.
- TEST-ANON-017 rating sebelum selesai ditolak.
- TEST-ANON-018 rating kedua ditolak jika hanya satu rating diperbolehkan.
- TEST-ANON-019 raw ticket tidak muncul di log.
- TEST-ANON-020 raw ticket tidak muncul pada analytics payload.

---

# 67. Dampak terhadap Dokumen SIPFAS Lama

Dokumen lama yang menyatakan Masyarakat wajib register/login harus dianggap superseded oleh dokumen ini.

Perubahan:

### Authentication

Hapus public Citizen registration/login requirement.

Authentication tetap wajib untuk:

- Admin.
- Petugas.
- Supervisor.

### Dashboard Masyarakat

Hapus dashboard akun.

Ganti dengan Tracking Detail.

### Laporan Saya

Hapus menu berbasis akun.

Ganti dengan Cek Laporan.

### Citizen Profile

Tidak diperlukan untuk anonymous-only MVP.

### Authorization

Ganti ownership akun menjadi tracking credential/session binding.

### Notifications

Masyarakat tidak memiliki inbox notification akun.

Progress utama dilihat melalui tracking page. Jika email opsional ditambahkan kelak, email hanya menjadi channel tambahan, bukan pengganti tracking ticket.

---

# 68. Updated Actor Summary

## Masyarakat

Membuat laporan tanpa login dan memantau progres menggunakan Tracking Ticket.

---

## Admin Pemerintah

Memverifikasi laporan, menentukan instansi, prioritas, SLA, dan petugas.

## Petugas Lapangan

Melakukan pemeriksaan dan penanganan serta mengunggah hasil pekerjaan.

## Supervisor

Mengawasi proses, menangani eskalasi, dan memverifikasi hasil pekerjaan.

---

# 69. Updated System Summary

SIPFAS memungkinkan masyarakat melaporkan kerusakan fasilitas umum tanpa membuat akun. Setelah laporan dikirim, sistem memberikan Tracking Ticket yang dapat digunakan seperti nomor resi untuk melihat status, timeline, dan hasil penanganan laporan.

---

# 70. Final Recommended Flow

```text
Masyarakat
→ Buka SIPFAS
→ Buat Laporan
→ Pilih Kategori
→ Upload Foto
→ Tentukan Lokasi
→ Isi Deskripsi
→ Review
→ Kirim

Sistem
→ Validasi
→ Anti-Spam
→ Buat Report Number
→ Generate Tracking Ticket
→ Simpan Credential Hash
→ Buat Timeline
→ Status Menunggu Verifikasi

Masyarakat
→ Simpan Tracking Ticket

Admin
→ Verifikasi
→ Routing
→ Priority
→ SLA
→ Assign Petugas

Petugas
→ Pemeriksaan
→ Penanganan
→ Upload Hasil

Supervisor
→ Verifikasi Hasil

Masyarakat
→ Cek Laporan
→ Masukkan Tracking Ticket
→ Lihat Progress
→ Konfirmasi Hasil
→ Rating
```

---

# 71. Definition of Done

Anonymous reporting dianggap selesai jika:

- Masyarakat tidak perlu login/register.
- Landing page menyediakan Buat Laporan dan Cek Laporan.
- Form kategori, foto, lokasi, deskripsi, dan review tersedia.
- Backend melakukan validation penuh.
- Anonymous submit memiliki rate limit dan anti-spam.
- Idempotency mencegah duplicate submission.
- Report Number dibuat unik.
- Tracking Ticket high entropy dibuat.
- Raw ticket tidak disimpan pada database.
- Raw ticket tidak masuk log/analytics.
- Ticket tidak berada pada URL permanen.
- Valid ticket membuat temporary tracking session.
- Tracking session terikat ke satu laporan.
- Session memiliki expiry.
- Report Number saja tidak memberikan akses.
- Public tracking DTO tidak membocorkan data internal.
- Timeline publik tersedia.
- Follow-up tersedia sesuai rule.
- Confirmation hasil tersedia.
- Rating tersedia setelah selesai.
- Recovery strategy diputuskan sebelum production.
- Brute-force ticket test lulus.
- Tracking IDOR test lulus.
- Upload security test lulus.
- Admin/Petugas/Supervisor workflow lama tetap berjalan.

---

# 72. Kebijakan Pemeliharaan Fitur

Fitur, alur, dan perilaku website pelapor yang sudah tersedia menjadi baseline yang harus dipertahankan saat pembaruan, refactor, maupun perbaikan bug.

Requirement:

- Perbaikan bug harus mempertahankan fitur dan alur pengguna yang sudah ada, termasuk route, field, aksi, dan hasil yang masih berlaku.
- Implementasi internal boleh diubah selama perilaku dan kontrak fitur yang ada tetap terjaga.
- Fitur hanya boleh dihapus, diganti, dinonaktifkan, atau diubah alurnya atas permintaan eksplisit pengguna.
- Jika suatu perbaikan tampak membutuhkan penghapusan atau penggantian fitur, perubahan tersebut tidak boleh dilakukan sebelum pengguna memintanya secara eksplisit.
- Perubahan harus diperiksa terhadap alur pelaporan publik yang sudah ada agar perbaikan tidak menimbulkan regresi pada fitur lain.
