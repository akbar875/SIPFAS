# Implementasi backend admin dan verifikasi pilot SIPFAS

Tanggal pemeriksaan: 20 Oktober 2026 WIB.

Dashboard yang sebelumnya berisi mockup telah dihubungkan ke backend untuk master data, profil, kinerja petugas, dan register keamanan. Antrean operasional, persistensi penugasan lintas dinas, dan pemeriksaan keamanan juga diperbaiki. Status ini merupakan hasil pengembangan lokal; pembukaan layanan masih bergantung pada pengujian infrastruktur dan persetujuan UAT.

## Perilaku yang tersedia

| Area | Implementasi |
| --- | --- |
| Master data | Form tambah/ubah kategori, instansi dan bidang; kategori dapat dinonaktifkan; kode yang sudah dipakai dipertahankan. Penyimpanan memakai versi data dan audit atomik. |
| Cakupan pilot | Admin global mengatur kotak batas koordinat serta kategori yang dibuka. Pengajuan di luar cakupan ditolak backend; portal warga mengambil kategori aktif dari server. Kotak koordinat bukan batas polygon kelurahan. |
| Profil | Nama tampilan dan telepon tersimpan per akun. Email login, role, dan scope dikelola melalui konfigurasi identitas dan tidak dapat diubah sendiri oleh petugas. Nama contoh pada header dihapus. |
| Kinerja | Beban dan penyelesaian dihitung dari laporan dan anggota penugasan yang terlihat dalam scope. Persentase SLA hanya ditampilkan bila ada laporan selesai dengan target dan waktu penyelesaian. Tanpa sampel ditampilkan tanda kosong. |
| Antrean | Pencarian, filter dan pagination dilakukan server sebelum pembatasan halaman. Fase penugasan dinamis diproyeksikan ke antrean operasional, termasuk verifikasi hasil. |
| Eskalasi | Supervisor/admin dapat mengangkat kendala dengan alasan dan keputusan penyelesaian. Eskalasi muncul dalam antrean tanpa menimpa progres kerja. Keputusan dibatasi pada dinas asal atau admin global; catatan internal tidak tampil pada tracking publik. |
| Rekap | Filter tanggal pengajuan menggunakan hari WIB. Waktu respons dihitung dari tindakan verifikasi/permintaan informasi/penolakan pertama, bukan pembaruan terakhir. Ekspor CSV menetralkan awalan formula. |
| Keamanan dan rilis | Register temuan/insiden/gate tersimpan, memiliki penanggung jawab dan bukti. Gate mempunyai masa berlaku. Register kosong tidak berarti aman. Admin global dapat mencabut sesi akun. |
| Penugasan lintas dinas | Snapshot workstream, crew, participation dan replay disimpan dalam transaksi yang sama dengan laporan, bukti, audit dan outbox. Kegagalan penyimpanan mengembalikan perubahan. Pembaca menggunakan state yang sudah commit. |
| Kontrol akses | Master dan perubahan keamanan hanya untuk admin global; profil hanya akun sendiri; laporan/peta/kinerja mengikuti role dan scope. Audit mentah global tidak dibuka untuk admin dinas. |
| Bukti pekerjaan | Backend memeriksa pemilik media dan tujuan unggahan untuk masing-masing dari tiga slot pekerjaan. Foto pengajuan warga tidak dapat digunakan ulang sebagai bukti pekerjaan petugas. |
| Tracking dan feedback | Kontak tanpa verifikasi tidak dapat membuka laporan pada staging/produksi. UI memakai tautan pemulihan. Feedback berizin harus dimoderasi sebelum ditampilkan di publik. |

## Pengujian yang disediakan

```powershell
npm ci
npm run build
npm test
npm run typecheck
npm run security:scan
npm audit --audit-level=high
npm run test:http
```

Hasil pemeriksaan lokal kandidat saat ini: build lulus, typecheck lulus, **116 pengujian unit/regresi lulus**, **58 request HTTP beserta assertion respons/audit lulus pada PostgreSQL/PostGIS dan media disk**, pemindaian secret lulus, dan dependency audit mencatat nol kerentanan. Hasil audit merupakan hasil saat pemeriksaan, bukan jaminan untuk perubahan dependensi berikutnya.

Benchmark baca pada data sintetis kecil: **600 request, 12 pengguna serentak, 0 kegagalan, p95 58 ms, p99 84 ms**, dengan PostgreSQL. Ini mengukur antrean, rekap, kinerja dan katalog, bukan unggahan massal atau kapasitas wilayah nyata. Gunakan `npm run test:load` untuk benchmark adapter memori; untuk database kosong khusus uji gunakan `node scripts/verify-admin-http.mjs --postgres-config PATH_CONFIG --load`.

`test:http` menjalankan API pada port lokal sementara dengan akun pengujian dan adapter memori. Tidak memakai database atau akun operasional. Mencakup autentikasi/cookie, otorisasi, penolakan origin asing, konflik versi, profil, katalog, keamanan, filter, audit, pencabutan sesi, logout, serta alur laporan → verifikasi → routing → inspeksi → crew → tiga bukti pekerjaan → review → feedback → moderasi. Eskalasi dan penolakan penggunaan media milik/tujuan lain juga diperiksa. Pengujian unit mencakup rollback, isolasi idempotency menurut aktor/tindakan, scope petugas, masa berlaku keahlian, serta tidak terpublikasinya perubahan penugasan sebelum commit.

Pengujian PostgreSQL/PostGIS terpisah:

```powershell
# Isi TEST_DATABASE_URL di berkas privat infra/pilot-test.env terlebih dahulu.
npm run test:postgres -- --config infra/pilot-test.env
```

Gunakan database kosong khusus pengujian dengan nama diawali `sipfas_pilot_test`. Skrip menjalankan migrasi dan menambahkan data pengujian, kemudian memeriksa konflik pembaruan, persistensi laporan/audit/penugasan setelah membuat ulang runtime, replay, dan penolakan writer kedua. Skrip tidak menghapus database. Job `postgres-pilot` di CI menyiapkan PostgreSQL/PostGIS tersendiri untuk pemeriksaan ini.

PostgreSQL **16.15** dan PostGIS **3.4.2** berhasil dijalankan secara portabel di Ubuntu WSL, pada loopback port 55432, terpisah dari data operasional. `infra/pilot-test.env` kini berisi koneksi lokal khusus uji berpassword acak dan diabaikan Git. Migrasi, konflik pembaruan bersamaan, audit, persistensi penugasan setelah runtime dibuat ulang, replay, dan penolakan writer kedua **lulus**. Restart proses PostgreSQL sebenarnya juga lulus: jumlah dan digest record pada enam tabel penting tetap sama. Pengujian lulus dengan akun runtime non-superuser yang terpisah dari akun migrasi; percobaan CREATE TABLE dari akun aplikasi ditolak dengan kode 42501. Pengujian nyata menemukan dan memperbaiki pembacaan hasil UPDATE TypeORM pada penyimpanan snapshot penugasan.

Cluster WSL ini untuk pengujian dan tidak dipasang sebagai layanan produksi. Data cluster berada di `/tmp/sipfas-pilot-postgres`; runtime portabel di `.tmp/pgtools`. Jangan mengandalkan direktori sementara untuk layanan warga. Docker engine lokal masih tidak tersedia; konfigurasi Compose dan Caddyfile telah divalidasi dengan alatnya masing-masing, tetapi image deployment dan sertifikat domain nyata belum diuji. CI memakai PostgreSQL 17/PostGIS 3.5 dan belum dijalankan melalui layanan GitHub.

## Backup dan pemulihan yang diverifikasi

`scripts/pilot-backup.mjs` menyediakan backup database dan media saat API berhenti. Skrip memegang advisory lock writer, mengekspor snapshot database konsisten, dan membuat manifest SHA-256 untuk dump/media. Lokasi arsip harus terpisah dari media. Simpan arsip pada storage privat terenkripsi dengan kontrol akses dan retensi; jangan mengunggahnya ke Git.

```text
node scripts/pilot-backup.mjs backup PATH_CONFIG PATH_ARSIP_BARU
node scripts/pilot-backup.mjs restore-test PATH_CONFIG PATH_ARSIP
```

Konfigurasi privat memuat `DATABASE_URL` (atau `TEST_DATABASE_URL`), `OBJECT_STORAGE_PATH`, `RESTORE_TEST_DATABASE_URL`, dan `RESTORE_MEDIA_PATH`. Alat `pg_dump`/`pg_restore` harus sesuai versi server atau lebih baru; gunakan `PG_BIN` untuk direktori bin jika tidak ada di PATH. Adapter WSL pengujian ini memakai `PG_WSL_ROOT` dan `PG_WSL_DISTRO`.

Restore hanya diperbolehkan ke database kosong dengan nama `sipfas_pilot_test_restore…` dan direktori media baru. Skrip tidak menghapus database. Pada pengujian lokal, backup dan restore **lulus**: 1 laporan, 4 metadata media, 4 record operasi, 4 audit operasi, 1 snapshot penugasan, 18 outbox, serta checksum 4 file media cocok. Restore selesai sekitar 3,3 detik pada fixture kecil; ini bukan SLA pemulihan produksi. Runtime hasil restore dapat membaca laporan dan penugasan. Empat pemeriksaan negatif juga lulus: writer aktif, database tujuan tidak kosong, nama database operasional, dan dump rusak semuanya ditolak.

## Paket deployment HTTPS

Tersedia `infra/compose.pilot.yaml`, Dockerfile API/frontend, Caddyfile, dan `infra/pilot.env.example`. Hanya port HTTP/HTTPS frontend yang dipublikasikan. Database berada di jaringan privat. Proxy memakai IP tetap yang dipercaya API; endpoint health/metrics diblokir dari akses publik. Caddy melayani frontend publik dan `/admin/`, meneruskan `/api/`, serta menyediakan header keamanan dan sertifikat HTTPS untuk domain yang ditetapkan.

Pada host deployment baru:

1. Siapkan DNS, Docker, dan direktori privat permanen. Salin `pilot.env.example` ke berkas privat; ganti domain, seluruh password/secret acak, URL database, dan path absolut. Jangan memakai contoh akun/hash sebagai identitas petugas nyata.
2. Letakkan `identities.json` dan `field-resources.json` yang telah disahkan di `PILOT_PRIVATE_PATH`. Direktori media harus dapat ditulis UID 1000 milik proses API; pisahkan dari berkas identitas.
3. Untuk volume PostgreSQL baru, entrypoint membuat akun `sipfas_app` tanpa superuser/create-role/create-database; migrasi memakai akun berbeda. Jangan menunjuk Compose ini ke volume database operasional yang sudah ada. Akun yang berbeda perlu diprovisikan secara eksplisit pada database existing.
4. Jalankan perintah di bawah dari root repository. `PRIVATE_ENV` adalah path berkas privat yang sama dengan `PILOT_ENV_FILE` di dalamnya.

```text
docker compose --env-file PRIVATE_ENV -f infra/compose.pilot.yaml up -d postgres
docker compose --env-file PRIVATE_ENV -f infra/compose.pilot.yaml build
docker compose --env-file PRIVATE_ENV -f infra/compose.pilot.yaml run --rm migrate
docker compose --env-file PRIVATE_ENV -f infra/compose.pilot.yaml up -d api frontend
node scripts/verify-staging.mjs https://DOMAIN_PILOT
```

Skrip staging hanya membaca: frontend, katalog, header HTTPS, penolakan akses anonim, dan isolasi health/metrics. Skrip belum dijalankan terhadap domain nyata. Untuk rilis berikutnya hentikan API sebelum backup/migrasi; jangan membiarkan versi lama menulis selama migrasi. Catat image digest kandidat rilis dan jalankan form `UAT_Pilot_Admin_SIPFAS.md` bersama petugas.

## Konfigurasi pilot

1. Sediakan satu instance API, PostgreSQL/PostGIS, direktori media privat persisten, serta hosting statis admin/publik dengan TLS. Gunakan reverse proxy; Vite preview hanya untuk pemeriksaan lokal.
2. Gunakan secret acak minimal 32 byte yang berbeda untuk sesi admin, tracking, lookup kontak, dan recovery. Jangan simpan secret atau berkas akun nyata di Git.
3. Buat hash password melalui `node scripts/hash-password.mjs`. Salin contoh `infra/internal-identities.example.json` ke lokasi konfigurasi privat, ganti seluruh akun/hash, dan set `INTERNAL_IDENTITIES_FILE` ke path tersebut. Semua role operasional harus tersedia. Scope supervisor/petugas sebaiknya nama dinas yang sesuai, bukan GLOBAL.
4. Siapkan `FIELD_RESOURCES_FILE` dari contoh resource. Ganti nama, akun, kapasitas, ketersediaan, dan bukti keahlian dengan data yang disahkan pengelola. Akun resource aktif harus benar-benar terdaftar pada dinas yang sesuai. Data contoh tidak boleh dianggap sebagai verifikasi kompetensi.
5. Set `SIPFAS_ENVIRONMENT=production`, `DATABASE_URL`, `OBJECT_STORAGE_PATH`, `WEB_ORIGIN`, `ADMIN_ORIGIN`, dan secret yang diwajibkan. URL frontend harus HTTPS. Jika API menerima request melalui proxy, set `TRUST_PROXY_SUBNETS` hanya ke IP/subnet proxy yang dikendalikan. Batasi koneksi langsung ke API melalui firewall. Jangan mempercayai semua sumber X-Forwarded-For.
6. Jalankan `npm run db:migrate` sebelum menyalakan API; set `RUN_DATABASE_MIGRATIONS=false` untuk operasi normal. Migrasi baru adalah `1860000000000-CreateAdminOperations`.
7. Tetapkan wilayah dan kategori di Master Data sebelum membuka portal. Pastikan titik di dalam/di luar batas menghasilkan penerimaan/penolakan yang benar. Cakupan geografis yang dipilih harus mendapat persetujuan pemilik layanan.
8. Konfigurasikan webhook pengiriman tautan pemulihan jika fitur pemulihan akan dibuka. Uji pengiriman, masa berlaku, penggunaan sekali, serta salah kontak. Tanpa penyedia pengiriman, jangan menjanjikan pemulihan kontak kepada warga; tiket tracking tetap diperlukan.

## Batas operasi

- Deployment ini sengaja memakai satu proses API. Advisory lock PostgreSQL menolak writer kedua agar cache identitas, limiter lokal, dan proyeksi penugasan tidak berbeda antar-instance. Jangan menambah replica tanpa mengganti batasan ini dengan state/session/limiter terdistribusi dan proyeksi yang disinkronkan.
- Penugasan bersamaan yang memakai referensi state lama menerima HTTP 409 dan harus dimuat ulang. Transaksi PostgreSQL yang mengalami serialization conflict juga menerima 409.
- Direktori akun dan resource adalah konfigurasi operasional. Perubahan akun/role/scope/keahlian dilakukan pada berkas privat yang disetujui dan diterapkan dengan restart terkontrol. UI profil tidak menyediakan perubahan hak akses.
- Pemrosesan laporan dan analitik masih membaca kumpulan laporan dalam scope dari repository. Ukur jumlah laporan serta latensi pada pilot sebelum memperluas cakupan; implementasi ini tidak mengklaim kapasitas skala kota.
- Notifikasi internal dikirim setelah commit dan diulang oleh dispatcher outbox setiap lima detik. Kegagalan memakai backoff sampai satu jam, dengan penanda delivery terpisah dari publikasi broker. Pantau backlog dan kegagalan delivery; dashboard tugas tetap menjadi rujukan operasional.
- Register keamanan adalah catatan bukti yang diisi pengelola, bukan scanner otomatis. Bukti yang diverifikasi harus mengacu pada kandidat rilis yang sedang dinilai. Tidak ada hasil DAST, pentest eksternal, atau sertifikasi keamanan yang diasumsikan dari halaman tersebut.

## Gate sebelum layanan dibuka

- [x] `build`, `typecheck`, unit/regression, HTTP, secret scan, dan dependency audit lulus pada kandidat yang diperiksa 20 Oktober 2026. Ulangi bila kode/dependensi berubah.
- [x] Migrasi, persistensi restart runtime, replay, alur HTTP dengan media disk, dan akun database berhak terbatas lulus pada PostgreSQL/PostGIS lokal terisolasi.
- [x] Backup database/media fixture dan restore ke database terisolasi lulus; checksum dan runtime hasil pemulihan diverifikasi. Ulangi dengan volume data serta storage staging sebenarnya.
- [ ] HTTPS, header frontend/proxy, pembatasan jaringan database/media, log tanpa token/kontak, dan pembatasan request diuji pada staging.
- [ ] UAT satu siklus: laporan warga → verifikasi → routing → inspeksi → crew → bukti tiga slot → review supervisor → feedback → moderasi. Sertakan penolakan akses lintas dinas, retry, foto invalid, dan sesi kedaluwarsa.
- [x] Benchmark teknis kecil lulus: 600 request, concurrency 12, 0 kegagalan. Target data/beban pilot sebenarnya, pemantauan dan kontak penanggung jawab insiden masih harus ditetapkan pengelola.
- [ ] Wilayah, kategori, jadwal, petugas/PIC, kanal bantuan, dan keputusan go/no-go disetujui pemilik layanan.

Untuk rollback, hentikan API baru terlebih dahulu agar lease writer dilepas. Pertahankan backup sebelum migrasi dan artefak rilis sebelumnya. Jangan menjalankan migrasi `down` pada database operasional tanpa penilaian kompatibilitas dan rencana pemulihan; menghapus tabel operasi akan menghapus profil, register keamanan, dan state penugasan yang baru disimpan.

