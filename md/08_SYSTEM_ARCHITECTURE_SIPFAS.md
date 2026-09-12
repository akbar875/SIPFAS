# System Architecture SIPFAS

## Tujuan
Dokumen ini menentukan arsitektur teknis SIPFAS agar implementasi frontend, backend, database, storage, scheduler, peta, dan audit konsisten.

## Arsitektur awal
Gunakan modular monolith untuk versi pertama. Satu aplikasi menangani UI dan API, tetapi domain dipisahkan secara modular agar mudah dirawat.

Komponen utama:
- Web client untuk Masyarakat, Admin, Petugas, dan Supervisor.
- Application server untuk authentication, authorization, workflow laporan, SLA, assignment, verifikasi, dan notifikasi.
- PostgreSQL untuk data terstruktur.
- Private object storage untuk foto.
- Map provider untuk pemilihan dan visualisasi lokasi.
- Scheduled worker untuk overdue, cleanup, dan pekerjaan berkala.
- Centralized logging dan monitoring.

## Layer
Urutan logis:
`UI → Route/API → Validation → Authentication → Authorization → Service → Domain → Repository → Database/Storage`

Business rule tidak boleh hanya berada di UI.

## Domain
Identity:
User, Role, Session, PasswordReset.

Reporting:
Report, Category, Location, Photo, Timeline.

Routing:
Department, Division, Authority.

Operations:
Assignment, Officer, WorkResult.

Governance:
SLA, Escalation, Verification, Reopen, FollowUp.

Communication:
Internal Notification.

Security:
AuditLog, SecurityEvent.

## Contoh alur submit laporan
1. User login sebagai Masyarakat.
2. Client mengirim kategori, deskripsi, lokasi, dan referensi foto.
3. Server memvalidasi session dan role.
4. Schema validator memeriksa input.
5. Upload service memastikan file valid.
6. Report service membuat nomor laporan.
7. Database transaction menyimpan report, location, photo reference, dan timeline.
8. Notification service membuat notifikasi internal.
9. API mengembalikan DTO aman.

## Deployment topology
Minimal production:
- reverse proxy atau load balancer
- aplikasi
- PostgreSQL
- private object storage
- scheduled worker
- monitoring
- backup

Jika skala bertambah:
- multiple app instance
- Redis untuk rate limit/cache/session jika diperlukan
- managed PostgreSQL
- CDN hanya untuk asset yang aman dipublikasikan

## Prinsip
- stateless app server jika memungkinkan
- server-side authorization
- typed contract
- transaction untuk perubahan multi-table
- private storage
- auditability
- config per environment
- no hardcoded secret
- no hidden bypass
