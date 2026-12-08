# AGENTS.md

## Project

SIPFAS adalah website pengaduan dan monitoring fasilitas umum.

Baca dokumen berikut sebelum mengubah fitur:

1. `01_FR_SIPFAS.md`
2. `02_NFR_SIPFAS.md`
3. `04_SECURITY_PRIVACY_SIPFAS.md`
4. `SKILL.md`
5. `06_CODEX_IMPLEMENTATION_PLAN.md`

Jika implementasi dan dokumen berbeda, jangan menebak business rule. Gunakan requirement sebagai sumber utama dan catat konflik yang ditemukan.

## Goal

Bangun sistem yang:

- mudah dipakai masyarakat
- jelas untuk admin/petugas
- aman untuk data pengguna
- tidak memiliki bypass authorization
- memiliki flow status yang konsisten
- ringan pada mobile
- mudah dirawat

## Work Style

### Pertahankan Fitur yang Sudah Ada

- Anggap semua fitur, alur, dan perilaku yang sudah tersedia sebagai baseline yang wajib dipertahankan saat pembaruan, refactor, dan perbaikan bug.
- Perbaikan boleh mengubah implementasi internal, tetapi jangan menghapus, mengganti, menonaktifkan, atau mengubah alur/perilaku fitur yang ada.
- Penghapusan, penggantian, penonaktifan, atau perubahan perilaku fitur hanya boleh dilakukan jika pengguna memintanya secara eksplisit.
- Jika solusi bug tampak memerlukan perubahan tersebut, pertahankan fitur dan minta arahan pengguna sebelum melakukan perubahan yang berdampak pada fitur.

Kerjakan feature secara vertikal.

Contoh:

Buat Laporan:
UI → validation → API → service → database → authorization → audit/timeline → test.

Jangan membuat semua UI dulu lalu menunda security dan backend rule.

Sebelum coding:

1. baca file terkait
2. cari pattern existing
3. identifikasi data yang berubah
4. identifikasi role yang boleh mengakses
5. identifikasi test yang dibutuhkan

Setelah coding:

1. lint
2. typecheck
3. test
4. build
5. cek git diff
6. pastikan tidak ada secret
7. pastikan tidak ada file debug

## Code Tone

Jangan menghasilkan kode yang terasa seperti demo AI.

Hindari:

- nama generic seperti `handleStuff`, `data1`, `tempData`
- komponen besar yang memuat semua logic
- komentar pada setiap baris
- komentar seperti "this function does..."
- placeholder copy yang berlebihan
- lorem ipsum
- UI dengan gradient/emoji/dekorasi tanpa kebutuhan
- dummy data yang tertinggal di production path

Gunakan komentar hanya seperlunya.

Komentar yang baik menjelaskan alasan.

Contoh:

```ts
// Petugas tidak boleh menutup laporan sendiri. Status selesai hanya diberikan setelah verifikasi Supervisor.
if (nextStatus === ReportStatus.SELESAI) {
  assertSupervisor(actor);
}
```

Jangan:

```ts
// Set status
report.status = status;
```

## Naming

Gunakan nama domain:

- `Report`
- `ReportStatusHistory`
- `Assignment`
- `Verification`
- `Escalation`
- `FollowUp`
- `Department`
- `Division`
- `Officer`
- `Notification`
- `AuditLog`

Function:

- `createReport`
- `verifyReport`
- `assignOfficer`
- `startInspection`
- `submitWorkResult`
- `verifyWorkResult`
- `reopenReport`
- `escalateOverdueReport`

## Security

Security requirement di `04_SECURITY_PRIVACY_SIPFAS.md` wajib.

Tidak boleh membuat:

- auth bypass
- hardcoded admin
- master password
- hidden admin route
- raw SQL dari input
- public file storage untuk data private
- raw HTML dari user
- secret di source
- debug endpoint production

Setiap API protected harus:

1. authenticate
2. authorize
3. validate input
4. execute business rule
5. audit jika sensitif
6. return safe DTO

## Authorization

Jangan percaya role dari request body.

Role harus berasal dari session/server identity.

Jangan percaya `userId` dari client untuk ownership.

Ownership berasal dari session.

Contoh:

```ts
const actor = await requireUser();
const report = await reportRepository.findById(reportId);
assertCanReadReport(actor, report);
```

## Database

Gunakan migration.

Jangan edit production schema manual.

Gunakan transaction untuk:

- create report + photos + timeline
- status transition + history
- assignment replacement
- merge duplicate
- verification
- reopen

Jangan hard delete report/audit pada flow normal.

## UI

Masyarakat:
mobile-first.

Internal role:
desktop/tablet-first tetapi tetap usable di mobile.

Copy:

- singkat
- formal
- natural
- tidak terlalu teknis

Status harus konsisten.

Jangan hanya bedakan status dengan warna.

## Forms

Frontend validation membantu UX.

Backend validation adalah sumber keamanan.

Tidak boleh mengandalkan frontend saja.

Setiap form:

- loading
- disabled state saat submit
- validation message
- success state
- recoverable error state

Cegah double submit.

## API

Jangan return model database mentah.

Return DTO yang diperlukan.

Jangan expose:

- password fields
- session data
- internal secrets
- unnecessary PII

Gunakan generic errors ke client.

## Testing

Untuk business rule baru, tambahkan test.

Minimal test:

- happy path
- unauthenticated
- wrong role
- invalid input
- cross-user access
- illegal status transition

E2E utama:

Masyarakat membuat laporan.
Admin verifikasi dan assign.
Petugas tangani.
Supervisor verifikasi.
Masyarakat konfirmasi.

## Git

Jaga perubahan tetap fokus.

Jangan refactor area tidak terkait kecuali dibutuhkan.

Jangan menghapus test hanya agar build lulus.

Jangan menonaktifkan lint/security check untuk menyelesaikan error.

Jangan commit generated secret.

## Completion Note

Saat selesai, laporkan secara singkat:

- apa yang dibuat
- file penting yang diubah
- migration jika ada
- test yang dijalankan
- limitation yang masih ada

Jangan menulis laporan panjang atau promosi tentang kualitas pekerjaan.
