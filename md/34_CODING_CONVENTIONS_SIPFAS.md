# Coding Conventions SIPFAS

## Bahasa
Gunakan TypeScript strict jika stack TypeScript.

## Naming

Variable:
`report`, `currentAssignment`, `targetCompletionAt`.

Function:
`createReport`, `verifyReport`, `assignOfficer`.

Boolean:
`isOverdue`, `canReopen`, `hasActiveAssignment`.

Hindari:
`data1`, `temp`, `handleStuff`, `x`.

## Function
Satu function punya tanggung jawab jelas.

Jika function mengurus validation, authorization, query, transform, notification, dan rendering sekaligus, pecah.

## Comments
Gunakan sedikit komentar.

Komentar menjelaskan alasan, bukan sintaks.

Baik:
```ts
// Petugas tidak boleh menutup laporan sendiri. Penyelesaian harus melalui verifikasi Supervisor.
assertCanSubmitWorkResult(actor, report);
```

Tidak perlu:
```ts
// Set variable report
const report = ...
```

## Constants
Role, status, priority, notification type memakai enum/constant.

Jangan menyebar string literal:
`"SELESAI"` di banyak tempat.

## Error
Gunakan typed/domain error.

Jangan:
`throw new Error("error")`

Prefer:
`throw new InvalidReportTransitionError(...)`

## Input
Semua request divalidasi schema.

Jangan type-cast input tanpa validation.

## Database
Tidak ada raw SQL concatenation.

Gunakan transaction untuk multi-write kritis.

## Date
Simpan timestamp dalam UTC/timestamptz.
Format ke WIB pada presentation layer jika dibutuhkan.

## API DTO
Jangan return ORM entity langsung.

## Logging
Gunakan logger terstruktur.
Jangan `console.log` data sensitif pada production.

## React
- component kecil dan fokus
- hooks tidak digunakan untuk menyembunyikan business rule server
- key stabil
- no unnecessary effect
- loading/error state jelas

## CSS
Gunakan design tokens.
Hindari random hardcoded hex tersebar.

## Imports
Gunakan alias yang konsisten jika project mendukung.

## Tests
Nama test menjelaskan behavior.

Contoh:
`rejects officer attempt to mark report as completed`

## Dead Code
Hapus debug dan code yang tidak digunakan.

Jangan meninggalkan commented-out block besar.

## AI-generated Code Review
Sebelum menerima kode dari Codex:
- periksa naming
- hapus komentar berlebihan
- cek duplication
- cek auth
- cek test
- cek dependency baru
- cek placeholder/dummy
