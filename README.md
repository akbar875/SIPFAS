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
mendefinisikan service `web` di `/` dan `admin` di `/admin/`. Portal admin memakai
autentikasi dan otorisasi SIPFAS, termasuk saat URL login dapat dibuka publik.

Jalankan API Gateway di server HTTPS dengan PostgreSQL/PostGIS dan volume media privat
yang persisten. Panduan [kesiapan pilot](deliverables/Kesiapan_Pilot_Admin_SIPFAS.md)
menjelaskan konfigurasi backend, migrasi, dan akun internal. Pada server API, isi
`WEB_ORIGIN` dan `ADMIN_ORIGIN` dengan origin Vercel yang dipakai kedua portal.

Di Vercel, isi `SIPFAS_API_ORIGIN` dengan origin HTTPS backend dalam format
`https://api.example.com` (tanpa path atau slash penutup). Vercel meneruskan `/api/v1/*` ke backend
dengan path yang sama. Hapus `VITE_API_BASE_URL` dari pengaturan Vercel jika pernah
diisi agar kedua portal memakai URL relatif bawaan. Untuk Preview, gunakan backend
staging dan daftarkan origin preview yang dipakai pada backend itu.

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
