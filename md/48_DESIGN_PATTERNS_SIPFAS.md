# Design Patterns SIPFAS

## 1. Tujuan

Gunakan design pattern hanya jika menyelesaikan masalah nyata.

Jangan memakai pattern hanya agar code terlihat kompleks.

## 2. Repository Pattern

Digunakan untuk memisahkan domain/application dari database.

Interface:

```ts
interface ReportRepository {
  findById(id: string): Promise<Report | null>;
  save(report: Report): Promise<void>;
}
```

Implementation:

```ts
class PrismaReportRepository implements ReportRepository {}
```

Manfaat:

- unit test mudah
- ORM dapat diganti
- domain tidak bergantung Prisma

## 3. Service / Use Case Pattern

Satu service fokus ke satu workflow.

Contoh:

- CreateReportService
- VerifyReportService
- AssignOfficerService
- SubmitWorkResultService
- ApproveWorkResultService

Hindari `ReportService` dengan 50 method jika terlalu besar.

## 4. Strategy Pattern

Cocok untuk SLA berbeda berdasarkan priority.

```ts
interface SLAStrategy {
  calculate(createdAt: Date): SLATarget;
}
```

Implementasi:

- EmergencySLAStrategy
- HighSLAStrategy
- MediumSLAStrategy
- LowSLAStrategy

Namun jika logic sangat sederhana, konfigurasi table lebih baik daripada empat class.

Gunakan pattern hanya jika behavior benar-benar berbeda.

## 5. State Pattern

State Pattern dapat dipakai untuk report workflow kompleks.

Namun tidak wajib jika state machine map sederhana sudah cukup.

Option sederhana:

```ts
allowedTransitions[from].includes(to)
```

Option class:

```ts
interface ReportState {
  startInspection(report: Report): void;
}
```

Pilih berdasarkan kompleksitas.

## 6. Factory Pattern

Gunakan untuk membuat Report yang valid.

```ts
class ReportFactory {
  create(input: CreateReportInput): Report {}
}
```

Factory dapat:

- generate ID
- set initial status
- validate initial invariant
- attach report number

## 7. Adapter Pattern

Gunakan untuk integrasi luar.

Contoh:

```text
PhotoStorage interface
    ↓
S3PhotoStorage
LocalPhotoStorage
```

Map provider:

```text
GeocodingProvider
    ↓
NominatimProvider
ProviderX
```

## 8. Policy Pattern

Authorization menggunakan policy object.

```ts
class ReportPolicy {
  canRead(actor, report)
  canVerify(actor, report)
}
```

Policy tidak hanya melihat role.

Juga:

- ownership
- department scope
- assignment
- report state

## 9. Observer / Domain Event Pattern

Saat report berubah status:

```text
ReportVerified
   ↓
NotificationHandler
AuditHandler
AnalyticsHandler
```

Jangan membuat semua efek samping di entity.

## 10. Command Pattern

Use case mutation dapat dimodelkan sebagai command.

Contoh:

```ts
type VerifyReportCommand = {
  actor: Actor;
  reportId: string;
  categoryId: string;
  departmentId: string;
};
```

Handler:

`VerifyReportHandler`.

Berguna jika aplikasi berkembang.

Tidak wajib pada MVP jika service sederhana sudah cukup.

## 11. Query Object Pattern

Untuk filter laporan kompleks:

```ts
class ReportSearchCriteria {
  status?
  priority?
  categoryId?
  departmentId?
  dateRange?
}
```

Repository menerima criteria.

Hindari function dengan 15 parameter.

## 12. Specification Pattern

Bisa dipakai untuk kondisi reusable.

Contoh:

- IsOverdue
- IsHighPriority
- CanCitizenFollowUp

Gunakan jika rule mulai digunakan banyak tempat.

## 13. Null Object

Tidak perlu dipaksakan.

Untuk optional provider, lebih jelas menggunakan explicit nullable/result jika behavior kosong dapat menyembunyikan error.

## 14. Builder Pattern

Berguna terutama untuk test object.

```ts
const report = new ReportBuilder()
  .withStatus(ReportStatus.IN_PROGRESS)
  .withPriority(ReportPriority.HIGH)
  .build();
```

Jangan gunakan builder untuk object sederhana.

## 15. Decorator Pattern

Dapat digunakan untuk cross-cutting concern:

- logging
- metrics
- caching

Namun middleware/interceptor framework mungkin lebih tepat.

## 16. Chain of Responsibility

Cocok untuk validation pipeline kompleks:

```text
Auth
→ Authorization
→ Validation
→ RateLimit
→ BusinessRule
```

Framework middleware dapat memenuhi kebutuhan ini.

## 17. Dependency Inversion

Application bergantung pada abstraction.

Contoh:

```ts
class NotificationService {
  constructor(private readonly repository: NotificationRepository) {}
}
```

Bukan:

```ts
class NotificationService {
  private prisma = new PrismaClient();
}
```

## 18. Patterns yang Tidak Direkomendasikan secara Default

- Singleton global mutable
- Active Record di domain jika menyebabkan coupling tinggi
- Service Locator
- Deep inheritance
- Generic BaseRepository yang menyembunyikan domain semantics
- Event bus untuk semua hal sederhana

## 19. Pattern Decision Table

| Masalah | Pattern |
|---|---|
| Pisahkan DB | Repository |
| Buat entity valid | Factory |
| Provider berbeda | Adapter |
| Authorization | Policy |
| Side effect setelah event | Observer/Event |
| Workflow mutation | Use Case/Command |
| Filter kompleks | Query Object |
| Dependency testable | Dependency Injection |

## 20. Rule

Pattern harus membuat code:

- lebih jelas
- lebih testable
- lebih aman

Jika pattern justru menambah boilerplate tanpa manfaat, jangan dipakai.
