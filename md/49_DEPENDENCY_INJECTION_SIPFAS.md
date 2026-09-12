# Dependency Injection SIPFAS

## 1. Tujuan

Dependency Injection digunakan agar class tidak membuat dependency sendiri.

Manfaat:

- mudah diuji
- modular
- provider dapat diganti
- mengurangi coupling
- lebih mudah mock/fake

## 2. Bad Example

```ts
class ReportService {
  private prisma = new PrismaClient();
  private storage = new S3Client();

  async create() {}
}
```

Masalah:

- sulit test
- coupling framework
- connection lifecycle sulit dikontrol
- sulit mengganti provider

## 3. Recommended

```ts
class CreateReportService {
  constructor(
    private readonly reports: ReportRepository,
    private readonly photos: PhotoStorage,
    private readonly clock: Clock,
    private readonly audit: AuditService,
  ) {}
}
```

Composition root:

```ts
const reportRepository = new PrismaReportRepository(prisma);
const photoStorage = new S3PhotoStorage(s3);
const clock = new SystemClock();

const createReportService = new CreateReportService(
  reportRepository,
  photoStorage,
  clock,
  auditService,
);
```

## 4. Composition Root

Semua concrete dependency dirakit di satu area.

Contoh:

```text
src/server/container/
  createContainer.ts
```

atau module factory.

Jangan menyebarkan `new Prisma...` ke banyak file.

## 5. Constructor Injection

Prefer constructor injection.

```ts
class SLAService {
  constructor(
    private readonly config: SLAConfigRepository,
    private readonly clock: Clock,
  ) {}
}
```

## 6. Interface Injection

Gunakan TypeScript interface/type.

Perhatikan interface hilang saat runtime.

Jika membutuhkan runtime DI container, gunakan token/symbol.

Namun manual DI lebih sederhana untuk MVP.

## 7. Manual DI

Direkomendasikan untuk awal.

Keuntungan:

- transparent
- sedikit magic
- mudah debug
- tidak butuh library tambahan

## 8. DI Container Library

Gunakan hanya jika dependency graph kompleks.

Jangan menambahkan library DI jika manual factory sudah cukup.

## 9. Scope Dependency

### Singleton-like application scope

- Prisma client
- logger
- storage client

### Request scope

- actor context
- request ID
- transaction context

### Transient

- use case service jika ringan

## 10. Actor Injection

Actor bukan global mutable.

Controller mengambil actor lalu meneruskan.

```ts
await verifyReportService.execute({
  actor,
  reportId,
  input,
});
```

Jangan menyimpan current user pada singleton service.

## 11. Clock Injection

Semua SLA menggunakan Clock abstraction.

Production:

```ts
class SystemClock implements Clock {
  now() {
    return new Date();
  }
}
```

Test:

```ts
class FakeClock implements Clock {
  constructor(private current: Date) {}

  now() {
    return this.current;
  }
}
```

Ini penting untuk test overdue.

## 12. Storage Injection

```ts
interface PhotoStorage {
  store(file: ValidatedImage): Promise<StoredPhoto>;
}
```

Implementation:

- LocalPhotoStorage
- S3PhotoStorage

## 13. Repository Injection

Use case hanya tahu interface.

Test dapat menggunakan:

- InMemoryReportRepository
- InMemoryAssignmentRepository

## 14. Notification Injection

Pisahkan:

- NotificationRepository
- NotificationPublisher

Jika future menggunakan queue, service tidak perlu banyak berubah.

## 15. Transaction Injection

Jika ORM membutuhkan transaction:

buat abstraction UnitOfWork atau transaction runner.

Contoh:

```ts
interface TransactionManager {
  run<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T>;
}
```

Jangan over-engineer jika Prisma transaction callback sudah dapat dibungkus sederhana.

## 16. Test Example

```ts
const reports = new InMemoryReportRepository();
const clock = new FakeClock(new Date("2026-09-10T08:00:00Z"));

const service = new CreateReportService(
  reports,
  fakePhotoStorage,
  clock,
  fakeAudit,
);
```

## 17. Security Benefit

DI membantu:

- mengganti provider raw dengan secure adapter
- memastikan semua service memakai policy yang sama
- menghindari hidden global client
- mengontrol privileged dependency

Contoh:
MCP tidak pernah menerima DatabaseClient.

MCP hanya menerima ApplicationService.

## 18. Forbidden

Jangan injection:

- raw Prisma client ke route handler jika business mutation
- raw filesystem ke domain
- current user melalui global variable
- secret manager ke entity
- database credential ke service yang tidak membutuhkan

## 19. Dependency Graph

```text
Controller
   ↓
UseCase
   ↓
Domain + Repository Interface
   ↓
Infrastructure implementation
```

## 20. Completion Gate

DI dianggap benar jika:

- dependency dapat diganti test double
- service tidak membuat DB client sendiri
- domain bebas infrastructure
- composition root jelas
- actor tidak global
- Clock injectable
