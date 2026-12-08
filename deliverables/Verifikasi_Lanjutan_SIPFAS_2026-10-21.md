# Verifikasi lanjutan SIPFAS

Pelaksanaan: 21–22 Oktober 2026, WIB. Lanjutan dari `Audit_Fitur_Keamanan_Privasi_2026-10-21.md`.

## Kesimpulan

Perbaikan dan verifikasi aplikasi lokal sudah dilakukan dengan data sintetis, termasuk PostgreSQL/PostGIS nyata, HTTPS, MFA, pembatasan akses lintas aktor, serta backup terenkripsi dan restore. Tidak ada fitur aktif yang sengaja dihapus. Pembersihan terbatas pada import, variabel, dan implementasi lama yang digantikan oleh implementasi yang diuji.

**Belum siap dinyatakan rilis produksi.** Image API belum selesai dibangun karena filesystem WSL menjadi read-only saat build; pada pemeriksaan berikutnya drive C: hanya memiliki sekitar 144 MB ruang kosong. Domain/server publik, sertifikat publik, persetujuan UAT petugas, serta bukti enkripsi disk/database/media di server produksi belum tersedia. Gate rilis tetap belum disetujui dan intake produksi tetap tertutup. Tidak ada persetujuan manusia yang dibuat secara otomatis.

Laporan ini mencatat hasil yang benar-benar dijalankan. Hasil lulus sebelum gangguan WSL tetap menjadi bukti pengujian saat itu, bukan jaminan bahwa layanan lokal masih tersedia setelah gangguan.

## Hasil pemeriksaan

| Pemeriksaan | Hasil |
| --- | --- |
| Unit/regresi | 152 tes lulus: identity 12, media 10, notification 5, report 60, tracking 6, gateway 41, admin 2, web 16. Seluruh workspace sebelumnya lulus 151 tes; suite web diulang setelah penambahan satu tes cetak dan lulus 16 tes. |
| Lint | `npm run lint` lulus; ESLint ditambahkan dan dipasang pada CI. |
| Build/typecheck | `npm run typecheck` lulus untuk seluruh workspace. Build frontend publik diulang setelah perubahan label aksesibilitas dan lulus. |
| Dependency | `npm audit`: 0 advisori terlapor pada dependency yang terpasang saat pemeriksaan. Ini tidak menjamin bebas kerentanan yang belum dilaporkan. |
| PostgreSQL/PostGIS | Migrasi, persistensi setelah restart workflow, CAS/concurrency, audit, dan pembatasan single writer lulus pada database uji terisolasi. |
| Keamanan PostgreSQL | Role runtime tanpa superuser/createdb/createrole/replication, replay MFA serentak dan lintas restart, pencabutan session, retensi foto, serta pembersihan orphan lulus. Secret TOTP tidak masuk ke data session. |
| HTTP lintas aktor | 94 request lulus beserta assertion respons dan audit, termasuk baca/unduh foto privat dengan pemeriksaan signature, MIME, attachment, dan no-store. |
| Beban baca PostgreSQL | 600 request, concurrency 12, 0 gagal; p50 113 ms, p95 356 ms, p99 1.454 ms, sekitar 68 request/detik. Build Docker berjalan bersamaan. Ini pengukuran lokal, bukan kapasitas produksi. |
| HTTPS lokal | Header keamanan, frontend, katalog publik, isolasi endpoint privat, dan otorisasi anonim lulus. Validasi sertifikat tetap aktif; CA uji dipercaya hanya pada proses pemeriksa melalui `NODE_EXTRA_CA_CERTS`. |
| Autentikasi produksi melalui HTTPS | 18 request lulus: MFA wajib, replay ditolak, cookie Secure/HttpOnly, pemeriksaan origin/CSRF, batas role, pencabutan logout, serta intake tertutup. |
| Backup/restore | 3 file dienkripsi AES-256-GCM. Restore ke database terisolasi memverifikasi jumlah record dan checksum media. Fixture berisi 1 laporan, 1 media, 2 operations records, 2 audit operations, 1 dynamic assignment state, dan 1 outbox. Restore terukur sekitar 3,1 detik untuk fixture kecil ini. |
| Backup rusak | Kunci salah, ciphertext dimodifikasi, dan path traversal ditolak sebelum penulisan database; salinan plaintext sementara dibersihkan. |
| Browser | Alur publik dengan foto sintetis, lokasi manual/peta, submit, dan tampilan foto privat dijalankan. Menemukan bug submit terlalu dini yang diperbaiki dan diberi tes regresi. UI login MFA Admin berhasil mencapai dashboard. Tampilan publik juga diperiksa pada lebar 390 px. Pemeriksaan menu ketiga aktor dari audit awal tetap berlaku sesuai batas cakupannya. |
| Geolokasi/cetak | Lima skenario hook geolokasi dan callback cetak dengan escaping HTML lulus dalam tes. GPS perangkat, kamera, dialog cetak OS, dan hasil cetak fisik belum diuji. Download biner diuji melalui HTTP; penyimpanan download melalui dialog browser tidak dinyatakan lulus. |
| Docker frontend | Image berhasil dibangun, termasuk build kedua frontend. Snapshot build ini mendahului perubahan kecil label menu aksesibilitas; hasil build lokal frontend sudah mencakup perubahan tersebut. Runtime image belum diperiksa ulang setelah gangguan WSL. |
| Docker API | **Terhambat lingkungan.** `npm ci` di Linux berhasil dengan 0 advisori, tetapi build berhenti ketika membuat writable layer pada langkah COPY karena `read-only file system`. Build/runtime image API final belum terverifikasi. |
| Preflight | Technical checks lulus saat diuji; `releaseApproved=false`, `intakeEnabled=false`, 8 gate persetujuan belum disetujui. |

## Bug dan kekurangan yang diperbaiki pada kelanjutan ini

| Temuan | Perbaikan dan bukti |
| --- | --- |
| Tombol Lanjut di langkah 5 dapat langsung mengirim laporan ketika React memakai ulang elemen menjadi tombol submit | Key tombol dibedakan, default event dicegah, submit hanya pada langkah review, dan guard pengiriman ganda. Tes memastikan langkah 5 menuju review tanpa submit, lalu tombol kirim memanggil submit satu kali. |
| Pemeriksaan gambar belum memakai decoder lengkap | Sharp mendekode lalu mengenkode ulang JPEG/PNG/WebP, membuang metadata default, menerapkan batas pixel, timeout, ukuran, dan menolak gambar rusak/multipage. Fixture PNG rusak yang sebelumnya diterima kini ditolak; fixture tes diganti gambar valid. |
| MFA internal belum tersedia | TOTP untuk Admin/Supervisor diwajibkan pada konfigurasi produksi. Secret per pengguna; kode replay ditolak secara atomik melalui PostgreSQL. Login tanpa kode tidak menerbitkan session. Form menampilkan tahap kode autentikator. |
| Session internal perlu batas idle dan tidak boleh hidup kembali akibat penulisan terlambat setelah logout | Idle 30 menit dan umur absolut 8 jam. Persistence touch menggunakan UPDATE, bukan upsert; versi credential mencakup perubahan MFA. Tes waktu, konkurensi, logout, dan restart lulus. |
| Endpoint baca berat belum memiliki batas per akun | Pembatasan 240 request/menit per akun dan kelompok resource; variasi IP atau ID resource tidak menghindari limit akun. Otorisasi controller tetap berlaku. |
| Backup operasional belum memiliki pembungkus enkripsi | `secure-backup.mjs` menambahkan AES-256-GCM, nonce acak per file, autentikasi path, dan dekripsi seluruh arsip sebelum restore dimulai. Kunci disimpan terpisah. Skrip backup lama tetap tersedia sebagai primitive operasional dan menghasilkan plaintext; jalur terenkripsi yang harus digunakan untuk arsip sensitif. |
| Belum ada lint otomatis | ESLint, aturan unused, perbaikan typing/cause error, dan langkah CI ditambahkan. |
| Label hamburger mobile tidak menjelaskan fungsi navigasi | Label diubah menjadi Menu navigasi/Navigation menu. |

## Injection dan privasi lintas aktor

Kode SQL dinamis dan input controller ditinjau bersama tes negatif. Query berparameter, validasi schema, whitelist field/sort, escaping output React/cetak, proteksi formula CSV, pemeriksaan origin, pembatasan media privat, dan pemeriksaan otorisasi tetap digunakan. Tidak ditemukan eksploit SQL injection/XSS yang berhasil dalam cakupan pengujian ini; ini bukan klaim bahwa semua bentuk injection telah terbukti mustahil.

| Aktor | Batas yang diperiksa |
| --- | --- |
| Pengunjung anonim | Intake mengikuti gate; katalog hanya memuat proyeksi publik. Endpoint internal dan media privat tidak terbuka tanpa otorisasi. Tidak ditambahkan registrasi warga karena spesifikasi pelaporan anonim tetap berlaku. |
| Pelapor dengan tiket tracking | Akses laporan terikat credential/session tracking; akses lintas laporan, mutation tanpa origin yang diterima, dan media tanpa hak ditolak. Detail privat tidak diterbitkan sebagai daftar laporan publik. |
| Admin | Hak global sesuai role; MFA produksi, session terbatas, CSRF, audit, serta logout diperiksa. Material enrollment tidak dikirim ke proyeksi session atau respons publik. |
| Supervisor | Hak dibatasi instansi; akses lintas scope dan tindakan khusus Admin diperiksa melalui HTTP. MFA produksi diwajibkan. |
| Petugas | Hak kerja sesuai penugasan/scope; akses laporan dan bukti di luar hak diperiksa. TOTP didukung tetapi tidak diwajibkan untuk role ini oleh konfigurasi saat ini. |
| Operator | Role migrator dipisahkan dari runtime; backup dan enrollment berisi material sensitif dan wajib disimpan privat. Enkripsi database/media yang aktif di disk server tetap menjadi tanggung jawab konfigurasi deployment. |

Foto dan metadata memakai penyimpanan privat. Retensi legacy dan dynamic evidence diuji terhadap PostgreSQL serta file nyata. Tes memakai data sintetis; tidak membaca lokasi GPS asli pengguna atau mengunggah data pribadi operasional.

## Menjalankan ulang

Lihat konfigurasi contoh di `infra/pilot.env.example`. Seluruh nilai `replace-*` wajib diganti secara privat. Jangan commit `.env`, identity directory, URI enrollment MFA, kunci backup, arsip, atau CA private key.

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run security:scan
npm audit
```

Sesudah PostgreSQL/PostGIS uji tersedia, helper berikut membuat database dan role verifikasi baru di cluster lokal. Helper menolak host nonlokal dan nama konfigurasi database di luar prefix pengujian yang ditentukan. Baca output lokasi konfigurasi privat; gunakan konfigurasi yang sesuai untuk setiap skrip. Jangan memakai database operasional.

```powershell
node scripts/prepare-local-verification.mjs --config infra/pilot-test.env
node scripts/verify-pilot-postgres.mjs --config PRIVATE_RUNTIME_CONFIG
node scripts/verify-security-postgres.mjs PRIVATE_RUNTIME_CONFIG
node scripts/verify-admin-http.mjs --postgres-config PRIVATE_HTTP_CONFIG --load
node scripts/start-release-rehearsal.mjs --config PRIVATE_PRODUCTION_CONFIG
```

Perintah argumen pemeriksa dapat dikonfirmasi pada bagian awal skrip masing-masing. HTTP workflow membutuhkan database fixture bersih untuk setiap pengulangan. Mode `--http-ui` pada rehearsal hanya untuk pengujian browser lokal dengan data sintetis; bukan konfigurasi produksi. Mode HTTPS memakai Caddy dan CA lokal; jangan melewati peringatan sertifikat browser. CA uji tidak dipasang ke trust store sistem oleh rehearsal.

Enrollment akun produksi dilakukan operator sebelum konfigurasi baru diaktifkan:

```powershell
node scripts/enroll-internal-mfa.mjs IDENTITIES_INPUT IDENTITIES_OUTPUT PRIVATE_ENROLLMENT_OUTPUT
```

Script menolak overwrite. Operator harus melindungi output dengan ACL OS, menyerahkan URI kepada pemilik akun melalui jalur privat, memastikan kode bekerja, dan menjaga prosedur pemulihan akun. Pengguna dengan TOTP baru tidak akan dapat masuk hanya dengan password. Perubahan konfigurasi credential/MFA membatalkan session lama.

Jalankan migrasi sebelum menjalankan versi API baru, termasuk tabel `internal_mfa_counters` dari `1870000000000-CreateMfaReplayProtection.ts`. Gunakan akun migrator, lalu jalankan API dengan akun runtime least privilege dan `RUN_DATABASE_MIGRATIONS=false`. Jangan memberi hak migrasi kepada runtime.

Backup membutuhkan `BACKUP_ENCRYPTION_KEY` berisi 32 byte acak dalam Base64. Simpan di secret store terpisah dari arsip; kehilangan kunci menyebabkan arsip tidak dapat dipulihkan.

```powershell
node scripts/secure-backup.mjs backup PRIVATE_BACKUP_CONFIG NEW_ARCHIVE_DIRECTORY
node scripts/secure-backup.mjs restore-test PRIVATE_BACKUP_CONFIG ARCHIVE_DIRECTORY
node scripts/verify-encrypted-backup-guards.mjs PRIVATE_VERIFICATION_DIRECTORY
```

Restore hanya ke database uji kosong dan direktori media restore terpisah. Kunci maupun konfigurasi privat tidak disertakan dalam laporan ini. Plaintext sementara ada selama proses backup/restore dan dihapus saat finally berjalan; crash mesin memerlukan inspeksi serta pembersihan direktori kerja privat oleh operator. Enkripsi ini melindungi arsip, bukan otomatis seluruh storage aplikasi.

## Bukti lokal dan batas akhir

Log sintetis di `.tmp/verification-*` mencakup `tests-final`, `web-tests-final`, `typecheck-final`, `lint-final`, `postgres`, `security-postgres`, `http-postgres-final`, `https`, `production-auth`, `backup`, `restore`, `backup-guards`, `preflight`, `docker-api`, dan `docker-frontend`. Direktori fixture/config privat tidak untuk dibagikan. Bukti tampilan publik: `verification-public-mobile.png`.

Percobaan engine Docker terpisah di WSL tidak mereset Docker Desktop atau menghapus data Docker pengguna. Data build terpisah berada di `/tmp/sipfas-verification-docker` pada Ubuntu. Penghentian Ubuntu akhirnya berhasil, tetapi percobaan menyalakannya kembali untuk inspeksi/pembersihan gagal dengan `HCS_E_CONNECTION_TIMEOUT`. API/Caddy rehearsal Windows juga sudah dihentikan. Ruang kosong C: saat pemeriksaan berikutnya sekitar 225 MB, sehingga belum memadai untuk build baru. Hindari menambah build sebelum ruang C: dan kesehatan filesystem dipulihkan; hanya artefak uji yang boleh dibersihkan setelah targetnya dipastikan. Tidak dilakukan penghapusan VHD, reset distro, atau penghapusan data pengguna.

Yang masih harus diverifikasi sebelum rilis publik:

1. Pulihkan ruang C:/filesystem WSL, bangun ulang kedua image dari source final, lalu smoke test container API non-root beserta modul native Sharp di Linux.
2. Sediakan server/domain, DNS dan sertifikat publik; ulangi tes HTTPS, konfigurasi origin/proxy, serta isolasi endpoint pada host tersebut.
3. Buktikan enkripsi disk/volume database dan media, penyimpanan serta rotasi secret, backup terjadwal, monitoring, dan restore/rollback pada infrastruktur target.
4. Jalankan UAT oleh pemilik proses/petugas dan setujui delapan gate berdasarkan bukti kandidat rilis. Pengujian otomatis tidak menggantikan persetujuan ini.
5. Uji perangkat nyata untuk GPS/kamera, download browser, dan cetak; pemeriksaan lokal ini belum membuktikan kompatibilitas semua perangkat atau semua tombol UI.

Tidak ada bukti bahwa aplikasi bebas dari seluruh kerentanan. Tidak ada hosting/domain publik yang dibuat, tidak ada biaya cloud, dan tidak ada persetujuan rilis yang dipalsukan.
