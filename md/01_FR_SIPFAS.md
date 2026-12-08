# Functional Requirements (FR) SIPFAS

Dokumen ini menjabarkan kebutuhan fungsional SIPFAS secara rinci. Setiap requirement memiliki ID agar dapat ditelusuri ke desain, API, database, dan pengujian.

## 1. Aktor

- Masyarakat: membuat dan memantau laporan.
- Admin Pemerintah: memverifikasi, mengarahkan, memprioritaskan, dan menugaskan laporan.
- Petugas Lapangan: memeriksa, menangani, dan mendokumentasikan pekerjaan.
- Supervisor: mengawasi SLA, eskalasi, dan memverifikasi hasil pekerjaan.
- Sistem: menjalankan aturan otomatis seperti nomor laporan, timestamp, notifikasi internal, SLA, dan audit trail.

## 2. Authentication dan Account

### FR-AUTH-001
Sistem harus menyediakan registrasi akun untuk Masyarakat.

### FR-AUTH-002
Form registrasi harus menerima nama lengkap, email, nomor telepon, password, konfirmasi password, dan persetujuan ketentuan layanan.

### FR-AUTH-003
Sistem harus menolak registrasi jika email telah digunakan.

### FR-AUTH-004
Sistem harus memvalidasi format email sebelum registrasi disimpan.

### FR-AUTH-005
Sistem harus memastikan password dan konfirmasi password sama.

### FR-AUTH-006
Sistem harus menyediakan login menggunakan email dan password.

### FR-AUTH-007
Sistem harus membuat sesi autentikasi setelah kredensial valid.

### FR-AUTH-008
Sistem harus menolak login dengan pesan umum jika email atau password salah tanpa mengungkap bagian kredensial yang salah.

### FR-AUTH-009
Sistem harus menyediakan logout dan mengakhiri sesi aktif.

### FR-AUTH-010
Sistem harus menyediakan alur lupa password dan reset password dengan token sekali pakai yang memiliki masa berlaku.

### FR-AUTH-011
Admin Pemerintah, Petugas Lapangan, dan Supervisor tidak boleh melakukan registrasi publik.

### FR-AUTH-012
Akun internal harus dibuat atau diaktifkan oleh pihak yang memiliki kewenangan administrasi.

### FR-AUTH-013
Sistem harus membatasi akses halaman dan aksi berdasarkan role pengguna.

### FR-AUTH-014
Sistem harus menolak request server-side jika role pengguna tidak memiliki izin meskipun UI dimanipulasi.

### FR-AUTH-015
Masyarakat harus dapat melihat dan memperbarui data profil yang diizinkan.

## 3. Landing Page dan Navigasi

### FR-NAV-001
Sistem harus menyediakan landing page publik yang menjelaskan fungsi SIPFAS.

### FR-NAV-002
Landing page harus menyediakan tombol "Buat Laporan" dan "Cek Laporan".

### FR-NAV-003
Sistem harus menampilkan kategori fasilitas yang dapat dilaporkan.

### FR-NAV-004
Sistem harus menampilkan penjelasan singkat alur pelaporan.

### FR-NAV-005
Menu yang tampil setelah login harus mengikuti role pengguna.

### FR-NAV-006
Masyarakat harus memiliki menu Beranda, Buat Laporan, Laporan Saya, Peta Laporan, Notifikasi, dan Profil.

### FR-NAV-007
Admin harus memiliki menu Dashboard, Laporan Masuk, Semua Laporan, Peta, Penugasan, Laporan Terlambat, Master Data, Rekap, dan Notifikasi.

### FR-NAV-008
Petugas harus memiliki menu Dashboard, Tugas Saya, Peta Tugas, Riwayat Tugas, Notifikasi, dan Profil.

### FR-NAV-009
Supervisor harus memiliki menu Dashboard, Semua Laporan, Prioritas Tinggi, Terlambat, Eskalasi, Verifikasi Hasil, Kinerja Petugas, Rekap, dan Notifikasi.

## 4. Pembuatan Laporan

### FR-REP-001
Masyarakat yang login harus dapat membuat laporan kerusakan fasilitas umum.

### FR-REP-002
Form laporan harus meminta kategori, minimal satu foto, lokasi, dan deskripsi.

### FR-REP-003
Sistem harus menyediakan kategori jalan berlubang, jalan retak, jalan amblas, drainase tersumbat, drainase rusak, genangan, trotoar rusak, jembatan rusak, lampu jalan rusak, rambu rusak, halte rusak, taman rusak, bangku taman rusak, tempat sampah umum rusak, dan fasilitas lainnya.

### FR-REP-004
Admin harus dapat menambah, mengubah status aktif, mengubah nama, atau menonaktifkan kategori tanpa menghapus histori laporan lama.

### FR-REP-005
Masyarakat harus dapat mengambil foto melalui kamera perangkat jika browser mendukung.

### FR-REP-006
Masyarakat harus dapat memilih foto dari penyimpanan perangkat.

### FR-REP-007
Sistem harus menerima 1 sampai 5 foto untuk laporan awal.

### FR-REP-008
Sistem harus menampilkan preview foto sebelum laporan dikirim.

### FR-REP-009
Masyarakat harus dapat menghapus foto dari draft sebelum submit.

### FR-REP-010
Sistem harus memvalidasi tipe, ukuran, dan isi dasar file sebelum menyimpannya.

### FR-REP-011
Masyarakat harus dapat menggunakan lokasi perangkat setelah memberikan izin.

### FR-REP-012
Sistem harus menyimpan latitude dan longitude dari lokasi yang dipilih.

### FR-REP-013
Sistem harus menampilkan marker lokasi pada peta sebelum submit.

### FR-REP-014
Masyarakat harus dapat memindahkan marker jika posisi GPS kurang akurat.

### FR-REP-015
Masyarakat harus dapat mengisi alamat atau patokan lokasi tambahan.

### FR-REP-016
Deskripsi laporan harus memiliki panjang minimal 10 dan maksimal 500 karakter.

### FR-REP-017
Sistem harus menyediakan halaman review sebelum laporan dikirim.

### FR-REP-018
Sistem harus menolak submit jika data wajib belum valid.

### FR-REP-019
Setelah submit berhasil, sistem harus membuat nomor laporan unik.

### FR-REP-020
Format nomor laporan harus mengikuti pola LP-YYYY-XXXXXX atau format konfigurasi setara yang unik.

### FR-REP-021
Sistem harus mencatat waktu pembuatan laporan menggunakan waktu server.

### FR-REP-022
Status awal laporan harus "Menunggu Verifikasi".

### FR-REP-023
Laporan yang sudah dikirim tidak boleh dihapus oleh Masyarakat.

### FR-REP-024
Masyarakat hanya boleh mengubah informasi tertentu sebelum laporan diverifikasi, sesuai aturan bisnis.

## 5. Laporan Saya dan Detail Laporan

### FR-MYREP-001
Masyarakat harus dapat melihat daftar laporan yang dibuat oleh akunnya sendiri.

### FR-MYREP-002
Setiap card laporan harus menampilkan nomor laporan, kategori, thumbnail, alamat singkat, tanggal, status, dan prioritas jika tersedia.

### FR-MYREP-003
Masyarakat harus dapat memfilter laporan berdasarkan Semua, Aktif, Selesai, Terlambat, dan Ditolak.

### FR-MYREP-004
Masyarakat harus dapat mengurutkan laporan berdasarkan terbaru dan terlama.

### FR-MYREP-005
Halaman detail harus menampilkan nomor, kategori, deskripsi, foto, lokasi, alamat, waktu laporan, prioritas, instansi, petugas, status, target, waktu pembaruan, timeline, dan dokumentasi hasil yang diizinkan.

### FR-MYREP-006
Masyarakat tidak boleh melihat data internal petugas atau data pribadi pengguna lain yang tidak diperlukan.

## 6. Timeline dan Audit Aktivitas Laporan

### FR-TIM-001
Sistem harus membuat timeline untuk setiap laporan.

### FR-TIM-002
Timeline harus mencatat waktu, jenis aktivitas, aktor, dan catatan yang relevan.

### FR-TIM-003
Timeline harus mencatat pembuatan, verifikasi, perubahan kategori, routing, prioritas, assignment, mulai pemeriksaan, mulai penanganan, upload hasil, verifikasi hasil, eskalasi, pembukaan kembali, dan penyelesaian.

### FR-TIM-004
Masyarakat tidak boleh menghapus atau mengubah timeline.

### FR-TIM-005
Perubahan sensitif oleh Admin atau Supervisor harus tetap memiliki histori nilai sebelumnya dan nilai sesudahnya pada audit log internal.

## 7. Verifikasi Admin

### FR-VER-001
Admin harus dapat melihat antrean laporan berstatus Menunggu Verifikasi.

### FR-VER-002
Admin harus dapat membuka detail laporan dan memeriksa foto, lokasi, kategori, deskripsi, potensi duplikat, serta kewenangan instansi.

### FR-VER-003
Admin harus dapat memverifikasi laporan yang valid.

### FR-VER-004
Admin harus dapat meminta informasi tambahan kepada pelapor.

### FR-VER-005
Admin harus dapat mengubah kategori jika kategori awal tidak tepat.

### FR-VER-006
Admin harus dapat menolak laporan.

### FR-VER-007
Penolakan harus mewajibkan alasan.

### FR-VER-008
Alasan penolakan harus tersimpan dan dapat dilihat Masyarakat pada detail laporan.

### FR-VER-009
Sistem harus mencatat waktu verifikasi dan Admin yang melakukan tindakan.

## 8. Routing Instansi dan Bidang

### FR-ROU-001
Admin harus dapat menentukan instansi penanggung jawab.

### FR-ROU-002
Admin harus dapat menentukan bidang atau unit di dalam instansi.

### FR-ROU-003
Master data instansi harus dapat memuat Dinas PUPR, Dinas Perhubungan, Dinas Lingkungan Hidup, BPBD, dan unit lain yang dikonfigurasi.

### FR-ROU-004
Sistem harus mendukung mapping kategori ke rekomendasi instansi.

### FR-ROU-005
Rekomendasi sistem tidak boleh menghilangkan keputusan akhir Admin.

### FR-ROU-006
Jika laporan berada di luar kewenangan, Admin harus dapat mengubah status menjadi Dialihkan dan mencatat instansi tujuan atau alasan.

### FR-ROU-007
Masyarakat harus dapat melihat bahwa laporan dialihkan beserta alasan yang aman untuk ditampilkan.

## 9. Prioritas dan SLA

### FR-SLA-001
Admin harus dapat menetapkan prioritas Darurat, Tinggi, Sedang, atau Rendah.

### FR-SLA-002
Supervisor harus dapat mengubah prioritas dengan alasan.

### FR-SLA-003
Sistem harus menyimpan target response dan target completion untuk setiap laporan yang relevan.

### FR-SLA-004
Baseline SLA harus dapat dikonfigurasi tanpa mengubah source code.

### FR-SLA-005
Baseline awal dapat menggunakan Darurat 4 jam untuk respons, Tinggi 1 hari respons dan 3 hari penyelesaian sederhana, Sedang 3 hari respons dan 7 hari penyelesaian, Rendah 5 hari respons dan 14 hari penyelesaian.

### FR-SLA-006
Sistem harus menghitung apakah target response terlewati.

### FR-SLA-007
Sistem harus menghitung apakah target completion terlewati.

### FR-SLA-008
Laporan yang melewati target completion dan belum selesai harus memiliki flag overdue.

### FR-SLA-009
Sistem harus menampilkan durasi keterlambatan secara konsisten berdasarkan waktu server.

## 10. Penugasan Petugas

### FR-ASG-001
Admin harus dapat menugaskan satu petugas atau tim ke laporan yang telah diverifikasi.

### FR-ASG-002
Assignment harus menyimpan petugas/tim, waktu penugasan, target, dan catatan.

### FR-ASG-003
Sistem harus mencegah assignment kepada akun petugas yang tidak aktif.

### FR-ASG-004
Petugas harus melihat tugas baru pada dashboard setelah assignment berhasil.

### FR-ASG-005
Perubahan petugas harus tercatat pada timeline dan audit log.

### FR-ASG-006
Supervisor harus dapat mengganti petugas pada kondisi eskalasi.

## 11. Tugas dan Pekerjaan Petugas

### FR-FLD-001
Petugas hanya boleh melihat tugas yang menjadi tanggung jawabnya atau timnya.

### FR-FLD-002
Detail tugas harus menampilkan data yang dibutuhkan untuk bekerja, termasuk foto awal, kategori, deskripsi, peta, prioritas, target, dan catatan Admin.

### FR-FLD-003
Petugas harus dapat mengubah status menjadi Pemeriksaan Lapangan.

### FR-FLD-004
Petugas harus dapat mengubah status menjadi Sedang Ditangani setelah pemeriksaan.

### FR-FLD-005
Petugas harus dapat mengunggah foto sebelum pekerjaan jika diperlukan.

### FR-FLD-006
Petugas harus dapat mengunggah foto proses pekerjaan.

### FR-FLD-007
Petugas harus mengunggah minimal satu foto hasil setelah pekerjaan.

### FR-FLD-008
Petugas harus mengisi catatan hasil pekerjaan.

### FR-FLD-009
Sistem harus mencatat waktu server saat petugas memulai dan mengirim hasil.

### FR-FLD-010
Petugas tidak boleh menetapkan status akhir Selesai.

### FR-FLD-011
Setelah hasil dikirim, status harus menjadi Menunggu Verifikasi Hasil.

## 12. Verifikasi Hasil

### FR-RES-001
Supervisor harus dapat melihat antrean pekerjaan yang menunggu verifikasi hasil.

### FR-RES-002
Admin dapat diberi akses verifikasi hasil hanya jika kebijakan organisasi mengizinkan.

### FR-RES-003
Halaman verifikasi hasil harus menampilkan foto awal, foto sebelum, foto proses jika ada, foto sesudah, catatan petugas, lokasi, dan timeline.

### FR-RES-004
Supervisor harus dapat menyetujui hasil.

### FR-RES-005
Jika hasil disetujui, sistem harus mencatat completed_at dan mengubah status menjadi Selesai.

### FR-RES-006
Supervisor harus dapat menolak hasil atau meminta perbaikan.

### FR-RES-007
Penolakan hasil harus mewajibkan alasan.

### FR-RES-008
Jika hasil ditolak, status harus menjadi Perlu Perbaikan atau status setara yang dikonfigurasi.

### FR-RES-009
Petugas harus melihat alasan penolakan pada tugasnya.

## 13. Konfirmasi Masyarakat dan Pembukaan Kembali

### FR-CFM-001
Setelah laporan selesai, Masyarakat harus dapat melihat dokumentasi hasil yang aman untuk ditampilkan.

### FR-CFM-002
Masyarakat harus dapat memilih "Masalah Sudah Selesai".

### FR-CFM-003
Masyarakat harus dapat memilih "Masalah Belum Selesai".

### FR-CFM-004
Jika memilih Belum Selesai, sistem harus mewajibkan alasan.

### FR-CFM-005
Masyarakat dapat menambahkan foto baru sebagai bukti opsional.

### FR-CFM-006
Laporan dengan konfirmasi Belum Selesai harus masuk antrean evaluasi Supervisor.

### FR-CFM-007
Supervisor harus dapat membuka kembali laporan dengan alasan.

### FR-CFM-008
Laporan yang dibuka kembali harus dapat ditugaskan ulang.

## 14. Eskalasi dan Tindak Lanjut

### FR-ESC-001
Sistem harus menandai laporan yang melampaui SLA.

### FR-ESC-002
Admin harus melihat laporan overdue pada dashboard atau daftar khusus.

### FR-ESC-003
Supervisor harus memiliki halaman Perlu Eskalasi.

### FR-ESC-004
Supervisor harus dapat menaikkan prioritas.

### FR-ESC-005
Supervisor harus dapat mengganti petugas.

### FR-ESC-006
Supervisor harus dapat mengubah target dengan alasan yang tercatat.

### FR-ESC-007
Supervisor harus dapat menambahkan instruksi eskalasi.

### FR-FUP-001
Masyarakat harus dapat mengajukan tindak lanjut terhadap laporan yang memenuhi kondisi.

### FR-FUP-002
Alasan tindak lanjut harus dapat berupa belum ditangani, kerusakan memburuk, berbahaya, mengganggu lalu lintas, mengakibatkan banjir, atau lainnya.

### FR-FUP-003
Sistem harus menerapkan cooldown tindak lanjut, default 24 jam, yang dapat dikonfigurasi.

### FR-FUP-004
Tindak lanjut harus terlihat oleh Admin dan Supervisor.

## 15. Deteksi dan Merge Duplikat

### FR-DUP-001
Sistem harus dapat membuat kandidat duplikat berdasarkan kategori, jarak, dan rentang waktu.

### FR-DUP-002
Radius awal kandidat duplikat dapat menggunakan 50 meter dan harus dapat dikonfigurasi.

### FR-DUP-003
Admin harus dapat memilih Merge atau Ignore.

### FR-DUP-004
Merge tidak boleh menghapus identitas pelapor atau histori laporan sumber.

### FR-DUP-005
Sistem harus menetapkan satu laporan utama dan mereferensikan laporan yang digabungkan.

## 16. Peta

### FR-MAP-001
Sistem harus menampilkan marker laporan pada peta sesuai hak akses pengguna.

### FR-MAP-002
Admin dan Supervisor harus dapat memfilter marker berdasarkan kategori, prioritas, status, tanggal, instansi, dan wilayah.

### FR-MAP-003
Petugas hanya boleh melihat lokasi tugas yang diizinkan.

### FR-MAP-004
Marker harus menampilkan ringkasan aman berupa nomor, kategori, status, dan tanggal.

### FR-MAP-005
Klik marker harus membuka detail sesuai permission pengguna.

### FR-MAP-006
Lokasi publik, jika disediakan, tidak boleh mengungkap data pribadi pelapor.

## 17. Notifikasi Internal Website

### FR-NOT-001
Sistem harus menyediakan notifikasi internal website.

### FR-NOT-002
Sistem tidak memerlukan WhatsApp atau SMS pada scope awal.

### FR-NOT-003
Notifikasi harus memiliki status read/unread.

### FR-NOT-004
UI harus menampilkan badge jumlah notifikasi belum dibaca.

### FR-NOT-005
Masyarakat harus menerima notifikasi internal untuk perubahan penting pada laporannya.

### FR-NOT-006
Admin harus menerima notifikasi untuk laporan baru, tindak lanjut, overdue, dan hasil pekerjaan baru.

### FR-NOT-007
Petugas harus menerima notifikasi untuk tugas baru, perubahan prioritas, perubahan target, dan penolakan hasil.

### FR-NOT-008
Supervisor harus menerima notifikasi untuk overdue, eskalasi, hasil menunggu verifikasi, dan konfirmasi Belum Selesai.

### FR-NOT-009
Pengguna harus dapat menandai satu atau seluruh notifikasi sebagai dibaca.

## 18. Dashboard

### FR-DSH-001
Dashboard Masyarakat harus menampilkan total laporan, aktif, sedang ditangani, terlambat, selesai, notifikasi, dan riwayat terbaru.

### FR-DSH-002
Dashboard Admin harus menampilkan total, laporan hari ini, menunggu verifikasi, sedang ditangani, selesai, terlambat, ditolak, dan dialihkan.

### FR-DSH-003
Dashboard Admin harus menampilkan grafik laporan bulanan, kategori terbanyak, wilayah terbanyak, distribusi status, dan laporan terbaru.

### FR-DSH-004
Dashboard Petugas harus menampilkan tugas baru, tugas hari ini, sedang ditangani, prioritas tinggi, terlambat, dan selesai.

### FR-DSH-005
Dashboard Supervisor harus menampilkan total aktif, prioritas tinggi, darurat, overdue, perlu eskalasi, SLA tepat waktu, response time, completion time, laporan dibuka kembali, dan kinerja petugas.

### FR-DSH-006
Semua angka dashboard harus mengikuti permission dan scope data role.

## 19. Search, Filter, Pagination

### FR-SRC-001
Admin harus dapat mencari laporan berdasarkan nomor laporan, nama pelapor, alamat, kategori, dan petugas.

### FR-SRC-002
Supervisor harus dapat mencari laporan berdasarkan nomor, status, instansi, wilayah, petugas, dan prioritas.

### FR-SRC-003
Filter harus mendukung tanggal, status, prioritas, kategori, instansi, bidang, petugas, wilayah, dan kondisi SLA.

### FR-SRC-004
Daftar data besar harus menggunakan pagination atau teknik paging setara.

### FR-SRC-005
Filter aktif harus dapat direset.

## 20. Rekap dan Export

### FR-EXP-001
Admin dan Supervisor harus dapat melihat rekap harian, mingguan, bulanan, dan tahunan.

### FR-EXP-002
Rekap harus mencakup total laporan, selesai, overdue, ditolak, dialihkan, rata-rata respons, rata-rata penyelesaian, kategori terbanyak, dan wilayah terbanyak.

### FR-EXP-003
Sistem harus mendukung export PDF.

### FR-EXP-004
Sistem harus mendukung export XLSX.

### FR-EXP-005
Export harus mengikuti filter yang aktif.

### FR-EXP-006
Export tidak boleh memasukkan data pribadi yang tidak diperlukan untuk tujuan laporan.

## 21. Rating

### FR-RAT-001
Masyarakat harus dapat memberikan rating 1 sampai 5 setelah laporan selesai.

### FR-RAT-002
Masyarakat dapat menambahkan komentar.

### FR-RAT-003
Satu laporan hanya dapat diberi satu rating final oleh pelapor utama, kecuali kebijakan mengizinkan revisi terkontrol.

### FR-RAT-004
Supervisor harus dapat melihat agregasi rating tanpa mengekspos data pribadi yang tidak diperlukan.

### FR-RAT-005
Rating, komentar anonim, dan foto hasil perbaikan opsional yang mendapat persetujuan publik harus langsung tampil pada landing page setelah dikirim. Admin tetap dapat meninjau feedback setelah tayang, menyembunyikannya dari landing page, atau menampilkannya kembali. Tanpa persetujuan publik, konten individual tidak ditampilkan.

### FR-RAT-006
Pelapor dapat mengunggah satu foto kondisi setelah perbaikan saat memberikan rating. Foto bersifat opsional, terkait dengan sesi tracking pelapor, dan hanya dapat tampil apabila pelapor menyetujui publikasi.

## 22. Master Data

### FR-MST-001
Admin yang berwenang harus dapat mengelola master kategori.

### FR-MST-002
Admin yang berwenang harus dapat mengelola master instansi dan bidang.

### FR-MST-003
Admin yang berwenang harus dapat mengelola status aktif petugas.

### FR-MST-004
Perubahan master data tidak boleh menghapus hubungan histori dari laporan lama.

### FR-MST-005
Perubahan master data sensitif harus tercatat pada audit log.

## 23. Error Handling Fungsional

### FR-ERR-001
Jika upload gagal, sistem harus memberi pesan dan memungkinkan retry tanpa menghapus seluruh draft yang masih valid.

### FR-ERR-002
Jika lokasi gagal diperoleh, sistem harus menawarkan pemilihan titik manual.

### FR-ERR-003
Jika submit gagal karena server, sistem harus mencegah duplikasi laporan akibat klik berulang.

### FR-ERR-004
Jika session berakhir, sistem harus meminta login ulang dan tidak menjalankan aksi terlindungi tanpa autentikasi.

### FR-ERR-005
Error yang ditampilkan ke pengguna tidak boleh menampilkan stack trace, query database, secret, atau detail internal.

## 24. Status Utama

Status minimum yang harus didukung:

1. Menunggu Verifikasi
2. Terverifikasi
3. Dialihkan ke Instansi
4. Dijadwalkan
5. Pemeriksaan Lapangan
6. Sedang Ditangani
7. Menunggu Verifikasi Hasil
8. Selesai
9. Ditolak
10. Ditunda
11. Terlambat Ditangani
12. Perlu Eskalasi
13. Perlu Perbaikan
14. Menunggu Evaluasi
15. Dibuka Kembali

Perpindahan status harus dibatasi dengan state transition yang eksplisit. Role yang tidak berwenang tidak boleh melompati tahapan status.

## 25. Acceptance Gate FR

Implementasi FR dianggap selesai jika:

- Aksi dapat dilakukan oleh role yang benar.
- Aksi ditolak server untuk role yang salah.
- Validasi input bekerja pada frontend dan backend.
- Perubahan data tersimpan konsisten.
- Timeline/audit dibuat untuk aksi yang diwajibkan.
- Error state teruji.
- Minimal terdapat unit/integration test untuk business rule kritis.
- E2E test tersedia untuk flow utama Masyarakat → Admin → Petugas → Supervisor → Masyarakat.
