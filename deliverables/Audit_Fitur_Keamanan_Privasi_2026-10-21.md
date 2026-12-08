# Audit fitur, keamanan, dan privasi SIPFAS

Tanggal: 21 Oktober 2026 (WIB).

**Pembaruan 22 Oktober 2026:** hasil lanjutan PostgreSQL, HTTPS, MFA, backup terenkripsi, dan 152 tes tersedia di [laporan verifikasi lanjutan](Verifikasi_Lanjutan_SIPFAS_2026-10-21.md). Keterbatasan di bawah merupakan keadaan saat audit awal; lihat laporan lanjutan untuk status terbaru dan hambatan build Docker API.

Audit dilakukan terhadap kode dan runtime pengujian lokal. Data pengujian bersifat sintetis dan menggunakan adapter memori. Perubahan lokal pengguna yang sudah ada dipertahankan. Tidak ada deployment, perubahan database operasional, atau penghapusan fitur aktif.

## Hasil pengujian

| Pemeriksaan | Hasil dan cakupan |
| --- | --- |
| Unit/regresi seluruh workspace | 139 tes lulus setelah patch awal; pengujian ulang media dan gateway setelah penambahan regresi lifecycle menghasilkan total cakupan 142 tes lulus (10 identity, 10 media, 5 notification, 60 report, 6 tracking, 40 gateway, 2 admin, 9 web). |
| Build dan typecheck | Seluruh workspace lulus. Backend media/gateway dibangun dan diperiksa ulang setelah perubahan terakhir. |
| Pemeriksaan kode tak terpakai | TypeScript `noUnusedLocals` dan `noUnusedParameters` pada kedua frontend lulus setelah pembersihan. |
| HTTP lintas aktor | 92 request lulus, termasuk assertion isi respons, audit, session, dan privasi. |
| Beban baca lokal | 600 request, concurrency 12, 0 gagal; p50 33 ms, p95 41 ms, p99 46 ms, sekitar 351 request/detik. Hasil ini untuk adapter memori, bukan kapasitas produksi/PostgreSQL. |
| Dependency | Vite diperbarui dari 7.3.6 ke 7.3.7. `npm audit` terakhir: 0 kerentanan terlapor. |
| Pemindaian secret | `npm run security:scan` lulus untuk 346 file sumber sebelum laporan ini ditambahkan. Pemindaian berbasis pola, bukan bukti bahwa seluruh bentuk secret pasti terdeteksi. |
| Browser internal | Pemuatan 12 menu Admin, 12 menu Supervisor, dan 6 menu Petugas; judul halaman muncul tanpa alert error pada pemeriksaan tersebut. Login/logout ketiga aktor lulus. Dataset browser kosong; ini bukan pengujian semua tombol dan perubahan data pada setiap halaman. |
| Browser publik | Landing page, validasi data wajib, pengisian data sintetis, kategori, dan perpindahan ke langkah foto diperiksa. Pengunggahan melalui pemilih file browser gagal pada alat otomatisasi sehingga alur UI publik sampai submit belum diverifikasi penuh. Upload dan submit melalui HTTP lulus. |
| PostgreSQL/PostGIS nyata | BELUM LULUS/TERVERIFIKASI: koneksi database uji ditolak pada `127.0.0.1:55432`; Docker engine tidak aktif. Tidak ada database produksi yang diubah. |
| Lint | Proyek belum memiliki perintah lint. Typecheck dan pemeriksaan unused tidak menggantikan seluruh aturan lint. |

Kegagalan awal Vitest/Vite berupa `EPERM` berasal dari sandbox Windows. Eksekusi ulang dengan izin yang sesuai berhasil; kegagalan tersebut tidak dianggap sebagai bug aplikasi.

## Temuan dan perbaikan

Severity di bawah adalah penilaian audit lokal, bukan skor CVSS formal. Seluruh baris telah mendapat patch; keterbatasan verifikasi database tetap berlaku.

| Temuan sebelum patch | Dampak | Perbaikan |
| --- | --- | --- |
| Vite 7.3.6 mempunyai tiga advisori injection, tingkat tertinggi high | Risiko command/argument injection pada tooling development, terutama Windows; bukan bukti SQL injection pada API produksi | Perbarui Vite ke 7.3.7 beserta lockfile; audit dependency terakhir bersih. |
| Pemeriksaan origin tidak mencakup mutation tracking publik dan menggunakan pola path case-sensitive | Perlindungan CSRF pada sesi tracking tidak konsisten; variasi kapitalisasi route internal dapat melewati middleware | Cakup `/public/tracking` dan variasi kapitalisasi; tes menolak origin asing pada session, feedback, follow-up, dan logout. |
| Gate intake hanya membaca `SIPFAS_ENVIRONMENT` | Deployment dengan `NODE_ENV=production` saja dapat menerima laporan tanpa gate rilis yang diwajibkan | Gunakan fallback environment yang konsisten; tambahkan tes produksi melalui `NODE_ENV`. |
| Pemrosesan gambar memakai spread byte berukuran besar sebagai argumen fungsi | Foto di bawah batas 5 MB tetap dapat memicu `RangeError` dan gagal diunggah | Salin byte tanpa spread argumen besar; regresi JPEG 500 KB lulus dan upload PNG HTTP tetap lulus. |
| Parser metadata mengembalikan file asli ketika struktur metadata rusak | Metadata sensitif yang hendak dihapus berpotensi tetap tersimpan | Tolak struktur metadata rusak, buang trailing data PNG setelah IEND, dan sesuaikan flag metadata WebP setelah penghapusan. Regresi malformed JPEG lulus. Ini belum merupakan decoder/antivirus lengkap. |
| Foto pekerjaan tidak diikat ke laporan setelah disimpan dalam workflow | Pembersihan unggahan sementara setelah 24 jam dapat menghapus bukti pekerjaan | Ikat foto setelah mutation legacy maupun dynamic berhasil. Regresi kedua jalur memastikan bukti tetap tersedia setelah 25 jam. Query cleanup PostgreSQL juga mengecualikan referensi submission dan snapshot workstream, termasuk data lama; SQL ini belum diuji pada PostgreSQL nyata di sesi ini. |
| Pembacaan internal dan pemeriksaan kepemilikan belum memblokir media yang dihapus/dikarantina | File yang diblokir masih berpotensi dibaca internal atau dipakai sebagai bukti | Terapkan pemeriksaan status pada `read` dan `owns`; tes deleted/quarantined lulus. |
| Controller mengasumsikan query selalu string tunggal | Parameter berulang atau berbentuk object dapat menyebabkan coercion tidak konsisten/500; bukan bukti eksekusi operator database | Middleware menolak parameter non-scalar dan bracket query dengan 422; HTTP menguji parameter berulang dan pola operator. |
| Upload internal belum memiliki pembatas percobaan | Akun petugas dapat membanjiri penyimpanan dengan unggahan | Batasi 30 percobaan per akun dalam 10 menit sebelum alokasi storage; tes request ke-31 ditolak. Respons upload juga dibatasi ke `mediaId`. |
| Limiter follow-up menduplikasi implementasi dan map-nya tidak dibatasi | Bucket sesi yang terus bertambah dapat menambah penggunaan memori | Gunakan limiter bersama yang membatasi jumlah bucket, dengan batas percobaan yang sama. |
| Foto tracking menggunakan cache privat 60 detik | Browser dapat memakai kembali respons dari cache tanpa memeriksa sesi selama masa cache | Ubah pembacaan dan unduhan foto tracking menjadi `Cache-Control: no-store`. |

Rujukan dependency: [advisori resmi launch-editor](https://github.com/vitejs/launch-editor/security/advisories/GHSA-587h-7wmj-h5pm). Daftar tiga advisori dan rentang versi sebelum patch tercatat pada hasil `npm audit` lokal.

## Injection dan privasi per aktor

| Aktor | Kontrol yang diperiksa dan bukti |
| --- | --- |
| Masyarakat/pelapor | Tracking dibatasi sesi satu laporan; akses foto laporan lain ditolak 404 dalam tes HTTP; akses tanpa sesi ditolak; respons tracking/testimoni diperiksa agar tidak memuat email pelapor dan catatan eskalasi internal. Publikasi feedback memerlukan consent dan moderasi. Pemulihan hanya melalui kontak tanpa verifikasi dinonaktifkan pada produksi/staging dalam implementasi yang diperiksa. |
| Admin Pemerintah | Autentikasi server, scope instansi/global, master data, profil, audit, register keamanan, dan pencabutan sesi diperiksa melalui kode/tes. Logout membatalkan sesi; profile mutation menolak field role tambahan. Data kontak yang memang dibutuhkan Admin tetap tersedia sesuai fitur. |
| Supervisor | Scope dan pembatasan role diperiksa melalui suite workflow/authorization. HTTP membuktikan Supervisor tidak dapat mengubah master data, menaikkan kapasitas khusus tanpa kewenangan, atau melihat daftar sesi global. Persetujuan hasil tetap melalui Supervisor. |
| Petugas Lapangan | Penugasan/ownership berasal dari server. HTTP menolak detail tugas sebelum ditugaskan dan menolak verifikasi Admin oleh Petugas. Bukti media diperiksa pemilik dan fase; Petugas tidak mendapat kewenangan menetapkan selesai tanpa review. Enam menu Petugas dimuat di browser. |

Review query menemukan penggunaan parameter binding pada jalur SQL yang diperiksa. Tidak ditemukan konkatenasi input request menjadi SQL executable pada jalur tersebut. Payload SQL, HTML/XSS, template, dan traversal pada pencarian diuji melalui HTTP sebagai teks; tidak memberikan data tambahan atau error server. Database uji yang tidak tersedia berarti SQL injection pada engine PostgreSQL nyata belum diuji dinamis.

Render teks pengguna menggunakan React escaping. Popup peta memiliki fungsi escape HTML. Storage memakai object key buatan server dan validasi containment path. Review ini tidak menggantikan pengujian eksploitasi seluruh browser/format file.

## Pembersihan kode

- Hapus komponen `ReportPage` lama yang tidak dipanggil; aplikasi tetap memakai `ReportPageV2`.
- Hapus helper tanggal/peta dan konstanta langkah yang hanya terkait form lama, serta import tak terpakai.
- Hapus state dinas/bidang yang tidak dipakai pada komponen aksi Admin; routing aktif tetap melalui form multi-instansi.
- Hapus alias tipe peta dan komentar pengecualian lint yang tidak lagi relevan.
- Gabungkan limiter follow-up ke implementasi bersama.

Tidak menghapus baseline `dist/`, dokumen pengguna, aset yang masih direferensikan, endpoint, atau fitur aktif.

## File utama

- `apps/media-service/src/application/media-validation.service.ts`: metadata, status media, retensi bukti, perlindungan cleanup.
- `apps/api-gateway/src/internal-origin.middleware.ts`, `query-validation.middleware.ts`, `main.ts`: origin dan parameter query.
- `apps/api-gateway/src/workflow-directory.ts`: gate produksi.
- Controller media, tracking, workflow, dan dynamic assignment: rate limit, retensi, minimal DTO, cache.
- Tes media, production intake, origin, query validation, dan lifecycle controller; `scripts/verify-admin-http.mjs`: regresi dan pengujian lintas aktor.
- `apps/web/src/App.tsx` dan beberapa komponen frontend: hanya pembersihan kode tak terpakai.
- `package.json` dan `package-lock.json`: patch Vite.

Tidak menambah migration schema. Tidak menjalankan migrasi terhadap database operasional.

## Batas yang masih harus diverifikasi sebelum produksi

1. Jalankan tes PostgreSQL/PostGIS dan HTTP dengan persistence, terutama query cleanup bukti lama, konkurensi, restart, dan migrasi. Database uji saat audit tidak tersedia.
2. Selesaikan E2E browser publik dari upload hingga submit, render tile/WebGL peta, izin kamera/GPS, preview/print/download, serta uji mobile. Alur browser penuh belum lulus pada sesi ini.
3. Verifikasi deployment nyata: HTTPS, header proxy/CSP, ACL/enkripsi storage dan backup, hak minimum akun database, log, dan restore. Build lokal tidak membuktikan konfigurasi host produksi.
4. Baseline meminta MFA untuk akun privileged; alur login yang diperiksa masih email/password. Integrasi MFA/identity provider belum dibangun dalam audit ini. Idle timeout sesi juga belum dibuktikan; sesi internal saat ini memiliki expiry absolut 8 jam.
5. Validasi gambar tetap parser dasar dan stripping metadata, belum decode/re-encode penuh atau pemindaian malware. Penghapusan metadata bukan anonimisasi wajah, plat nomor, atau informasi yang terlihat di foto.
6. Limiter masih per proses. Arsitektur produksi saat ini membatasi API ke satu writer; deployment multi-instance memerlukan pembatas terpusat. Endpoint berat selain upload/login perlu diuji abuse lebih luas.
7. Dokumen FR awal menyebut registrasi Masyarakat dan export PDF/XLSX; baseline implementasi memakai pelaporan anonim/tiket dan export CSV. Ini dicatat sebagai perbedaan scope, tidak diubah menjadi fitur baru atau dihapus pada audit.

Hasil audit menunjukkan perbaikan dan pengujian yang disebut di atas. Hasil ini tidak menyatakan semua fitur telah diuji menyeluruh atau menjamin situs kebal terhadap seluruh serangan.
