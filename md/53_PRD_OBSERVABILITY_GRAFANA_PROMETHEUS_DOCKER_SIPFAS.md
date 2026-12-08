# PRD Observability, Grafana, Prometheus, dan Docker SIPFAS

**Status:** Draft untuk review teknis  
**Tanggal:** 18 September 2026  
**Pemilik:** Tim SIPFAS / Platform  
**Target:** Staging dan Production  
**Dokumen terkait:** `README.md`, `infra/docker-compose.yml`, `md/09_DATABASE_SCHEMA_SIPFAS.md`, `md/24_DEPLOYMENT_DEVOPS_SIPFAS.md`, `md/26_OBSERVABILITY_AUDIT_LOG_SIPFAS.md`

## 1. Ringkasan keputusan

SIPFAS membutuhkan observability metrics dan alerting sebelum digunakan sebagai layanan production. Rancangan awal menggunakan:

- Prometheus untuk scraping dan penyimpanan metrics time-series.
- Alertmanager untuk routing, deduplikasi, silencing, dan pengiriman alert.
- Grafana untuk dashboard operasional.
- Docker Compose untuk local development dan single-host staging/production tahap awal.
- Provisioning Grafana melalui file yang disimpan di repository.
- Exporter untuk host/container dan dependency hanya jika dibutuhkan oleh deployment.

Prometheus dan Grafana bukan pengganti database, audit log, centralized log, backup, atau distributed tracing. Sistem harus tetap memiliki audit trail dan log terstruktur secara terpisah.

Prometheus memang dirancang untuk metrics numerik/time-series dan dapat mengirim alert ke Alertmanager. Grafana membaca data source seperti Prometheus untuk visualisasi. Dashboard dan data source Grafana akan diperlakukan sebagai configuration-as-code agar dapat direview dan direproduksi lintas environment.

Referensi resmi:

- [Prometheus overview](https://prometheus.io/docs/introduction/overview/)
- [Prometheus scrape configuration](https://prometheus.io/docs/introduction/first_steps/)
- [Prometheus alerting rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)
- [Grafana provisioning](https://grafana.com/docs/grafana/latest/administration/provisioning/)
- [Docker multi-stage builds](https://docs.docker.com/build/building/multi-stage/)
- [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)
- [Docker Compose production](https://docs.docker.com/compose/how-tos/production/)

## 2. Kondisi repository saat ini

### 2.1 Komponen aplikasi

Repository saat ini memiliki portal publik, portal internal, API Gateway NestJS, serta boundary service untuk identity, report, tracking, media, dan notification. Fitur yang perlu terlihat dalam metrics meliputi:

- pembuatan laporan publik dan idempotency;
- tracking ticket, recovery code, dan tracking session;
- upload media serta validasi MIME, extension, magic bytes, dan ukuran;
- reverse geocoding dengan optional Redis cache/rate limiter;
- verifikasi, penolakan, routing, priority, assignment, dynamic assignment;
- inspeksi lapangan, submit hasil, review, feedback publik, dan follow-up;
- audit activity dan notification delivery.

Wiring runtime saat ini masih memakai adapter in-memory pada [apps/api-gateway/src/api-gateway.module.ts](../apps/api-gateway/src/api-gateway.module.ts), termasuk report runtime, identity runtime, object storage, dan notification store. `createGeocodingRuntime()` dapat memakai Redis jika `REDIS_URL` tersedia, tetapi bagian utama aplikasi belum memakai database persistence sebagai runtime.

### 2.2 Infrastructure yang sudah ada

`infra/docker-compose.yml` saat ini hanya mendefinisikan:

- MySQL 8.4;
- RabbitMQ 4 dengan management plugin;
- Redis 7;
- volume dan healthcheck untuk ketiga dependency tersebut.

Belum ada Dockerfile untuk web, admin, API Gateway, atau service backend. Belum ada konfigurasi Prometheus, Grafana, Alertmanager, metrics endpoint, dashboard, atau alert rule.

### 2.3 Health check yang sudah ada

API menyediakan:

- `/health/live` untuk liveness;
- `/health/ready` untuk readiness.

Namun readiness saat ini belum melakukan koneksi nyata ke MySQL, Redis, RabbitMQ, atau object storage. Status `reportService` masih dikembalikan sebagai `ok` secara statis di [apps/api-gateway/src/health.controller.ts](../apps/api-gateway/src/health.controller.ts). Implementasi production harus mengganti status statis tersebut dengan dependency check yang timeout, aman, dan tidak mengembalikan secret.

### 2.4 Release gate database

TypeORM/MySQL dan beberapa migration sudah tersedia, tetapi runtime utama masih in-memory. Sebelum production:

1. persistence report, identity, tracking, media metadata, notification, audit, dan outbox harus durable;
2. migration dari database kosong harus lengkap dan dapat dijalankan otomatis;
3. pilihan MySQL versus PostgreSQL harus diputuskan dan dokumentasi diselaraskan;
4. RabbitMQ hanya boleh dimasukkan sebagai dependency wajib setelah publisher/consumer nyata tersedia;
5. backup dan restore database harus diuji.

Observability dapat dipasang sebelum persistence selesai untuk membantu development, tetapi deployment production tidak lulus hanya karena metrics dan dashboard sudah tersedia.

## 3. Problem statement

Operator belum dapat menjawab pertanyaan berikut secara cepat dan berbasis data:

- Apakah API publik atau portal internal sedang down?
- Endpoint mana yang lambat atau sering gagal?
- Apakah MySQL, Redis, RabbitMQ, atau object storage menjadi bottleneck?
- Apakah laporan baru menumpuk di tahap verifikasi atau assignment?
- Apakah SLA overdue meningkat?
- Apakah upload media gagal?
- Apakah percobaan login gagal atau forbidden request meningkat?
- Apakah proses restart menyebabkan kehilangan state karena adapter masih in-memory?

Tanpa metrics, dashboard, dan alert, masalah baru diketahui setelah pengguna melapor atau setelah operator memeriksa service secara manual.

## 4. Tujuan

### 4.1 Tujuan utama

- Menyediakan visibilitas availability, latency, error, dependency, dan workflow SIPFAS.
- Memberikan alert berbasis gejala yang berdampak pada pengguna.
- Memisahkan metrics teknis dari audit log dan data pribadi.
- Menjalankan monitoring secara reproducible melalui Docker dan configuration-as-code.
- Menjadikan health, metrics, dashboard, dan alert sebagai bagian dari release checklist.

### 4.2 Non-goals

- Mengganti database aplikasi dengan Prometheus.
- Menyimpan raw tracking ticket, email, nomor telepon, atau report ID sebagai label metrics.
- Menggunakan Grafana sebagai sistem audit resmi.
- Membuat distributed tracing penuh pada fase pertama.
- Membuat RabbitMQ sebagai message broker production sebelum service publisher/consumer tersedia.
- Menyelesaikan seluruh migrasi persistence dalam PRD ini.

## 5. Arsitektur target

```text
                         ┌──────────────────────┐
                         │   Grafana Dashboard  │
                         │  Prometheus data src │
                         └──────────┬───────────┘
                                    │ PromQL
                                    │
┌──────────────┐  /metrics  ┌───────▼────────┐  alerts  ┌──────────────┐
│ SIPFAS API   ├───────────►│  Prometheus    ├────────►│ Alertmanager │
│ API Gateway  │            │ scrape + rules │         │ notifications│
└──────┬───────┘            └───────┬────────┘         └──────────────┘
       │                            │
       │ health/readiness            │ exporters / scrape targets
       ▼                            ▼
┌──────────────┐             ┌─────────────────────────────┐
│ MySQL/Redis/ │             │ node/container/dependency   │
│ RabbitMQ     │             │ metrics jika diperlukan    │
└──────────────┘             └─────────────────────────────┘
```

### 5.1 Prinsip deployment

- Metrics endpoint hanya dapat diakses dari network monitoring/internal.
- Prometheus, Grafana, dan Alertmanager tidak boleh diekspos langsung ke public internet tanpa authentication dan network policy.
- Dashboard, data source, alert rule, dan scrape config harus version-controlled.
- Local development boleh menggunakan Compose tunggal.
- Staging/production menggunakan file overlay khusus, misalnya `compose.production.yaml`, agar port, secret, restart policy, network, dan volume tidak tercampur dengan development.
- Dependency readiness memakai `healthcheck` dan `depends_on.condition: service_healthy` bila service dijalankan dalam Compose. `depends_on` saja tidak cukup untuk menjamin database sudah menerima koneksi.

## 6. Functional requirements

### 6.1 Application metrics

**OBS-001 — Metrics endpoint**  
API Gateway wajib menyediakan endpoint metrics internal yang mengembalikan format Prometheus. Endpoint tidak boleh berada di jalur public report/tracking dan tidak boleh membutuhkan cookie user.

**OBS-002 — HTTP metrics**  
Setiap request API harus dapat diukur dengan counter, histogram latency, dan in-flight request.

**OBS-003 — Dependency metrics**  
Aplikasi harus melaporkan keberhasilan/kegagalan koneksi dan operasi MySQL, Redis, RabbitMQ, reverse geocoder, dan object storage sesuai dependency yang benar-benar diaktifkan pada environment.

**OBS-004 — Domain metrics**  
Report creation, verification, assignment, workflow result, follow-up, feedback, upload, notification, dan recovery flow harus memiliki metrics agregat tanpa PII.

**OBS-005 — Build metadata**  
Metrics harus mengidentifikasi service, environment, versi build, dan commit deployment agar dashboard dapat dikaitkan dengan release.

### 6.2 Prometheus

**PROM-001 — Scrape configuration**  
Prometheus harus memiliki job terpisah minimal untuk API Gateway, Prometheus sendiri, dan exporter yang benar-benar dipakai.

**PROM-002 — Rule evaluation**  
Prometheus harus mengevaluasi recording rule dan alert rule dengan interval yang konsisten, disarankan 15 detik untuk staging awal.

**PROM-003 — Retention**  
Retention default staging ditetapkan 15 hari dan harus dapat diubah melalui konfigurasi environment. Production harus menentukan retention berdasarkan kapasitas disk, kebutuhan incident investigation, dan kebijakan organisasi.

**PROM-004 — Alert routing**  
Prometheus mengirim alert ke Alertmanager. Alertmanager menangani grouping, deduplication, silencing, inhibition, dan notification channel.

### 6.3 Grafana

**GRAF-001 — Provision data source**  
Prometheus menjadi data source default dan dikonfigurasi melalui file provisioning.

**GRAF-002 — Provision dashboard**  
Dashboard disimpan sebagai JSON atau format as-code di repository. Dashboard tidak boleh hanya dibuat manual di UI production.

**GRAF-003 — Dashboard access**  
Grafana wajib menggunakan authentication, role separation, dan password/secret dari environment atau secret manager.

**GRAF-004 — Dashboard minimum**  
Release observability harus menyediakan dashboard Overview, API Performance, Dependencies, Workflow/SLA, dan Security/Traffic.

### 6.4 Docker

**DOCKER-001 — Application images**  
Web, admin, dan API Gateway harus memiliki image buildable yang immutable. Image production tidak boleh mount source code dari host.

**DOCKER-002 — Multi-stage build**  
Image frontend dan backend menggunakan multi-stage build agar compiler, package manager cache, dan test tooling tidak ikut masuk ke runtime image.

**DOCKER-003 — Healthcheck**  
Setiap container aplikasi memiliki healthcheck yang sesuai perannya. Healthcheck tidak boleh hanya memeriksa proses hidup jika service memiliki dependency wajib.

**DOCKER-004 — Non-root runtime**  
Container aplikasi dan observability harus berjalan sebagai user non-root jika image dan kebutuhan operasional memungkinkan.

**DOCKER-005 — Secrets**  
Credential database, Grafana admin, HMAC secret, dan notification webhook tidak boleh di-hardcode di Compose, source, dashboard, atau image.

**DOCKER-006 — Persistent volumes**  
Prometheus dan Grafana harus memakai volume terpisah. Database juga memakai volume terpisah dengan prosedur backup/restore yang terdokumentasi.

## 7. Metrics contract

### 7.1 Label yang diperbolehkan

Label dibatasi pada nilai dengan cardinality rendah:

- `service`
- `environment`
- `method`
- `route` menggunakan route template, bukan raw URL
- `status_code`
- `dependency`
- `operation`
- `result`
- `role` hanya jika jumlah role tetap kecil dan tidak berisi user identifier

### 7.2 Label yang dilarang

Jangan menggunakan:

- raw tracking ticket atau token;
- session ID;
- report ID atau report number;
- user ID, email, nomor telepon;
- request ID sebagai label;
- query string atau path berisi identifier;
- alamat lengkap atau koordinat individual;
- error message mentah yang tidak terkontrol.

Cardinality tinggi dapat meningkatkan penggunaan memory metrics dan menurunkan kualitas query. Data PII juga tidak boleh dipindahkan ke label hanya demi kemudahan filtering.

### 7.3 Metrics minimum

| Metric | Jenis | Label utama | Tujuan |
|---|---|---|---|
| `sipfas_http_requests_total` | Counter | service, method, route, status_code | Request rate dan error rate |
| `sipfas_http_request_duration_seconds` | Histogram | service, method, route | p50/p95/p99 latency |
| `sipfas_http_requests_in_flight` | Gauge | service | Beban request aktif |
| `sipfas_dependency_up` | Gauge | dependency | Status dependency |
| `sipfas_dependency_operation_total` | Counter | dependency, operation, result | Error dependency |
| `sipfas_db_query_duration_seconds` | Histogram | operation | Query latency |
| `sipfas_media_uploads_total` | Counter | purpose, result | Upload sukses/gagal |
| `sipfas_auth_attempts_total` | Counter | flow, result | Login/recovery failure |
| `sipfas_report_events_total` | Counter | event, result | Aktivitas report agregat |
| `sipfas_workflow_pending` | Gauge | stage, scope | Queue pekerjaan |
| `sipfas_sla_overdue_reports` | Gauge | scope, priority | Laporan melewati SLA |
| `sipfas_notification_delivery_total` | Counter | type, result | Delivery/idempotency notification |
| `sipfas_outbox_pending` | Gauge | event_type | Event yang belum terkirim |
| `sipfas_build_info` | Gauge | service, version, commit, environment | Korelasi metrics ke deployment |

Metrics runtime Node seperti CPU, memory heap, event loop, dan process uptime dapat ditambahkan melalui library instrumentation, tetapi harus tetap dibatasi agar tidak menghasilkan label berlebihan.

## 8. Dashboard Grafana

### 8.1 SIPFAS Overview

Panel minimum:

- availability API;
- request rate;
- error rate 4xx dan 5xx;
- p95 latency;
- active alerts;
- service restart;
- dependency status;
- laporan masuk per interval;
- overdue count;
- outbox pending.

### 8.2 API Performance

Panel minimum:

- request rate per route template;
- latency p50/p95/p99;
- top 5 route dengan 5xx;
- top 5 route paling lambat;
- in-flight request;
- payload/upload failure;
- rate limit response.

### 8.3 Dependency Health

Panel minimum:

- MySQL availability dan query latency;
- connection pool/error;
- Redis availability, command error, cache hit/miss bila tersedia;
- RabbitMQ queue depth, publish/consume rate, unacked messages bila RabbitMQ sudah digunakan;
- geocoding success, timeout, rate limited;
- object storage success/failure.

### 8.4 Workflow dan SLA

Panel minimum:

- laporan menunggu verifikasi;
- laporan menunggu routing/assignment;
- assignment aktif;
- hasil kerja menunggu review;
- feedback/follow-up masuk;
- overdue per priority dan scope;
- umur antrean tertua;
- notification/outbox pending.

### 8.5 Security dan traffic

Panel minimum:

- login sukses/gagal;
- recovery challenge sukses/gagal;
- forbidden request;
- invalid tracking ticket;
- media rejected berdasarkan reason;
- request spike;
- suspicious rate-limit pattern.

Panel keamanan hanya menampilkan agregat. Detail investigasi tetap melalui audit log dan sistem incident response.

## 9. Alert rules awal

Threshold berikut adalah baseline yang harus dikalibrasi setelah staging memiliki traffic nyata.

| Alert | Kondisi awal | Severity | Tindakan |
|---|---|---|---|
| `SIPFASApiTargetDown` | target API tidak ter-scrape 2 menit | critical | Cek container/API dan network |
| `SIPFASReadinessFailed` | readiness gagal 2 menit | critical | Cek dependency wajib |
| `SIPFASApiHigh5xxRate` | 5xx > 5% selama 5 menit | critical | Cek release dan dependency |
| `SIPFASApiHighLatency` | p95 > 1.5 detik selama 10 menit | warning | Cek route, DB, dan resource |
| `SIPFASDatabaseDown` | DB dependency tidak sehat 2 menit | critical | Cek DB, credential, network |
| `SIPFASDatabaseSlow` | p95 query melewati threshold baseline | warning | Cek query/index/connection pool |
| `SIPFASRedisDown` | Redis tidak tersedia 2 menit | warning/critical | Critical jika rate limit/cache wajib |
| `SIPFASRabbitBacklog` | queue depth atau unacked message melewati threshold | warning | Cek consumer dan retry |
| `SIPFASMediaUploadFailure` | upload gagal > 10% selama 10 menit | warning | Cek validation, body limit, storage |
| `SIPFASSlaOverdueSpike` | overdue naik di atas baseline yang disepakati | warning | Eskalasi ke operator workflow |
| `SIPFASOutboxStuck` | outbox pending tidak berkurang selama 10 menit | critical | Cek publisher/consumer dan retry |
| `SIPFASContainerRestartLoop` | container restart berulang | critical | Cek crash log dan resource |
| `SIPFASDiskLow` | disk host/volume < 20% | warning | Cleanup, retention, atau scale storage |

Alert harus berorientasi pada gejala yang berdampak ke pengguna. Setiap alert production wajib memiliki owner, severity, runbook, dan notification channel.

## 10. Rancangan Docker Compose

### 10.1 Service target

Development/staging Compose minimal:

```text
web
admin
api-gateway
mysql
redis
rabbitmq
prometheus
alertmanager
grafana
```

Exporter berikut bersifat optional sesuai deployment:

```text
node-exporter       # host metrics Linux
cadvisor            # container metrics
mysqld-exporter     # jika metrics MySQL aplikasi belum cukup
redis-exporter      # jika metrics Redis detail diperlukan
```

RabbitMQ memiliki management endpoint sendiri, tetapi itu tidak menggantikan dashboard Grafana atau alert routing.

### 10.2 Network dan port

- API, web, dan admin boleh memiliki port host sesuai kebutuhan local/staging.
- MySQL, Redis, dan RabbitMQ tidak diekspos ke public host pada production.
- Prometheus dan Alertmanager sebaiknya hanya berada di internal network.
- Grafana boleh memakai reverse proxy/HTTPS atau hanya internal VPN.
- Port host Grafana tidak boleh bentrok dengan API Gateway port 3000; gunakan port mapping tersendiri pada local, misalnya `3003:3000`.
- RabbitMQ management port hanya dibuka pada development atau jaringan operator.

### 10.3 Health dan startup

- MySQL, Redis, dan RabbitMQ memiliki healthcheck.
- API Gateway memiliki liveness dan readiness.
- Compose memakai dependency condition yang menunggu `service_healthy` untuk dependency yang wajib.
- Startup order tidak dianggap sebagai pengganti retry dan reconnect di aplikasi.
- Restart policy production ditentukan per service dan tidak boleh menyebabkan restart loop tanpa alert.

### 10.4 Storage dan retention

- Prometheus memiliki volume metrics.
- Grafana memiliki volume/configuration provisioning.
- Alertmanager memiliki volume jika silences dan state perlu dipertahankan.
- Retention metrics dan log berbeda dari retention audit log.
- Volume observability harus masuk backup policy jika kebutuhan audit/incident investigation mengharuskannya.

## 11. Struktur file target

Struktur berikut adalah target implementasi, bukan perubahan yang dilakukan oleh PRD ini:

```text
infra/
  compose.yaml
  compose.observability.yaml
  compose.production.yaml
  Dockerfile.api
  Dockerfile.web
  Dockerfile.admin
  observability/
    prometheus/
      prometheus.yml
      rules/
        sipfas-alerts.yml
        sipfas-recording-rules.yml
    alertmanager/
      alertmanager.yml
    grafana/
      provisioning/
        datasources/prometheus.yml
        dashboards/providers.yml
      dashboards/
        sipfas-overview.json
        sipfas-api-performance.json
        sipfas-dependencies.json
        sipfas-workflow-sla.json
        sipfas-security.json
```

## 12. Security dan privacy requirements

- `/metrics` tidak boleh dapat diakses dari portal publik.
- Grafana wajib memiliki authentication dan role permission.
- Credential Grafana, Alertmanager webhook, database, dan broker disimpan melalui environment/secret manager.
- Dashboard tidak boleh menampilkan raw PII.
- Request path harus dinormalisasi ke route template.
- Error label harus berupa kategori allow-list, bukan error string mentah.
- Metrics tidak boleh memuat tracking ticket, session token, cookie, authorization header, atau raw request body.
- Prometheus dan Grafana tidak boleh menjadi tempat penyimpanan audit event detail.
- Management UI RabbitMQ dan endpoint admin observability harus dibatasi ke network operator.

## 13. Rollout plan

### Phase 0 — Baseline dan keputusan arsitektur

- Putuskan MySQL atau PostgreSQL dan selaraskan dokumentasi.
- Inventaris dependency wajib per environment.
- Selesaikan schema/migration dari database kosong.
- Definisikan SLO API, workflow, dan SLA.
- Tetapkan owner alert dan runbook.

### Phase 1 — Instrumentation API

- Tambahkan metrics endpoint internal.
- Tambahkan HTTP metrics dan build info.
- Tambahkan dependency metrics dan domain metrics prioritas.
- Tambahkan readiness check nyata dengan timeout.
- Pastikan label tidak mengandung PII/high-cardinality identifier.

### Phase 2 — Prometheus dan Alertmanager

- Tambahkan scrape config.
- Tambahkan recording rules.
- Tambahkan alert rules prioritas.
- Uji alert dengan fault injection terkontrol.

### Phase 3 — Grafana dan Docker

- Tambahkan image API/web/admin.
- Tambahkan Compose observability overlay.
- Provision data source dan dashboard.
- Tambahkan volume, network isolation, non-root runtime, dan secret handling.
- Uji restart dan recovery container.

### Phase 4 — Production hardening

- Tambahkan exporter yang diperlukan.
- Tambahkan centralized log dan tracing jika incident membutuhkan korelasi lintas service.
- Uji backup/restore metrics configuration dan Grafana state.
- Uji runbook, notification channel, dan on-call rotation.

## 14. Acceptance criteria

Implementasi dianggap memenuhi PRD jika:

1. `docker compose config` berhasil tanpa secret hardcoded.
2. Container web, admin, API, dan dependency dapat start pada staging.
3. `/health/live` dan `/health/ready` memiliki semantik yang berbeda dan readiness memvalidasi dependency wajib.
4. Endpoint metrics hanya dapat diakses dari network monitoring.
5. Prometheus berhasil men-scrape API dan seluruh target wajib memiliki `up == 1`.
6. Grafana otomatis memiliki Prometheus data source setelah startup.
7. Lima dashboard minimum tersedia melalui provisioning dan tersimpan di repository.
8. Alert API down, high 5xx, high latency, DB down, Redis/Rabbit failure, outbox stuck, dan disk low berhasil diuji.
9. Tidak ada tracking ticket, PII, session ID, report ID, atau request ID sebagai label metrics.
10. Prometheus, Grafana, Alertmanager, database, dan broker tidak memakai credential default pada staging/production.
11. Container restart tidak menghapus data database, metrics, dashboard provisioning, atau state penting.
12. Persistence aplikasi tidak lagi bergantung pada `Map`/in-memory untuk release production.
13. Typecheck, unit test, integration test, smoke test, dan observability smoke test tercatat di CI.

## 15. Risiko dan keputusan yang masih diperlukan

| Risiko/keputusan | Dampak | Pemilik keputusan |
|---|---|---|
| Runtime masih in-memory | Data hilang saat restart dan metrics bisnis tidak durable | Backend/Architecture |
| Dokumentasi menyebut PostgreSQL, kode memakai MySQL | Migration dan operational tooling tidak konsisten | Architecture |
| RabbitMQ belum dipakai aplikasi | Queue metrics belum bermakna | Backend/Platform |
| Object storage masih in-memory | Upload health production belum representatif | Backend/Platform |
| Threshold alert belum berbasis baseline | False positive/negative | SRE/Operations |
| Single-host Compose | Single point of failure | Infrastructure |
| Prometheus local storage | Retention dan durability terbatas | Infrastructure |
| Dashboard manual di UI | Drift antar environment | Platform |

## 16. Definition of done

PRD ini selesai diimplementasikan ketika metrics, scrape config, alert rules, dashboards, Docker images, Compose overlay, security controls, runbook, dan acceptance test telah tersedia serta deployment production gate pada bagian database/persistence sudah terpenuhi.

Dokumen ini sendiri hanya merupakan requirement dan rancangan. Tidak ada source code aplikasi yang diubah sebagai bagian dari pembuatan dokumen ini.
