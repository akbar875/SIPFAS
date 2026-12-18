# SIPFAS

Inspeksi dashboard 16 November 2026 mencakup pembetulan metrik petugas, analitik sesuai
scope, penyaringan notifikasi, dan ekspor rekap PDF/XLSX selain CSV. Hasil pengujian serta
pekerjaan operasional sebelum peluncuran dicatat dalam
[laporan inspeksi dashboard](deliverables/Inspeksi_Peluncuran_Dashboard_2026-11-16.md).

Kontrol tambahan: MFA autentikator untuk Admin/Supervisor produksi, sesi idle 30 menit
(batas absolut 8 jam), decode/re-encode foto dengan penghapusan metadata, dan pembatas
endpoint baca berat. Jalankan `npm run lint`, `npm run typecheck`, dan `npm test` sebelum rilis.
Migration `1870000000000-CreateMfaReplayProtection` wajib diterapkan sebelum API diperbarui.
Lihat [panduan verifikasi dan staging lokal](deliverables/Verifikasi_Lanjutan_SIPFAS_2026-10-21.md).

Operasi admin kini mencakup master data persisten, profil per akun, register keamanan,
pencabutan sesi, kinerja dari penugasan nyata, filter/pagination server, rekap tanggal WIB,
persistensi penugasan lintas dinas, dan retry notifikasi melalui outbox.
Lihat [panduan kesiapan pilot](deliverables/Kesiapan_Pilot_Admin_SIPFAS.md) untuk konfigurasi
akun/resource nyata, batas satu proses API, migrasi baru, dan gate sebelum layanan dibuka.
Pengujian HTTP tersedia melalui `npm run test:http`; pengujian PostgreSQL terisolasi melalui
`npm run test:postgres` dengan `TEST_DATABASE_URL`.
Pengujian PostgreSQL/PostGIS nyata, akun runtime non-superuser, backup/restore database
dan media, serta benchmark baca 600 request kini telah diverifikasi secara lokal.
Paket deployment HTTPS tersedia di `infra/compose.pilot.yaml`; langkah konfigurasi,
migrasi dan UAT ada di panduan pilot. Pemeriksaan domain staging tersedia melalui
`node scripts/verify-staging.mjs https://DOMAIN_PILOT`.

SIPFAS saat ini memiliki dua aplikasi React/Vite yang terpisah dan backend bersama:

- `apps/web` adalah portal publik untuk masyarakat membuat laporan tanpa login.
- `apps/admin` adalah portal internal terpisah untuk Admin Pemerintah, Supervisor, dan Petugas Lapangan. Semua actor internal login di portal ini.
- `apps/api-gateway` sebagai pintu masuk API kedua frontend.

- `dist/` adalah baseline UI statis yang sudah ada dan tetap dipertahankan.
- `apps/`, `packages/`, dan `infra/` adalah fondasi vertical slice PRD.

Phase 1 yang sudah disiapkan:

- API Gateway NestJS dengan `/api/v1`, request ID, security headers, health check, dan safe error contract.
- Admin session boundary dengan cookie HttpOnly terpisah dan Admin-only authorization.
- Admin intake API untuk dashboard, laporan masuk, detail, verifikasi, penolakan, routing, priority, dan assignment.
- Report Service dengan entity/policy, repository abstraction, idempotency, audit, dan outbox event `report.report.created.v1`.
- Tracking Service dengan HMAC-derived credential, session terbatas satu laporan, dan tanpa raw ticket di storage/log.
- Media validation untuk MIME, magic bytes, batas 5 MB, dan private object path.
- Notification consumer idempotent untuk delivery event at-least-once.
- Catalog boundary service dan dependency lokal PostgreSQL/PostGIS, RabbitMQ, serta Redis.

## Deployment di Vercel

Impor repo dengan **Root Directory** `./` dan preset **Services**. [vercel.json](vercel.json)
mendefinisikan service `web` di `/` dan `admin` di `/admin/`. Halaman login
petugas dapat dibuka di `/admin/login`.

Konfigurasi produksi meneruskan `/api/v1/*` dari `sipfas.vercel.app` ke
origin API Gateway di Railway. Jika backend pindah, ubah URL tujuan di
`vercel.json` dan `apps/upload-relay/index.js`, lalu redeploy.
Unggahan multipart warga dan petugas hingga 4,4 MB memakai fungsi Vercel
yang meneruskan foto ke API Gateway untuk validasi dan penyimpanan. Sesi
petugas hanya diteruskan melalui rute unggahan petugas.
Atur `WEB_ORIGIN` dan `ADMIN_ORIGIN` di backend
ke origin portal Vercel. Gunakan akun internal yang terdaftar di backend.

### Pilot dengan backend di VM gratis

Gunakan satu VM Linux ARM64 OCI Ampere A1 Always Free jika kapasitas tersedia
di region akun. Vercel tetap melayani portal dan meneruskan `/api/v1` ke VM
melalui HTTPS. Di VM, jalankan API Gateway, Caddy, dan PostgreSQL dengan
PostGIS. Port PostgreSQL dan API Gateway berada di jaringan Docker privat.

1. Arahkan DNS host API ke IP VM dan buka port HTTPS dan HTTP untuk Caddy.
   Ikuti [panduan pilot](deliverables/Kesiapan_Pilot_Admin_SIPFAS.md) untuk
   menyiapkan berkas konfigurasi, akun, MFA, dan backup. Isi `PILOT_DOMAIN`
   dengan hostname API. Isi `WEB_ORIGIN` dan `ADMIN_ORIGIN` dengan
   `https://sipfas.vercel.app`. Simpan berkas privat di luar repo.
2. Jalankan Compose dari root repo. Untuk VM ARM64 gunakan volume baru.
   Untuk memindahkan database lama, gunakan dump dan restore yang teruji.

   ```sh
   pilot() {
     docker compose --env-file /srv/sipfas/private/pilot.env \
       -f infra/compose.pilot.yaml -f infra/compose.pilot.arm64.yaml "$@"
   }
   pilot up -d --build postgres
   pilot --profile maintenance run --rm --build migrate
   pilot up -d --build --wait api frontend
   ```

3. Pasang origin HTTPS VM sebagai tujuan API di `vercel.json`. Di lingkungan
   uji, periksa login dan alur laporan dari portal hingga lampiran bisa dibaca
   kembali. Uji juga foto mendekati batas 5 MB melalui domain Vercel.
   Selesaikan persetujuan katalog, cakupan, dan uji rilis sebelum membuka
   penerimaan laporan publik.

Overlay ARM64 mengaktifkan `MEDIA_STORAGE=postgres`. Mode ini menyimpan foto
yang sudah divalidasi dan dibersihkan sebagai `BYTEA` di
`media_objects.image_bytes` bersama metadata privat. Foto lama tetap dibaca
dari direktori media aslinya. Pertahankan direktori itu dan volume database
serta simpan backup terenkripsi di luar VM. Foto baru ikut dalam dump
PostgreSQL. Pantau kuota disk sesuai volume laporan yang masuk.

Untuk VM Linux x86-64, gunakan `infra/compose.pilot.yaml` saja dan atur
`MEDIA_STORAGE=postgres` di konfigurasi privat yang dibaca Compose.

### Pilot dengan Supabase dan API Gateway terpisah

Gunakan proyek Supabase baru. Jalankan [inisialisasi database](infra/init-supabase-db.sql)
dari `psql` dengan koneksi administrator dan dua rahasia yang berbeda di
`SIPFAS_MIGRATION_PASSWORD` serta `SIPFAS_RUNTIME_PASSWORD`. Skrip menyiapkan
PostGIS dan skema privat `sipfas`. Biarkan skema tersebut di luar daftar
**Exposed schemas** pada Data API.

Gunakan koneksi langsung atau **Session pooler** dengan TLS. Dalam Session
pooler, nama pengguna memakai format `sipfas_migrator.<project-ref>` dan
`sipfas_app.<project-ref>`. Untuk memverifikasi sertifikat server, unduh CA
resmi dari pengaturan database Supabase dan arahkan `NODE_EXTRA_CA_CERTS`
ke file CA tersebut sebelum menjalankan migrasi maupun API Gateway.
Jalankan migrasi satu kali dengan akun migrator
melalui `npm run db:migrate` dari build API. Gunakan akun `sipfas_app` untuk
`DATABASE_URL` saat menjalankan satu instance API Gateway dari
`infra/Dockerfile.api-gateway` pada penyedia kontainer. Siapkan konfigurasi
produksi privat seperti pada panduan pilot, termasuk identitas, MFA, dan
resource petugas. Arahkan `OBJECT_STORAGE_PATH` ke direktori privat absolut
yang bisa ditulis oleh pengguna kontainer.

Aktifkan `MEDIA_STORAGE=postgres` untuk menyimpan foto baru bersama data
laporan. Cadangkan database dan pantau batas penyimpanan paket Free. Pasang
origin HTTPS API Gateway sebagai tujuan API di `vercel.json`, lalu uji
login ketiga peran dan unggah foto di lingkungan uji sebelum membuka akses
publik.

Pada Railway, set Dockerfile ke `infra/Dockerfile.api-gateway` dengan
repositori sebagai direktori root. Set start command menjadi
`sh /app/start-api-railway.sh` dan health check menjadi `/health/ready`.
Isi `SIPFAS_IDENTITIES_JSON`, `SIPFAS_FIELD_RESOURCES_JSON`, dan
`SIPFAS_DATABASE_CA_PEM` melalui variabel layanan. Start command menulis
isinya ke file privat sementara sebelum API dimulai. Simpan kredensial dan
kunci produksi sebagai variabel tertutup. Atur port publik ke port API.

## Menjalankan aplikasi

```text
npm install
npm run dev
```

Perintah `npm run dev` membangun package backend yang dibutuhkan lalu menjalankan tiga proses bersama-sama.
Jika SIPFAS sudah berjalan pada port 3000–3002, perintah kedua hanya menampilkan alamat aplikasi dan berhenti tanpa membuat server duplikat. Setelah mengubah kode backend, hentikan terminal server yang lama dengan `Ctrl+C` sebelum menjalankannya lagi.

Local development berjalan sebagai tiga boundary terpisah:

- Public web: `http://localhost:3002/`
- Internal portal: `http://localhost:3001/admin/`
- Dari public web, link `Login petugas` memakai `/admin/login` dan diteruskan ke portal internal di port 3001.
- Jika hanya ingin memakai satu alamat frontend, buka `http://localhost:3002/admin/login`; alamat ini diteruskan ke portal internal.
- API Gateway: `http://localhost:3000/api/v1` — port 3000 bukan halaman web/UI.

Untuk membuat akun demo, jalankan `npm run build` lalu
`node scripts/create-demo-staff.mjs instansi`. Ini membuat 10 petugas per
instansi serta akun admin dan supervisor demo. Gunakan `bidang` untuk 10
petugas per bidang atau `total` untuk 10 petugas total. Jalankan
`npm run dev -- --demo-staff DIREKTORI` dengan direktori yang ditampilkan.
`credentials.json` di dalam direktori itu berisi akun demo lokal. Mode ini
memakai penyimpanan sementara di localhost.

Pada portal development (`npm run dev`), pemulihan melalui email/nomor telepon
langsung membuka informasi laporan yang cocok; jika ada beberapa laporan, pilih
salah satunya. Sesi tracking dibuat oleh API sehingga foto, progres, dan informasi
laporan dapat dibaca. Akses kontak langsung dinonaktifkan oleh API pada staging/production.

Untuk menguji pengiriman tautan secara terpisah, endpoint pemulihan di development
memakai kotak masuk lokal apabila webhook belum diatur. Setelah mengirim permintaan, buka
`.data/recovery-links/latest.json` dan buka nilai `url` di browser. Cocokkan
`challengeId` dengan respons permintaan, lalu tekan **Buka laporan saya** untuk
mendapatkan kode tracking baru. Berkas hanya ditulis untuk kontak yang cocok;
permintaan tanpa kecocokan tidak mengganti pesan sebelumnya. Tautan berlaku 10 menit,
sekali pakai, dan berkas ini berisi akses rahasia untuk pengujian lokal.

Untuk pengiriman email/WhatsApp nyata, isi `RECOVERY_LINK_DELIVERY_WEBHOOK_URL` dan
`RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET` (minimal 32 byte) dengan provider pengiriman.
Webhook menerima JSON dengan `channel`, `destination`, `recoveryUrl`, dan
`expiresInMinutes`, serta signature HMAC pada header `X-SIPFAS-Signature`.
Staging/production wajib memakai provider; kotak masuk lokal hanya aktif pada
`SIPFAS_ENVIRONMENT=development`. Restart API setelah mengubah konfigurasi.

Kredensial bawaan development runner:

```text
Admin Pemerintah: admin@depok.local / Admin123!
Supervisor: supervisor@depok.local / Supervisor123!
Petugas Lapangan: officer@depok.local / Officer123!
```

Untuk menjalankan backend dengan persistence, salin konfigurasi lokal, ganti seluruh nilai
`replace-*`, lalu hidupkan dependency:

```powershell
Copy-Item infra/.env.example infra/.env
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d
npm run db:migrate
npm run dev
```

Jika `DATABASE_URL` dan `OBJECT_STORAGE_PATH` tersedia, API Gateway memakai PostgreSQL dan private
filesystem storage. Data laporan, nomor laporan, idempotency, audit, outbox, workflow,
feedback, metadata media, notifikasi internal, hash credential/session tracking, recovery,
dan hash session admin akan tetap ada setelah server dimatikan.
`RUN_DATABASE_MIGRATIONS=true` hanya cocok untuk development; pada staging/production jalankan
`npm run db:migrate` sebagai langkah deployment lalu set nilainya ke `false`. Tanpa
`DATABASE_URL`, development tetap dapat memakai adapter in-memory untuk test/demo. Root `dist/`
tidak dipakai sebagai runtime kedua aplikasi.

PostgreSQL, Redis, dan RabbitMQ hanya dipublikasikan ke loopback (`127.0.0.1`) oleh Compose.
Media privat disimpan di path `OBJECT_STORAGE_PATH`, yang sudah diabaikan Git. Periksa status
runtime pada `GET /health/ready`; aplikasi production gagal start jika secret, origin HTTPS,
database, object storage, identity, atau tracking yang diwajibkan belum dikonfigurasi.

Environment internal untuk local development:

```text
ADMIN_EMAIL=admin@example.local
ADMIN_PASSWORD=minimum-8-characters
ADMIN_SESSION_SECRET=long-random-secret
TRACKING_TOKEN_HMAC_SECRET=long-random-secret

# Optional development accounts for the internal portal
SUPERVISOR_EMAIL=supervisor@example.local
SUPERVISOR_PASSWORD=minimum-8-characters
OFFICER_EMAIL=officer@example.local
OFFICER_PASSWORD=minimum-8-characters
```

Password dan secret tidak boleh disimpan di source control.
