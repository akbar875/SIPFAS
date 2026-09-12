# Privacy and Data Lifecycle SIPFAS

## Tujuan
Mengatur bagaimana data dikumpulkan, digunakan, ditampilkan, disimpan, dan dihapus.

## Data Minimization
Data citizen awal:
- nama
- email
- nomor telepon jika diperlukan
- laporan yang dibuat

Jangan meminta:
- NIK
- foto KTP
- tanggal lahir
- alamat rumah lengkap

kecuali ada kebutuhan resmi yang jelas.

## Klasifikasi Data

### Public
- kategori
- statistik agregat
- informasi layanan

### Internal
- routing
- assignment
- status operasional
- SLA

### Personal
- nama
- email
- phone

### Sensitive Operational
- audit log
- security event
- reset token
- session metadata

## Collection
Privacy notice harus menjelaskan:
- data yang dikumpulkan
- tujuan
- siapa yang dapat mengakses
- retention secara umum

## Use Limitation
Data citizen dipakai untuk:
- akun
- pengelolaan report
- tindak lanjut
- evaluasi layanan

Jangan dipakai untuk tujuan lain tanpa dasar yang sesuai.

## Location
Yang disimpan adalah lokasi fasilitas.
Tidak ada background tracking.

## Photo
Foto bisa menangkap wajah atau plat nomor.

Batasi akses.
Jika data dipublikasikan, pertimbangkan moderation/redaction.

## Retention Draft
Contoh awal:
- reset token: hapus setelah expired/used
- notification: retention lebih pendek
- application log: 30 sampai 90 hari
- audit log: lebih panjang
- report resmi: mengikuti kebutuhan arsip

Nilai final mengikuti kebijakan organisasi.

## Deletion
Penghapusan akun tidak otomatis berarti report resmi harus hilang.

Pisahkan:
- user account lifecycle
- official report record

Jika akun dihapus, pertimbangkan pseudonymization jika record masih harus dipertahankan.

## Export
Export harus:
- permission-aware
- minimal PII
- diaudit

## Access Review
Secara berkala review:
- admin aktif
- supervisor aktif
- petugas pindah bidang
- akun dormant
