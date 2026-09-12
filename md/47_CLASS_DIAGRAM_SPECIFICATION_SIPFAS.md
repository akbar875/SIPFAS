# Class Diagram Specification SIPFAS

## 1. Tujuan

Dokumen ini menjadi spesifikasi class diagram untuk implementasi OOP SIPFAS.

## 2. Core Classes

### User

Attributes:

- id: UserId
- email: EmailAddress
- role: UserRole
- status: UserStatus

Methods:

- activate()
- deactivate()
- lock()

### Report

Attributes:

- id: ReportId
- reportNumber: ReportNumber
- citizenId: UserId
- categoryId: CategoryId
- status: ReportStatus
- priority: ReportPriority
- location: ReportLocation
- slaTarget: SLATarget?

Methods:

- verify()
- reject(reason)
- routeTo()
- setPriority()
- schedule()
- startInspection()
- startWork()
- submitWorkResult()
- approveWorkResult()
- rejectWorkResult()
- reopen()

### ReportLocation

Attributes:

- coordinate: GeoCoordinate
- address: string?
- landmark: string?

### ReportPhoto

Attributes:

- id
- reportId
- type
- storageKey
- thumbnailKey

### Assignment

Attributes:

- id
- reportId
- officerId
- targetCompletionAt
- status

Methods:

- activate()
- complete()
- cancel()

### Verification

Attributes:

- id
- reportId
- type
- decision
- verifiedBy
- reason

### Escalation

Attributes:

- id
- reportId
- level
- reason
- resolvedAt

Methods:

- resolve()

### Notification

Methods:

- markRead()

## 3. Service Classes

### CreateReportService

Dependencies:

- ReportRepository
- CategoryRepository
- PhotoStorage
- TimelineRepository
- AuditService
- EventPublisher

### VerifyReportService

Dependencies:

- ReportRepository
- ReportPolicy
- DepartmentRepository
- AuditService
- EventPublisher

### AssignmentService

Dependencies:

- AssignmentRepository
- OfficerRepository
- ReportRepository
- AssignmentPolicy
- AuditService

### WorkExecutionService

Dependencies:

- ReportRepository
- AssignmentRepository
- ReportPolicy
- PhotoStorage
- AuditService

### WorkVerificationService

Dependencies:

- ReportRepository
- VerificationRepository
- ReportPolicy
- AuditService

### SLAService

Dependencies:

- SLAConfigurationRepository
- Clock

### EscalationService

Dependencies:

- ReportRepository
- EscalationRepository
- NotificationService
- Clock

## 4. Repository Interfaces

```ts
interface ReportRepository {
  findById(id: string): Promise<Report | null>;
  findByNumber(number: string): Promise<Report | null>;
  save(report: Report): Promise<void>;
}
```

```ts
interface AssignmentRepository {
  findActiveByReportId(reportId: string): Promise<Assignment | null>;
  save(assignment: Assignment): Promise<void>;
}
```

```ts
interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
}
```

## 5. Provider Interfaces

### PhotoStorage

```ts
interface PhotoStorage {
  store(input: ValidatedImage): Promise<StoredPhoto>;
  removeTemporary(key: string): Promise<void>;
  createReadUrl(key: string, expiresInSeconds: number): Promise<string>;
}
```

### Clock

```ts
interface Clock {
  now(): Date;
}
```

Production:
SystemClock.

Test:
FakeClock.

### IdGenerator

```ts
interface IdGenerator {
  generate(): string;
}
```

## 6. Policy Classes

### ReportPolicy

Methods:

- assertCanRead
- assertCanVerify
- assertCanAssign
- assertCanWork
- assertCanVerifyResult
- assertCanReopen

### AssignmentPolicy

Methods:

- assertOfficerActive
- assertOfficerWithinScope

## 7. Relations

```text
User 1 ------ 0..* Report
Report 1 ---- 1 ReportLocation
Report 1 ---- 1..* ReportPhoto
Report 1 ---- 0..* Assignment
Report 1 ---- 0..* Verification
Report 1 ---- 0..* Escalation
Report 1 ---- 0..* FollowUp
Report 1 ---- 0..* StatusHistory
User 1 ------ 0..* Notification
```

## 8. PlantUML Draft

```plantuml
@startuml

class User {
  -id
  -email
  -role
  -status
  +activate()
  +deactivate()
}

class Report {
  -id
  -reportNumber
  -status
  -priority
  +verify()
  +reject()
  +startInspection()
  +startWork()
  +submitWorkResult()
  +approveWorkResult()
  +reopen()
}

class ReportLocation
class ReportPhoto
class Assignment
class Verification
class Escalation
class FollowUp
class Notification

User "1" --> "0..*" Report : creates
Report "1" --> "1" ReportLocation
Report "1" --> "1..*" ReportPhoto
Report "1" --> "0..*" Assignment
Report "1" --> "0..*" Verification
Report "1" --> "0..*" Escalation
Report "1" --> "0..*" FollowUp
User "1" --> "0..*" Notification

@enduml
```

## 9. Class Diagram Rules

Diagram harus menunjukkan:

- entity
- service
- interface
- dependency
- cardinality

Jangan memasukkan:

- semua framework class
- seluruh React component
- seluruh DTO

Class diagram fokus pada domain dan application architecture.

## 10. Composition

ReportLocation dapat diperlakukan sebagai composition.

Jika Report dihapus secara legal/administratif melalui maintenance khusus, location ikut lifecycle report.

## 11. Dependency Arrow

Application service depends on repository interface.

Infrastructure repository implements interface.

Contoh:

```text
VerifyReportService
      ↓ depends
ReportRepository <<interface>>
      ↑ implements
PrismaReportRepository
```

## 12. Future Extension

Jika AI/MCP digunakan:

Tambahkan:

- MCPToolGateway
- MCPAuthorizationPolicy

Keduanya hanya memanggil application service.

Tidak langsung mengakses repository.
