# OOP Architecture SIPFAS

## 1. Tujuan

Dokumen ini menetapkan pola Object-Oriented Programming untuk implementasi SIPFAS agar codebase:

- modular
- mudah diuji
- mudah dipelihara
- tidak memiliki controller/service raksasa
- tidak bergantung langsung ke framework atau database
- lebih aman terhadap perubahan business rule
- lebih mudah dikembangkan oleh beberapa developer atau Codex

OOP di SIPFAS tidak berarti setiap data harus dibuat menjadi class. OOP digunakan terutama pada domain yang memiliki perilaku, aturan, dan state.

## 2. Prinsip Umum

Gunakan OOP untuk:

- entity dengan behavior
- domain rule
- service orchestration
- policy authorization
- abstraction repository
- integration abstraction
- state transition
- SLA calculation
- notification dispatch
- audit logging

Gunakan plain object/type/interface untuk:

- DTO
- API payload
- form schema
- simple configuration
- read-model/dashboard response

Hindari class jika hanya menjadi wadah data tanpa behavior.

## 3. Arsitektur Tingkat Tinggi

Struktur:

```text
Presentation Layer
    ↓
Application Layer
    ↓
Domain Layer
    ↓
Infrastructure Layer
```

### Presentation Layer

Isi:

- route handler
- controller
- server action
- page adapter

Tugas:

- menerima request
- mengambil actor/session
- validasi awal
- memanggil use case
- mengubah hasil menjadi HTTP response

Tidak boleh:

- query database langsung
- menentukan state transition
- menghitung SLA
- menentukan authorization sendiri

### Application Layer

Isi:

- use case
- application service
- command/query handler

Contoh:

- CreateReportService
- VerifyReportService
- AssignOfficerService
- SubmitWorkResultService
- ApproveWorkResultService

Tugas:

- mengatur alur use case
- memanggil domain object
- memanggil repository
- memanggil policy
- transaction boundary
- publish domain/application event

### Domain Layer

Isi:

- entity
- value object
- domain service
- policy
- domain event
- enum/state

Tidak boleh:

- import Prisma
- import HTTP framework
- import Next.js
- import UI library

### Infrastructure Layer

Isi:

- Prisma repository
- object storage
- Redis
- map provider
- email provider
- audit persistence
- logging implementation

## 4. Domain Modules

SIPFAS dibagi berdasarkan bounded/module domain:

```text
Identity
Reporting
Routing
Assignment
FieldOperation
Verification
SLA
Escalation
Notification
Audit
Analytics
```

Setiap module memiliki boundary sendiri.

## 5. Recommended Folder Structure

```text
src/
├── modules/
│   ├── identity/
│   │   ├── domain/
│   │   ├── application/
│   │   ├── infrastructure/
│   │   └── presentation/
│   │
│   ├── reporting/
│   │   ├── domain/
│   │   │   ├── entities/
│   │   │   ├── value-objects/
│   │   │   ├── policies/
│   │   │   ├── events/
│   │   │   └── repositories/
│   │   ├── application/
│   │   │   ├── services/
│   │   │   ├── commands/
│   │   │   ├── queries/
│   │   │   └── dto/
│   │   ├── infrastructure/
│   │   │   ├── repositories/
│   │   │   └── mappers/
│   │   └── presentation/
│   │       ├── controllers/
│   │       └── schemas/
│   │
│   ├── assignment/
│   ├── verification/
│   ├── sla/
│   └── notification/
│
├── shared/
│   ├── domain/
│   ├── application/
│   ├── infrastructure/
│   └── errors/
```

## 6. Entity Rules

Entity memiliki:

- identity
- lifecycle
- behavior

Contoh:

```ts
class Report {
  private status: ReportStatus;
  private priority: ReportPriority;

  constructor(
    private readonly id: string,
    private readonly citizenId: string,
    status: ReportStatus,
    priority: ReportPriority,
  ) {
    this.status = status;
    this.priority = priority;
  }

  startInspection() {
    if (this.status !== ReportStatus.SCHEDULED) {
      throw new InvalidReportTransitionError();
    }

    this.status = ReportStatus.FIELD_INSPECTION;
  }
}
```

Jangan:

```ts
report.status = "SELESAI";
```

dari arbitrary service/controller.

## 7. Value Object

Gunakan Value Object ketika data memiliki aturan sendiri.

Contoh:

- ReportNumber
- GeoCoordinate
- EmailAddress
- PhoneNumber
- SLATarget
- PhotoReference

Contoh:

```ts
class GeoCoordinate {
  constructor(
    readonly latitude: number,
    readonly longitude: number,
  ) {
    if (latitude < -90 || latitude > 90) {
      throw new Error("Invalid latitude");
    }

    if (longitude < -180 || longitude > 180) {
      throw new Error("Invalid longitude");
    }
  }
}
```

## 8. Application Service

Application service mengatur use case, bukan menyimpan seluruh business rule.

Contoh:

```ts
class StartInspectionService {
  constructor(
    private readonly reports: ReportRepository,
    private readonly policy: ReportPolicy,
    private readonly audit: AuditService,
  ) {}

  async execute(actor: Actor, reportId: string) {
    const report = await this.reports.getById(reportId);

    this.policy.assertOfficerCanWork(actor, report);

    report.startInspection();

    await this.reports.save(report);
    await this.audit.record(/* ... */);
  }
}
```

## 9. Repository

Domain menggunakan interface.

```ts
interface ReportRepository {
  getById(id: string): Promise<Report>;
  save(report: Report): Promise<void>;
}
```

Infrastructure:

```ts
class PrismaReportRepository implements ReportRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getById(id: string): Promise<Report> {
    // Map persistence model to domain entity.
  }

  async save(report: Report): Promise<void> {
    // Persist domain state.
  }
}
```

## 10. Mapper

Pisahkan:

- database model
- domain object
- API DTO

Jangan mengirim object ORM langsung ke client.

Contoh:

```text
PrismaReportModel
    ↓ mapper
Report Entity
    ↓ presenter
CitizenReportDTO
```

## 11. Policy

Authorization dan business authorization dipisahkan.

Contoh:

```ts
class ReportPolicy {
  assertCanRead(actor: Actor, report: Report) {}

  assertCanVerify(actor: Actor, report: Report) {}

  assertCanWork(actor: Actor, report: Report) {}

  assertCanApproveResult(actor: Actor, report: Report) {}
}
```

## 12. Domain Event

Gunakan event untuk efek samping setelah business action.

Contoh:

- ReportCreated
- ReportVerified
- OfficerAssigned
- WorkStarted
- WorkResultSubmitted
- WorkResultApproved
- ReportReopened

Notification dapat mendengar event.

Audit tetap dapat dibuat langsung pada transaction kritis jika dibutuhkan guarantee.

## 13. Dependency Rule

Domain tidak bergantung ke application.

Application tidak bergantung ke presentation.

Infrastructure boleh mengimplementasikan interface domain/application.

Arah dependency:

```text
Presentation → Application → Domain
Infrastructure → Domain/Application abstractions
```

## 14. Anti-Pattern yang Dilarang

### God Service

```text
ReportService
- login
- upload
- verify
- assign
- SLA
- export
- notification
```

Pisahkan berdasarkan use case/domain.

### Anemic Domain untuk Rule Kritis

Jika semua state rule berada di controller, domain kehilangan perlindungan.

### Framework Coupling

Domain entity tidak boleh menerima:

- Request
- Response
- PrismaClient
- NextRequest

### Inheritance Berlebihan

Jangan:

```text
User
  → Citizen
  → Admin
  → Supervisor
```

jika hanya role yang berbeda.

Gunakan role + policy.

### Static Global Service

Hindari service global yang sulit ditest.

Gunakan dependency injection.

## 15. Modul Interaksi

Contoh create report:

```text
CreateReportController
  ↓
CreateReportService
  ↓
ReportFactory
  ↓
ReportRepository
  ↓
PhotoStorage
  ↓
TimelineRepository
  ↓
NotificationPublisher
```

## 16. Security Benefit

OOP modular membantu security karena:

- authorization terpusat di policy
- state transition tidak dapat diubah sembarang
- infrastructure disembunyikan di abstraction
- file upload memiliki service khusus
- audit mudah diwajibkan
- testing domain lebih mudah

## 17. Definition of Done OOP

Feature dianggap mengikuti arsitektur jika:

- business rule tidak berada di controller
- domain tidak mengimpor framework
- repository memakai abstraction
- actor selalu diteruskan pada sensitive use case
- state transition melalui domain method
- output memakai DTO
- dependency dapat di-mock
- unit test domain tersedia
