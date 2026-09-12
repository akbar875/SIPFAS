# Domain Model SIPFAS

## 1. Tujuan

Dokumen ini menjelaskan object domain utama SIPFAS, tanggung jawab, relasi, dan behavior.

## 2. Aggregate Utama

Aggregate root utama:

- User
- Report
- Assignment
- Notification

Report menjadi aggregate paling penting.

## 3. User

### Entity: User

Property:

- id
- email
- role
- status
- createdAt
- lastLoginAt

Behavior:

- activate
- deactivate
- lock
- updateLastLogin

Jangan menaruh logic report pada User.

## 4. Actor

Untuk use case, gunakan Actor context.

```ts
type Actor = {
  userId: string;
  role: UserRole;
  departmentId?: string;
  divisionId?: string;
  permissions: string[];
};
```

Actor berasal dari session/server identity.

Tidak berasal dari request body.

## 5. CitizenProfile

Property:

- userId
- fullName
- phone

Behavior minimal.

Dapat berupa entity atau persistence profile sederhana.

## 6. OfficerProfile

Property:

- userId
- employeeCode
- departmentId
- divisionId
- teamName
- isAvailable

Behavior:

- activateAvailability
- deactivateAvailability

## 7. Report

### Aggregate Root: Report

Property:

- id
- reportNumber
- citizenId
- categoryId
- status
- priority
- departmentId
- divisionId
- timestamps
- SLA target
- overdue flag
- reopen count

Behavior:

- verify()
- requestMoreInformation()
- reject(reason)
- routeTo(department, division)
- setPriority(priority)
- schedule()
- startInspection()
- startWork()
- submitWorkResult()
- approveWorkResult()
- rejectWorkResult()
- markWaitingEvaluation()
- reopen()
- markOverdue()
- clearOverdueIfResolved()

## 8. Report Invariants

Invariant:

1. Report harus memiliki citizen.
2. Report number unik.
3. Status tidak dapat berubah sembarang.
4. Petugas tidak dapat menyelesaikan laporan.
5. Report hanya selesai melalui result verification.
6. Reopen harus memiliki reason.
7. Reject harus memiliki reason.
8. Deadline override harus diaudit.
9. Report tidak di-hard delete pada normal workflow.

## 9. ReportNumber

Value Object.

Format:

`LP-YYYY-XXXXXX`

Contoh:

`LP-2026-000125`

Behavior:

- validate format
- expose value

Generation dilakukan oleh service/factory dengan persistence-safe uniqueness.

## 10. GeoCoordinate

Value Object.

Property:

- latitude
- longitude

Invariant:

- latitude -90..90
- longitude -180..180

## 11. ReportLocation

Entity/value object tergantung persistence need.

Property:

- coordinate
- address
- landmark

## 12. ReportPhoto

Entity.

Property:

- id
- type
- storageKey
- thumbnailKey
- mimeType
- sizeBytes
- uploaderId
- createdAt

Behavior:

- validateType
- classify

Binary tidak berada dalam domain entity.

## 13. Category

Entity/master data.

Property:

- id
- code
- name
- defaultDepartment
- active

Behavior:

- activate
- deactivate

## 14. Department

Entity/master data.

Property:

- id
- code
- name
- active

## 15. Division

Property:

- id
- departmentId
- code
- name
- active

## 16. Assignment

Aggregate/entity.

Property:

- id
- reportId
- officerId
- teamName
- assignedBy
- assignedAt
- targetCompletionAt
- status
- endedAt

Behavior:

- activate
- complete
- cancel
- replace

Invariant:

satu report maksimal satu assignment aktif.

## 17. WorkResult

Entity/value object.

Property:

- reportId
- note
- beforePhotos
- progressPhotos
- afterPhotos
- submittedBy
- submittedAt

Invariant:

after photo minimal satu.

## 18. Verification

Entity.

Property:

- id
- reportId
- type
- decision
- verifiedBy
- reason
- createdAt

Behavior:

- approve
- reject
- requestRevision

## 19. SLA Target

Value Object.

Property:

- responseDeadline
- completionDeadline

Behavior:

- isResponseLate(now)
- isCompletionLate(now)

## 20. Escalation

Entity.

Property:

- id
- reportId
- level
- reason
- instruction
- createdBy
- createdAt
- resolvedAt

Behavior:

- resolve

## 21. FollowUp

Entity.

Property:

- id
- reportId
- citizenId
- reason
- description
- createdAt

Rule:

cooldown diperiksa service/policy.

## 22. Notification

Aggregate/entity.

Property:

- id
- userId
- type
- title
- message
- entityRef
- createdAt
- readAt

Behavior:

- markRead

## 23. Rating

Entity.

Property:

- reportId
- citizenId
- score
- comment
- createdAt

Invariant:

- score 1..5
- report selesai
- satu rating final per report

## 24. AuditLog

Infrastructure/domain record.

Property:

- actor
- action
- resource
- oldValue
- newValue
- requestId
- createdAt

Tidak boleh diedit melalui normal application workflow.

## 25. Domain Services

Gunakan domain service jika logic tidak cocok pada satu entity.

Contoh:

### SLAService

- calculateDeadline
- determineOverdue

### DuplicateReportService

- calculateCandidate
- evaluateDistance

### ReportNumberGenerator

- generate next safe number

### AssignmentPolicyService

- validate officer scope

## 26. Domain Events

Event:

- ReportCreated
- ReportVerified
- ReportRejected
- ReportRouted
- PriorityChanged
- OfficerAssigned
- InspectionStarted
- WorkStarted
- WorkResultSubmitted
- WorkResultApproved
- WorkResultRejected
- ReportReopened
- FollowUpSubmitted

## 27. Aggregate Boundaries

Jangan load seluruh graph sekaligus.

Contoh:

Report tidak harus berisi semua Notification.

Notification hanya mereferensikan report.

Assignment dapat menjadi entity terpisah dengan reportId.

## 28. Domain Model Rule

Object domain harus melindungi invariant meskipun dipanggil dari:

- Web API
- background job
- MCP
- test
- future mobile API

Business rule tidak boleh tergantung pada channel.
