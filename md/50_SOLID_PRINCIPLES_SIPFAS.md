# SOLID Principles SIPFAS

## 1. Tujuan

SOLID digunakan sebagai pedoman agar modul SIPFAS tidak saling bergantung secara berlebihan.

Tidak perlu menerapkan SOLID secara dogmatis. Tujuannya adalah code yang jelas dan aman untuk diubah.

# S: Single Responsibility Principle

Satu class memiliki satu alasan utama untuk berubah.

## Buruk

```ts
class ReportService {
  createReport() {}
  uploadPhoto() {}
  sendNotification() {}
  calculateSLA() {}
  exportExcel() {}
  hashPassword() {}
}
```

Class ini terlalu banyak tanggung jawab.

## Lebih baik

```text
CreateReportService
PhotoStorageService
NotificationService
SLAService
ReportExportService
PasswordHasher
```

## SIPFAS Rule

Pisahkan:

- report workflow
- storage
- auth
- notification
- SLA
- audit
- export

# O: Open Closed Principle

Module terbuka untuk extension tetapi tidak perlu sering dimodifikasi untuk variasi baru.

Contoh provider storage:

```ts
interface PhotoStorage {
  store(file: ValidatedImage): Promise<StoredPhoto>;
}
```

Implementasi:

- LocalPhotoStorage
- S3PhotoStorage

CreateReportService tidak berubah ketika storage production diganti.

## Contoh SLA

Jika SLA berubah hanya berupa konfigurasi, gunakan configuration repository.

Jangan membuat banyak subclass jika config sudah cukup.

# L: Liskov Substitution Principle

Implementation harus dapat menggantikan abstraction tanpa merusak behavior yang dijanjikan.

Contoh:

```ts
interface PhotoStorage {
  store(file: ValidatedImage): Promise<StoredPhoto>;
}
```

LocalPhotoStorage dan S3PhotoStorage harus:

- valid semantics sama
- return StoredPhoto yang konsisten
- throw error contract yang konsisten

Jangan membuat satu implementation diam-diam membuat file public sedangkan contract menganggap private.

## Repository Example

InMemoryReportRepository untuk test harus mengikuti semantic yang sama dengan PrismaReportRepository.

# I: Interface Segregation Principle

Jangan membuat interface terlalu besar.

## Buruk

```ts
interface SIPFASRepository {
  createUser();
  saveReport();
  assignOfficer();
  saveNotification();
  saveRating();
  exportData();
}
```

## Lebih baik

```ts
interface ReportRepository {}
interface UserRepository {}
interface AssignmentRepository {}
interface NotificationRepository {}
interface RatingRepository {}
```

Service hanya bergantung pada interface yang diperlukan.

# D: Dependency Inversion Principle

High-level business logic bergantung pada abstraction.

## Buruk

```ts
class VerifyReportService {
  constructor(private prisma: PrismaClient) {}
}
```

## Lebih baik

```ts
class VerifyReportService {
  constructor(
    private reports: ReportRepository,
    private audit: AuditRecorder,
  ) {}
}
```

Infrastructure mengimplementasikan abstraction.

# 2. SOLID pada Modul Reporting

CreateReportService:

Dependencies:

- ReportRepository
- CategoryRepository
- PhotoStorage
- Clock
- AuditRecorder

Tidak perlu dependency:

- UserExportService
- SupervisorDashboardService

# 3. SOLID pada Authorization

Jangan:

```ts
if (user.role === "ADMIN") { ... }
```

disebar di ratusan file.

Gunakan policy:

```ts
class ReportPolicy {
  assertCanVerify(actor, report) {}
}
```

Dengan begitu rule scope dapat berubah tanpa mengubah semua controller.

# 4. SOLID pada State

Report entity bertanggung jawab pada valid state transition.

Application service bertanggung jawab orchestration.

Repository bertanggung jawab persistence.

Controller bertanggung jawab transport.

Setiap layer memiliki responsibility berbeda.

# 5. SOLID pada Notification

Notification generation dan delivery dapat dipisah.

```text
NotificationService
   ↓
NotificationRepository
```

Jika nanti ada push/email:

```text
NotificationChannel
  ├── InternalChannel
  └── EmailChannel
```

Tetapi jangan menambah channel yang belum dibutuhkan.

# 6. SOLID pada Export

```ts
interface ReportExporter {
  export(data: ReportExportData): Promise<ExportFile>;
}
```

Implementasi:

- PdfReportExporter
- XlsxReportExporter

Export service memilih exporter.

# 7. SOLID pada MCP

MCP tool adapter tidak mengandung business logic.

Contoh:

```text
MCPApproveWorkResultTool
    ↓
ApproveWorkResultService
    ↓
ReportPolicy
    ↓
ReportRepository
```

Tool adapter dapat diganti tanpa mengubah business rule.

# 8. SOLID pada Testing

Dependency abstraction memungkinkan fake:

- FakeClock
- InMemoryReportRepository
- FakePhotoStorage
- FakeAuditRecorder

Test domain tidak memerlukan database asli.

# 9. Avoid Overengineering

Contoh overengineering:

- interface untuk function satu baris yang tidak pernah diganti
- factory untuk semua object sederhana
- abstract class 5 level
- event bus untuk setiap setter
- generic repository untuk semua table

Gunakan abstraction jika:

- ada boundary
- ada external dependency
- perlu test double
- ada variasi implementation
- melindungi domain dari framework

# 10. Code Review Checklist

### SRP

- Apakah class melakukan terlalu banyak hal?
- Apakah controller berisi business rule?

### OCP

- Apakah perubahan provider memerlukan ubah banyak service?

### LSP

- Apakah fake/test implementation memiliki behavior kontrak sama?

### ISP

- Apakah service bergantung pada method yang tidak dipakai?

### DIP

- Apakah domain/application mengimpor Prisma/SDK external langsung?

# 11. Modular Boundary Checklist

Sebuah module dianggap sehat jika:

- expose public API minimal
- internal class tidak diimport sembarang module
- dependency arah jelas
- tidak circular dependency
- data keluar melalui DTO/event
- authorization tidak dapat dilewati

# 12. Contoh Module Reporting

Public application API:

```ts
export {
  CreateReportService,
  GetReportService,
  VerifyReportService,
}
```

Internal:

```text
Report
ReportFactory
ReportPolicy
PrismaReportMapper
```

Jangan export seluruh internal file dari satu barrel jika tidak dibutuhkan.

# 13. Circular Dependency

Dilarang:

```text
Reporting → Assignment → Reporting
```

Jika kedua domain perlu komunikasi:

- gunakan ID/reference
- application orchestration
- domain event
- shared abstraction yang memang tepat

# 14. Final Rule

SOLID bukan target akhir.

Target akhir SIPFAS:

- business rule jelas
- class kecil dan fokus
- dependency terkendali
- perubahan aman
- testing mudah
- security policy konsisten
