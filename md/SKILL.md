---
name: sipfas-web-development
description: Build and maintain the SIPFAS public-facility reporting website with secure role-based workflows, map/photo reporting, SLA tracking, field assignments, verification, and privacy-first implementation.
---

# SIPFAS Web Development Skill

## Purpose

Gunakan skill ini saat membangun, memperbaiki, atau mereview SIPFAS.

Target utama:

1. Flow bisnis sesuai FR dan NFR.
2. UI sederhana dan terasa seperti aplikasi layanan publik, bukan template AI.
3. Security dan privacy menjadi requirement, bukan tambahan setelah fitur selesai.
4. Setiap perubahan diuji sebelum dianggap selesai.

## Required Project Context

Sebelum coding, baca:

- `01_FR_SIPFAS.md`
- `02_NFR_SIPFAS.md`
- `04_SECURITY_PRIVACY_SIPFAS.md`
- `AGENTS.md`
- `06_CODEX_IMPLEMENTATION_PLAN.md`

Jika repo sudah memiliki stack, ikuti stack repo selama tidak bertentangan dengan security requirement.

Jika project dimulai dari nol, stack default yang disarankan:

- Next.js dengan App Router
- TypeScript strict
- React
- PostgreSQL
- Prisma ORM atau ORM typed setara
- Zod atau schema validator setara
- Auth framework yang mature
- Tailwind CSS atau CSS system yang konsisten
- Leaflet/OpenStreetMap atau map provider yang disetujui
- S3-compatible object storage untuk foto pada production
- Vitest/Jest untuk unit test
- Testing Library untuk component test
- Playwright untuk E2E
- ESLint dan formatter
- CI untuk lint, typecheck, test, build, dependency scan, dan secret scan

Jangan pin versi library hanya berdasarkan asumsi. Gunakan versi stabil kompatibel dan lockfile.

## Architecture Rules

Gunakan separation yang jelas:

- UI/component layer
- Route/controller/API layer
- Validation/schema layer
- Service/domain layer
- Repository/ORM layer
- Infrastructure layer

Business rule kritis harus berada di server.

Jangan meletakkan authorization hanya di client.

Jangan mengandalkan hidden button sebagai security control.

Gunakan enum/constant untuk:

- Role
- Report status
- Priority
- Notification type
- Audit action

## Main Domains

### Identity
User, role, profile, session.

### Reporting
Report, category, location, report photo, report status history.

### Government Routing
Department, division, authority, routing.

### Field Operations
Assignment, officer/team, work photo, work note.

### Governance
SLA, escalation, verification, reopen, follow-up.

### Communication
Internal notification.

### Evaluation
Rating, dashboard metrics, export.

### Security
Audit log, security event, rate limit, access policy.

## Role Rules

### Masyarakat
Hanya dapat membaca laporan miliknya kecuali data memang dipublikasikan secara anonim.

### Admin Pemerintah
Dapat mengelola operasional laporan dalam scope instansi/permission.

### Petugas Lapangan
Hanya dapat membaca dan mengubah tugas yang di-assign kepadanya/timnya.

### Supervisor
Dapat mengawasi, melakukan eskalasi, dan verifikasi sesuai scope kewenangan.

Setiap role check harus dilakukan server-side.

## Report State Machine

Implementasikan state transition eksplisit.

Contoh flow:

`MENUNGGU_VERIFIKASI`
→ `TERVERIFIKASI`
→ `DIALIHKAN_KE_INSTANSI`
→ `DIJADWALKAN`
→ `PEMERIKSAAN_LAPANGAN`
→ `SEDANG_DITANGANI`
→ `MENUNGGU_VERIFIKASI_HASIL`
→ `SELESAI`

Branch:

- `DITOLAK`
- `DITUNDA`
- `TERLAMBAT`
- `PERLU_ESKALASI`
- `PERLU_PERBAIKAN`
- `MENUNGGU_EVALUASI`
- `DIBUKA_KEMBALI`

Jangan izinkan arbitrary status update.

Buat fungsi domain seperti:

- `canTransition(from, to, role)`
- `transitionReport(...)`

Semua transition penting menghasilkan timeline dan audit entry.

## Report Creation Workflow

1. Validasi session Masyarakat.
2. Validasi category.
3. Validasi deskripsi.
4. Validasi lokasi.
5. Validasi file.
6. Upload foto ke storage non-executable.
7. Buat report dan nomor unik dalam transaksi yang aman.
8. Simpan foto dan lokasi.
9. Buat timeline.
10. Buat notifikasi internal.
11. Return report summary.

Gunakan idempotency protection pada submit.

## Photo Handling

Hanya terima format gambar yang dibutuhkan.

Jangan percaya extension atau Content-Type saja.

Generate nama file sendiri.

Jangan gunakan nama file pengguna sebagai storage path.

Batasi size dan count.

Strip metadata sensitif bila memungkinkan.

Generate thumbnail.

Akses private photo harus melalui authorization atau signed URL pendek.

Jangan membuat bucket private menjadi public hanya untuk kemudahan development.

## Location

Simpan latitude dan longitude numerik.

Validasi range:

- Latitude: -90 sampai 90
- Longitude: -180 sampai 180

Jangan menganggap reverse geocoding sebagai sumber kebenaran tunggal.

User boleh memperbaiki marker sebelum submit.

## Duplicate Detection

Gunakan kandidat, bukan auto-merge.

Kriteria awal:

- kategori sama
- jarak <= configurable radius
- laporan dalam rentang waktu tertentu

Admin tetap memutuskan Merge atau Ignore.

Merge harus mempertahankan histori laporan sumber.

## SLA

Simpan deadline sebagai timestamp.

Jangan hanya menghitung di frontend.

Overdue dihitung server-side.

Job overdue harus idempotent.

Perubahan deadline oleh Supervisor harus membutuhkan alasan dan audit.

## Internal Notifications

Tidak menggunakan WhatsApp atau SMS pada scope awal.

Notifikasi disimpan pada database:

- recipient
- type
- title
- message
- entity reference
- created_at
- read_at

Jangan masukkan data pribadi sensitif dalam title notifikasi.

## UI Direction

Buat UI bersih, ringan, dan formal.

Hindari:

- copy marketing berlebihan
- gradient dekoratif tanpa alasan
- glassmorphism berlebihan
- animasi yang menghambat
- teks placeholder bergaya AI
- emoji berlebihan
- dashboard penuh kartu tanpa prioritas informasi

Gunakan copy pendek dan natural.

Prioritaskan mobile untuk Masyarakat.

Prioritaskan desktop/tablet untuk Admin, Petugas, Supervisor.

## Coding Style

Gunakan nama function yang menjelaskan intent.

Komentar hanya jika:

- business rule tidak jelas dari kode
- ada security reason
- ada workaround platform
- ada keputusan arsitektur penting

Jangan beri komentar pada baris yang sudah jelas.

Contoh buruk:

```ts
// Get user
const user = await getUser();
```

Contoh lebih berguna:

```ts
// Server-side ownership check prevents cross-user report access even if the client URL is modified.
await assertCanReadReport(session.user, report);
```

## Security Gate

Sebelum menyelesaikan feature, cek:

- Authentication
- Authorization
- Object ownership
- Input validation
- Output encoding
- SQL injection
- XSS
- CSRF
- File upload
- Rate limit
- Secret handling
- Audit logging
- Error leakage
- PII exposure

Ikuti `04_SECURITY_PRIVACY_SIPFAS.md`.

## Test Gate

Untuk setiap feature:

1. Happy path.
2. Validation failure.
3. Unauthorized role.
4. Cross-user access attempt.
5. Invalid state transition jika relevan.
6. Database failure/error handling bila kritis.

E2E wajib untuk flow utama.

## Definition of Done

Jangan tandai selesai sebelum:

- code terimplementasi
- lint lulus
- typecheck lulus
- test relevan lulus
- build lulus
- permission diuji
- error state ada
- audit/timeline ada jika diwajibkan
- tidak ada secret di source
- dokumentasi berubah jika kontrak fitur berubah
