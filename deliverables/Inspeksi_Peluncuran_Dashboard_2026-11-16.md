# Inspeksi dashboard dan kesiapan peluncuran SIPFAS

Tanggal: 16 November 2026 (WIB).

## Keputusan

Kandidat dapat dilanjutkan ke UAT terkontrol. Belum dinyatakan siap rilis publik. Hasil di bawah berasal dari kode, pengujian otomatis, dan browser lokal; tidak membuktikan konfigurasi host produksi atau persetujuan operasional.

## Perbaikan

- Metrik petugas: jumlah belum diproses dan riwayat sekarang dihitung tersendiri, bukan menggunakan jumlah pekerjaan yang menunggu verifikasi hasil.
- Dashboard: tambahan laporan hari ini WIB, sedang ditangani, selesai, ditolak, dialihkan, darurat aktif, SLA tepat waktu dan rata-rata penyelesaian sesuai peran. Tersedia tren enam bulan, kategori terbanyak, distribusi status, dan lima laporan terbaru. Semua menggunakan scope server; tidak ada sampel SLA ditampilkan sebagai tanda kosong. Data diperbarui setiap 30 detik.
- Pemilihan endpoint dashboard menunggu sesi sehingga akun Supervisor/Petugas tidak lebih dahulu meminta endpoint Admin. Kegagalan ringkasan menyediakan tombol coba lagi.
- Notifikasi: broadcast hanya untuk pengelola yang memiliki scope laporan. Petugas tetap menerima notifikasi penugasannya. Daftar dan badge disaring lagi memakai izin laporan saat ini, termasuk untuk notifikasi lama. Riwayat notifikasi tidak dihapus. Tautan menunggu penyimpanan status dibaca dan menampilkan kegagalan yang dapat dicoba kembali.
- Rekap: kegagalan API tidak lagi ditampilkan sebagai statistik nol; rentang tanggal terbalik ditolak di UI. CSV tetap tersedia dan kini menyertakan periode serta statistik. PDF dan XLSX ditambahkan menggunakan data rekap terfilter yang sama, dengan loading, pencegahan ekspor bersamaan, dan penanganan kegagalan.
- Ekspor XLSX menggunakan sel teks untuk kategori dan angka untuk metrik; tes membaca ulang workbook untuk memastikan kategori tidak dieksekusi sebagai formula. PDF memiliki pembagian halaman dan nomor halaman.
- Judul halaman penugasan mengikuti peran. Worker peta internal menggunakan base URL aplikasi admin.
- Dependensi rentan diperbarui, termasuk Multer, parser HTTP, Zod dan dependensi transitif. Override UUID ExcelJS mempertahankan API CommonJS yang kompatibel. Override minimatch untuk parser lint diverifikasi dengan menjalankan lint. Tidak memakai `audit fix --force` atau menonaktifkan pemeriksaan keamanan.
- Tidak ada perubahan skema atau migrasi baru.

## Verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| Build seluruh workspace | Lulus; peringatan ukuran chunk peta/ekspor masih ada |
| Typecheck seluruh workspace | Lulus |
| Lint | Lulus; cakupan diperluas ke tes TSX |
| Unit dan regresi | 169 tes lulus |
| Integrasi HTTP dengan fixture terpisah | 94 request beserta assertion respons/audit lulus |
| Pemindaian secret/source | Lulus |
| Audit dependensi | 0 kerentanan pada pemeriksaan ini |
| Browser Admin | Seluruh menu sidebar dibuka; daftar, master, rekap, kapasitas, keamanan, audit, notifikasi, penilaian dapat dimuat; peta menampilkan 5 titik lokal |
| Browser Supervisor | Dashboard, prioritas tinggi, eskalasi, verifikasi hasil, kinerja dan audit dapat dimuat |
| Browser Petugas | Dashboard, tugas, peta, riwayat, notifikasi dan profil dapat dibuka; akun uji belum memiliki tugas aktif |
| Ekspor | PDF diunduh dan hasil render diperiksa; UI melaporkan XLSX berhasil, workbook diperiksa ulang melalui tes |

Pengujian alur perubahan laporan menggunakan fixture terpisah, bukan mengubah lima laporan yang sudah ada di database development. Browser pada data development menguji pemuatan dan navigasi; pengujian ini bukan UAT semua aksi pada perangkat nyata. Peta bergantung pada layanan tile eksternal.

## Yang masih diperlukan sebelum membuka layanan

1. Tetapkan cakupan/kategori pilot dan kapasitas mingguan setiap dinas memakai keputusan pengelola. Pada database lokal yang diperiksa, cakupan pilot dan kapasitas belum ditetapkan.
2. Lengkapi akun, petugas, scope, kompetensi dan MFA produksi dengan data yang disahkan. Akun development tidak dapat menjadi akun peluncuran.
3. Jalankan deployment kandidat pada server/domain target: HTTPS, origin/proxy, private media, izin database, image Linux/non-root dan pembatasan jaringan. Belum ada domain produksi yang diberikan untuk diuji dalam inspeksi ini.
4. Uji backup/restore, rollback, monitoring, kanal pemulihan tracking, dan beban dengan storage serta volume data target. Bukti pengujian lama perlu divalidasi terhadap kandidat saat ini.
5. Laksanakan UAT bersama Admin, Supervisor, Petugas dan pelapor: pengajuan, penolakan/informasi tambahan, routing lintas dinas, inspeksi, crew, tiga slot foto, perbaikan hasil, persetujuan, feedback, serta penolakan akses lintas scope. Uji kamera/GPS, unduh dan cetak pada perangkat nyata.
6. Isi delapan gate pada Keamanan & rilis berdasarkan bukti yang berlaku, PIC dan keputusan go/no-go. Register lokal masih kosong; tidak diisi otomatis sebagai tanda lulus.

Analitik wilayah terstruktur belum tersedia sebagai grafik dashboard: alamat bebas tidak dianggap sebagai kode wilayah resmi. Metrik respons tersedia pada Rekap; tampilan tambahan dashboard tidak menggantikan kebutuhan evaluasi SLA response yang lebih rinci. Pembacaan analitik/notifikasi masih memakai repository dalam proses tunggal; ukur pada volume pilot sebelum memperluas cakupan.

File utama: `apps/report-service/src/application/admin-report.service.ts`, `apps/api-gateway/src/admin-notification.controller.ts`, `apps/identity-service/src/admin-session.service.ts`, `apps/admin/src/features/dashboard/`, dan halaman rekap/notifikasi internal.
