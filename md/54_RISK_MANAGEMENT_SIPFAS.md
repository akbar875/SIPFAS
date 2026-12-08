# Manajemen Risiko SIPFAS

## 1. Tujuan dan Keputusan Saat Ini

Dokumen ini menjadi risk register awal SIPFAS dan menghubungkan risiko dengan kontrol, pemilik, target penanganan, bukti verifikasi, serta keputusan rilis.

Status penilaian awal: **24 September 2026**. Pembaruan treatment repository: **27 September 2026**.

Keputusan saat ini:

- sistem dapat digunakan untuk development dan pengujian lokal;
- sistem belum layak dipromosikan ke production;
- production release diblokir terutama oleh risiko kehilangan data, belum adanya backup/restore nyata, identitas dan sesi yang belum durable, belum adanya MFA akun privileged, serta belum adanya security gate dan E2E otomatis;
- hasil ini adalah penilaian terhadap repository saat ini, bukan sertifikasi keamanan atau penetration test.

## 2. Ruang Lingkup

Penilaian mencakup:

- portal publik `apps/web`;
- portal internal `apps/admin`;
- API gateway dan seluruh service pada `apps/`;
- data laporan, lokasi, foto, kontak pelapor, tracking ticket, sesi internal, notifikasi, dan audit log;
- MySQL, Redis, RabbitMQ, object storage, observability, konfigurasi, deployment, backup, dan proses rilis;
- risiko keamanan, privasi, operasional, ketersediaan, integritas data, performa, supply chain, dan tata kelola.

Di luar penilaian ini:

- penetration test terhadap deployment yang hidup;
- audit konfigurasi cloud, firewall, TLS, IAM, dan secret manager production;
- validasi kepatuhan hukum oleh pejabat atau penasihat hukum;
- load test dengan volume produksi;
- uji restore dari backup production.

## 3. Metode Penilaian

Pendekatan mengikuti siklus ISO 31000 secara praktis: identifikasi, analisis, evaluasi, treatment, monitoring, dan komunikasi risiko. Threat model, NFR, baseline security, vulnerability management, incident response, dan backup SIPFAS tetap menjadi dokumen pendukung.

### 3.1 Skala kemungkinan

| Nilai | Level | Kriteria praktis |
|---:|---|---|
| 1 | Jarang | Membutuhkan kondisi luar biasa dan belum pernah terlihat. |
| 2 | Kecil | Dapat terjadi, tetapi kontrol dan kondisi saat ini membuatnya tidak umum. |
| 3 | Mungkin | Realistis terjadi dalam siklus operasi sistem. |
| 4 | Besar | Sangat mungkin terjadi jika sistem digunakan sebagaimana kondisi saat ini. |
| 5 | Hampir pasti | Sudah melekat pada desain/runtime saat ini atau akan terjadi berulang. |

### 3.2 Skala dampak

| Nilai | Level | Kriteria praktis |
|---:|---|---|
| 1 | Tidak signifikan | Tidak memengaruhi layanan utama atau data penting. |
| 2 | Minor | Gangguan terbatas, pemulihan mudah, tanpa paparan data sensitif. |
| 3 | Sedang | Sebagian pengguna/fitur terdampak dan membutuhkan tindakan terkoordinasi. |
| 4 | Besar | Layanan utama terganggu, integritas data diragukan, atau ada paparan data terbatas. |
| 5 | Kritis | Kehilangan data utama, kompromi akun privileged, paparan PII luas, atau layanan gagal berkepanjangan. |

Skor risiko = kemungkinan x dampak.

| Skor | Level | Respons |
|---:|---|---|
| 17-25 | Ekstrem | Blokir production; treatment segera dan persetujuan pimpinan. |
| 10-16 | Tinggi | Wajib memiliki owner dan target; selesaikan sebelum production kecuali diterima resmi. |
| 5-9 | Sedang | Treatment terjadwal dan dimonitor. |
| 1-4 | Rendah | Dapat diterima dengan monitoring. |

`Inheren` adalah risiko tanpa memperhitungkan kontrol. `Residual saat ini` memperhitungkan kontrol yang sudah terlihat di repository. `Target` adalah skor yang diharapkan setelah treatment selesai dan diverifikasi.

## 4. Ringkasan Risiko

| ID | Risiko | Inheren | Residual saat ini | Target | Keputusan |
|---|---|---:|---:|---:|---|
| R-01 | Kehilangan dan inkonsistensi data karena runtime in-memory | 25 Ekstrem | 25 Ekstrem | 8 Sedang | Blokir production |
| R-02 | Backup dan disaster recovery tidak dapat dibuktikan | 25 Ekstrem | 25 Ekstrem | 10 Tinggi | Blokir production |
| R-03 | Konfigurasi production tidak fail-closed | 20 Ekstrem | 20 Ekstrem | 8 Sedang | Blokir production |
| R-04 | MySQL, Redis, dan RabbitMQ terpapar jaringan host | 20 Ekstrem | 16 Tinggi | 6 Sedang | Perbaiki sebelum staging bersama |
| R-05 | Kompromi akun Admin/Supervisor dan sesi internal | 25 Ekstrem | 20 Ekstrem | 8 Sedang | Blokir production |
| R-06 | Upload berbahaya, storage exhaustion, atau file polyglot | 20 Ekstrem | 12 Tinggi | 6 Sedang | DAST sebelum production |
| R-07 | Rilis tanpa CI dan security gate yang dapat dibuktikan | 20 Ekstrem | 16 Tinggi | 4 Rendah | Blokir production |
| R-08 | Cacat alur utama/otorisasi lolos karena gap test | 20 Ekstrem | 16 Tinggi | 6 Sedang | Tambah integration dan E2E |
| R-09 | Dashboard keamanan memberi status assurance yang tidak nyata | 16 Tinggi | 12 Tinggi | 3 Rendah | Mitigasi awal diterapkan |
| R-10 | Paparan PII, lokasi, foto, atau retention berlebihan | 20 Ekstrem | 15 Tinggi | 6 Sedang | DPIA dan retention wajib |
| R-11 | Audit trail hilang atau tidak cukup sebagai bukti | 20 Ekstrem | 16 Tinggi | 6 Sedang | Durable append-only audit |
| R-12 | Gangguan ketersediaan dan performa mobile | 16 Tinggi | 12 Tinggi | 6 Sedang | Load/performance test |
| R-13 | Alert tidak sampai dan endpoint observability terekspos | 15 Tinggi | 9 Sedang | 4 Rendah | Hardening observability |
| R-14 | Kerentanan dependency atau perubahan supply chain terlambat terdeteksi | 16 Tinggi | 8 Sedang | 4 Rendah | Scan otomatis per perubahan |
| R-15 | Dokumen, konfigurasi, dan implementasi tidak sinkron | 12 Tinggi | 9 Sedang | 3 Rendah | Review arsitektur per rilis |
| R-16 | Secret/session lokal masuk source control | 20 Ekstrem | 10 Tinggi | 4 Rendah | Ignore, secret scan, rotasi bila bocor |
| R-17 | Pengambilalihan tracking melalui recovery berbasis kontak tanpa OTP | 25 Ekstrem | 6 Sedang | 4 Rendah | Bypass ditutup; verifikasi provider dan DAST tetap wajib |

## 5. Risk Register dan Treatment

### R-01 — Kehilangan dan inkonsistensi data karena runtime in-memory

- Kategori: integritas data, availability, operasional.
- Evidence: `apps/api-gateway/src/api-gateway.module.ts` membuat report, identity, tracking, media, notification, recovery, dan audit runtime berbasis in-memory. Migration MySQL tersedia tetapi belum menjadi runtime utama.
- Dampak: restart menghilangkan laporan, media, sesi, notifikasi, recovery challenge, dan audit; horizontal scaling menghasilkan state yang berbeda antar-instance.
- Kontrol saat ini: domain/service separation, migration MySQL, idempotency pada beberapa flow, dan readiness yang menyebut dependency durable sebagai `not-required`/`unhealthy` bila diwajibkan.
- Treatment: implement repository MySQL untuk laporan/workflow/audit; Redis untuk session, recovery, dan distributed rate limit; private object storage untuk foto; RabbitMQ/outbox untuk event; aktifkan seluruh `*_REQUIRED=true` di staging/production; readiness harus gagal jika dependency wajib tidak sehat.
- Owner: Backend Lead dan Platform Lead.
- Target: sebelum staging terpadu.
- Bukti selesai: restart dan multi-instance test tidak menghilangkan atau memisahkan state; migration dan rollback diuji.

### R-02 — Backup dan disaster recovery tidak dapat dibuktikan

- Kategori: business continuity.
- Evidence: target RPO 24 jam/RTO 8 jam baru berupa dokumen; runtime utama belum durable dan belum ada bukti job backup atau restore drill.
- Dampak: kehilangan laporan/foto/audit tanpa titik pemulihan yang dapat dipercaya.
- Kontrol saat ini: prosedur pemulihan konseptual di `27_BACKUP_RECOVERY_SIPFAS.md`.
- Treatment: backup otomatis terenkripsi untuk MySQL dan object storage; versioning/lifecycle; inventaris secret recovery; restore triwulanan ke environment terisolasi; catat durasi aktual terhadap RPO/RTO; tetapkan owner bisnis yang menyetujui target.
- Owner: Platform Lead, DBA, dan Service Owner.
- Target: sebelum production; drill pertama sebelum UAT final.
- Bukti selesai: laporan restore berisi recovery point, waktu mulai/selesai, record count, checksum/referensi foto, smoke test, dan temuan.

### R-03 — Konfigurasi production tidak fail-closed

- Kategori: security, configuration management.
- Evidence: dependency flags pada `.env.example` default `false`; beberapa runtime dapat mulai tanpa dependency durable; development runner memiliki credential/secret fallback; belum ada startup schema yang menolak placeholder, secret kosong, origin HTTP, atau flag production yang salah.
- Dampak: deployment tampak sehat walau persistence, identity, storage, Redis, atau RabbitMQ tidak aktif.
- Kontrol saat ini: tracking secret tertentu fail-closed di production, cookie `Secure` di production, origin allow-list, dan readiness dependency status.
- Treatment: buat schema startup khusus production; wajibkan HTTPS origin, secret minimum 32 byte, tidak boleh placeholder/default, semua dependency penting required, tidak ada credential plaintext bootstrap, dan hentikan process saat validasi gagal.
- Owner: Platform Lead dan Security Owner.
- Target: sebelum staging terpadu.
- Bukti selesai: negative configuration test membuktikan startup gagal untuk setiap konfigurasi tidak aman.

### R-04 — MySQL, Redis, dan RabbitMQ terpapar jaringan host

- Kategori: infrastructure security.
- Evidence: `infra/docker-compose.yml` memetakan port 3306, 5672, 15672, dan 6379 ke seluruh interface host; Redis tidak dikonfigurasi autentikasi/TLS.
- Dampak: akses tidak sah, penghapusan/manipulasi data, credential attack, atau pengambilalihan message broker jika compose dipakai di host yang dapat diakses jaringan.
- Kontrol saat ini: password diwajibkan untuk MySQL/RabbitMQ dan volume persistent digunakan.
- Treatment: bind port lokal hanya bila perlu; gunakan private container network; jangan publish DB/cache/broker di production; ACL Redis, TLS antar-service bila lintas host, firewall, least-privilege account, dan nonaktifkan RabbitMQ management dari jaringan publik.
- Owner: Platform Lead.
- Target: sebelum staging bersama.
- Bukti selesai: network scan dari luar host tidak dapat menjangkau port internal.

### R-05 — Kompromi akun Admin/Supervisor dan sesi internal

- Kategori: privileged access.
- Evidence: MFA belum ada; akun internal masih berasal dari konfigurasi runtime, sedangkan session dapat dipersistenkan di MySQL; limiter login masih per-instance; runner lokal menyediakan akun default dan bind frontend ke `0.0.0.0`; belum ada bukti audit login gagal atau revocation global.
- Dampak: akses ke laporan, PII, assignment, SLA, verifikasi hasil, dan fungsi administratif.
- Kontrol saat ini: password di-hash dengan scrypt, token sesi acak dan disimpan sebagai hash, cookie HttpOnly/SameSite/Secure pada production dengan path terbatas, login rate limit, RBAC dan scope server-side. Persisted session kini ditolak ketika akun tidak lagi aktif/terkonfigurasi atau role, scope, dan permission berubah; record session kedaluwarsa dibersihkan saat runtime MySQL dimulai.
- Treatment: identity store durable; MFA wajib Admin/Supervisor; session rotation, idle dan absolute timeout; centralized rate limit; audit auth event; revocation global; larang shared account; development runner bind ke loopback secara default atau tampilkan peringatan eksplisit saat diekspos.
- Owner: Identity/Backend Lead dan Security Owner.
- Target: sebelum production.
- Bukti selesai: test brute force, fixation, revocation, role escalation, dan MFA recovery lulus.

### R-06 — Upload berbahaya, storage exhaustion, atau file polyglot

- Kategori: application security, availability.
- Evidence: validasi extension, MIME, magic bytes, ukuran 5 MB, jumlah file, generated path, metadata stripping, dan lifecycle temporary upload sudah ada; belum ada full image decode/re-encode, antivirus, quota user, atau DAST polyglot.
- Dampak: file berbahaya lolos sebagai gambar, memory/storage exhaustion, atau metadata/active payload ikut tersimpan.
- Kontrol saat ini: allow-list JPEG/PNG/WebP, signature check, no SVG, private object abstraction, 8 MB request limit, in-memory rate limit upload, serta cleanup oportunistik untuk temporary upload yang tidak terikat dengan retention default 24 jam yang dapat dikonfigurasi.
- Treatment: decode dan re-encode dengan library image yang dipatch; malware scan/quarantine sesuai deployment; per-account/IP quota; cleanup temporary upload; content-disposition aman; distributed limiter; uji fake extension, truncated image, decompression bomb, dan polyglot.
- Owner: Backend Lead dan Security Tester.
- Target: sebelum UAT security.
- Bukti selesai: upload security test report dan monitoring rejection/quarantine.

### R-07 — Rilis tanpa CI dan security gate yang dapat dibuktikan

- Kategori: release governance.
- Evidence awal: tidak ditemukan konfigurasi CI; root script tidak memiliki lint/secret scan/SAST; status release sebelumnya ditampilkan dari data statis.
- Dampak: perubahan rentan atau secret dapat dirilis tanpa bukti review dan hasil gate.
- Kontrol saat ini: lockfile, build dan test lokal tersedia, dokumen vulnerability management dan UAT checklist tersedia. Workflow CI dan source secret scan telah ditambahkan, tetapi eksekusi pada platform remote belum menjadi evidence sampai pipeline benar-benar berjalan pada commit rilis.
- Treatment: CI wajib menjalankan lint, typecheck, unit/integration/E2E, build, dependency audit, secret scan, SAST, migration check, dan artifact provenance; branch protection dan approval production; simpan laporan sebagai artifact.
- Owner: Platform Lead dan Engineering Lead.
- Target: sebelum merge menuju release candidate.
- Bukti selesai: pipeline pada commit rilis hijau dan tidak dapat dilewati tanpa approval tercatat.

### R-08 — Cacat alur utama/otorisasi lolos karena gap test

- Kategori: quality, business logic, security.
- Evidence: 84 unit/controller test lulus pada 24 September 2026, tetapi belum ada E2E utama, cross-user penuh, browser test, database integration nyata, atau DAST. Dua package kontrak menggunakan `--passWithNoTests`.
- Dampak: IDOR, role escalation, transisi status ilegal, atau kegagalan alur Masyarakat-Admin-Petugas-Supervisor baru diketahui setelah rilis.
- Kontrol saat ini: unit test domain dan beberapa negative controller test.
- Treatment: E2E happy path dan negative path; integration test dengan MySQL/Redis/RabbitMQ/object storage; concurrency/idempotency test; coverage untuk semua endpoint protected; jangan gunakan `passWithNoTests` pada package yang diwajibkan memiliki test.
- Owner: QA Lead dan Backend Lead.
- Target: sebelum release candidate.
- Bukti selesai: traceability FR/NFR ke test case dan hasil pipeline.

### R-09 — Dashboard keamanan memberi status assurance yang tidak nyata

- Kategori: governance, human factors.
- Evidence: halaman keamanan menggunakan data statis dan sebelumnya menampilkan "Lolos", nol critical/high, serta hasil simulasi sebagai status release.
- Dampak: pengambil keputusan salah menganggap scanner, authorization regression, dan upload test sudah dijalankan.
- Kontrol/treatment awal: tampilan diubah menjadi "Belum diverifikasi", menjelaskan bahwa vulnerability register adalah data contoh, dan tidak lagi mengklaim hasil scan.
- Treatment lanjutan: hubungkan hanya ke sumber evidence nyata dan bertimestamp; tampilkan commit, environment, scanner, waktu scan, status kedaluwarsa, serta tautan artifact; default harus unknown/fail-closed.
- Owner: Security Owner dan Frontend Lead.
- Target: integrasi sebelum release candidate.
- Bukti selesai: setiap status UI dapat dilacak ke artifact pipeline atau incident store.

### R-10 — Paparan PII, lokasi, foto, atau retention berlebihan

- Kategori: privacy.
- Evidence: sistem memproses kontak, koordinat, foto, dan histori laporan; data lifecycle/retention masih berupa kebijakan dan storage production belum ada; belum ada DPIA atau verifikasi payload/log/export end-to-end.
- Dampak: kebocoran identitas/lokasi, penggunaan data melebihi tujuan, atau penyimpanan terlalu lama.
- Kontrol saat ini: public tracking memakai credential dan session HMAC, recovery wajib OTP, rotasi mencabut session lama, DTO minimal, storage abstraction privat, metadata image stripping, cleanup temporary media 24 jam, dan pembatasan akses berbasis role/ownership pada service tertentu.
- Treatment: data inventory dan classification; DPIA; retention per jenis data; deletion/anonymization workflow; signed URL pendek; log redaction test; export minimization; review public map; legal basis dan privacy notice.
- Owner: Data Protection/Service Owner dan Backend Lead.
- Target: sebelum UAT dengan data realistis.
- Bukti selesai: data-flow map, retention matrix, access test, dan hasil review log/export.

### R-11 — Audit trail hilang atau tidak cukup sebagai bukti

- Kategori: accountability, fraud, incident response.
- Evidence: audit reader saat ini mengarah ke in-memory unit of work; restart dapat menghilangkan histori dan role normal belum diuji terhadap storage append-only production.
- Dampak: perubahan SLA, priority, assignment, atau verifikasi tidak dapat direkonstruksi.
- Kontrol saat ini: model audit menyimpan actor/action/resource/request ID dan test service tersedia.
- Treatment: simpan audit secara durable, append-only, terpisah hak akses; sinkronisasi waktu; integrity monitoring; retention; export forensik; alert untuk perubahan privileged; larang update/delete lewat role aplikasi.
- Owner: Backend Lead, DBA, dan Security Owner.
- Target: sebelum staging terpadu.
- Bukti selesai: restart/restore mempertahankan audit dan percobaan modifikasi ditolak serta tercatat.

### R-12 — Gangguan ketersediaan dan performa mobile

- Kategori: availability, performance, usability.
- Evidence: belum ada load test atau mobile performance budget; build menghasilkan chunk MapLibre sekitar 1,06 MB sebelum gzip dan memberi warning chunk lebih dari 500 kB; runtime in-memory menghambat horizontal scaling.
- Dampak: target halaman utama 3 detik dan p95 API tidak tercapai, khususnya pada jaringan mobile; instance failure menghentikan layanan.
- Kontrol saat ini: health/metrics, lazy loading tertentu, caching/rate limiter geocoding, dan build berhasil.
- Treatment: dynamic import map, route-level code splitting, image/CDN strategy, performance budget CI, load test dataset realistis, timeout/circuit breaker dependency eksternal, multi-instance setelah state dipindah ke store bersama.
- Owner: Frontend Lead, Backend Lead, dan Platform Lead.
- Target: sebelum UAT performa.
- Bukti selesai: laporan Web Vitals dan API p95/p99 pada skenario beban yang disepakati.

### R-13 — Alert tidak sampai dan endpoint observability terekspos

- Kategori: monitoring, information disclosure.
- Evidence: Alertmanager masih memakai receiver lokal tanpa integrasi; endpoint `/metrics` tidak memakai auth; compose observability mengikat layanan ke `127.0.0.1`, tetapi proteksi deployment production belum dibuktikan.
- Dampak: incident tidak diketahui tepat waktu atau metadata operasional dapat dibaca pihak yang tidak berwenang bila routing salah.
- Kontrol saat ini: Prometheus/Grafana/Alertmanager, dashboard dan rules, Grafana anonymous access off, bind loopback pada compose observability.
- Treatment: private network atau auth proxy untuk metrics; receiver resmi dengan routing severity; on-call/runbook; synthetic check; uji alert delivery; retention dan access review Grafana.
- Owner: Platform/SRE Lead.
- Target: sebelum staging operasional.
- Bukti selesai: fire drill alert diterima dan diakui sesuai SLA.

### R-14 — Kerentanan dependency atau perubahan supply chain terlambat terdeteksi

- Kategori: supply chain.
- Evidence: `npm audit` pada 24 September 2026 melaporkan 0 vulnerability untuk 323 dependency, tetapi belum otomatis di CI dan belum ada SBOM/provenance.
- Dampak: dependency baru atau advisory setelah tanggal scan dapat masuk tanpa terdeteksi.
- Kontrol saat ini: lockfile dan versi override `multer`.
- Treatment: audit/SCA per pull request dan terjadwal; review lockfile; SBOM; pin image digest untuk production; signature/provenance; patch SLA sesuai severity.
- Owner: Platform Lead dan Security Owner.
- Target: sebelum release candidate.
- Bukti selesai: artifact scan bertimestamp pada commit rilis.

### R-15 — Dokumen, konfigurasi, dan implementasi tidak sinkron

- Kategori: architecture governance.
- Evidence: dokumen backup sebelumnya menyebut PostgreSQL, sedangkan repository memakai MySQL 8.4; beberapa dokumen menggambarkan kontrol yang belum diaktifkan di runtime.
- Dampak: runbook salah, restore gagal, atau stakeholder mengira kontrol sudah diterapkan.
- Kontrol/treatment awal: referensi database pada dokumen backup diperbaiki menjadi MySQL 8.4.
- Treatment lanjutan: architecture decision record; owner setiap dokumen; review dokumentasi pada pull request; label yang jelas untuk planned/implemented/verified; validasi konfigurasi otomatis.
- Owner: Architecture/Engineering Lead.
- Target: setiap release.
- Bukti selesai: checklist traceability tidak memiliki konflik terbuka.

### R-16 — Secret/session lokal masuk source control

- Kategori: secret management.
- Evidence: terdapat file kerja lokal bernama `.tmp-admin-cookies.txt`; sebelumnya pola tersebut belum di-ignore. Isi file tidak diperiksa untuk menghindari paparan nilai sesi.
- Dampak: session token atau data autentikasi masuk commit, log, backup, atau artifact.
- Kontrol/treatment awal: `.tmp-*-cookies.txt` ditambahkan ke `.gitignore`; `.tmp/` dan `.pnpm-store/` juga di-ignore; source secret scan lokal dan CI telah ditambahkan. Cookie jar tetap lokal dan tidak dihapus otomatis.
- Treatment lanjutan: secret scan pre-commit/CI; gunakan temporary directory OS; hapus/rotate session lokal secara aman; dokumentasikan bahwa cookie jar tidak boleh menjadi artifact; jika pernah ter-commit, rotate dan bersihkan histori melalui prosedur terkontrol.
- Owner: seluruh developer dan Security Owner.
- Target: segera dan berkelanjutan.
- Bukti selesai: secret scan bersih dan tidak ada cookie jar dalam tracked files/artifact.

### R-17 — Pengambilalihan tracking melalui recovery tanpa OTP

- Kategori: authentication, privacy, business logic.
- Evidence awal: endpoint `POST /public/tracking/recovery/direct` menerbitkan ticket dan session baru hanya berdasarkan email atau nomor telepon yang cocok, lalu mencabut ticket lama.
- Dampak: pihak yang mengetahui kontak pelapor dapat membaca detail, koordinat, foto, dan histori laporan serta mengambil alih akses tracking.
- Treatment diterapkan: endpoint dan service direct recovery dihapus; UI hanya menggunakan challenge OTP; respons start recovery tetap generik saat kontak tidak ada atau provider gagal; tracking session disimpan sebagai HMAC; rotasi ticket mencabut seluruh session lama untuk laporan tersebut; migration mencabut session legacy yang tersimpan mentah.
- Residual: provider email/SMS production belum tersedia, limiter recovery masih per-instance, dan DAST terhadap flow recovery belum dilakukan.
- Owner: Identity/Backend Lead dan Security Owner.
- Status: Mitigated, belum Verified.
- Bukti verifikasi: unit test recovery OTP, anti-enumeration, penyimpanan session tanpa token mentah, dan global report-session revocation.

## 6. Prioritas Treatment

### P0 — Sebelum staging terpadu

1. Pindahkan data utama, audit, identity/session, media, dan notification state dari in-memory ke store durable.
2. Terapkan production configuration validation yang fail-closed.
3. Tutup exposure port database/cache/broker.
4. Bangun CI minimum dan secret scan.
5. Aktifkan audit durable.

### P1 — Sebelum UAT final

1. Jalankan backup/restore drill.
2. Tambahkan E2E utama dan negative authorization test.
3. Selesaikan hardening upload dan DAST.
4. Selesaikan DPIA, retention matrix, dan privacy verification.
5. Lakukan load/performance test dan optimasi bundle map.

### P2 — Sebelum production

1. MFA Admin/Supervisor dan centralized session/rate limit.
2. Alert receiver, on-call, incident drill, dan access review observability.
3. SCA/SBOM/provenance pada commit rilis.
4. UAT sign-off, rollback rehearsal, dan risk acceptance formal untuk sisa risiko.

## 7. Key Risk Indicator

| KRI | Ambang peringatan | Ambang kritis | Owner |
|---|---:|---:|---|
| Dependency wajib berstatus unhealthy | > 0 selama 5 menit | > 0 selama 15 menit | Platform |
| Error rate API 5xx | > 2% selama 5 menit | > 5% selama 5 menit | Backend/Platform |
| p95 API read | > 800 ms | > 1.500 ms | Backend |
| p95 API mutation non-upload | > 1.500 ms | > 3.000 ms | Backend |
| Login gagal per akun | 5/10 menit | 8/10 menit atau account takeover signal | Security |
| Upload ditolak/suspicious | lonjakan 2x baseline | malware/polyglot terkonfirmasi | Security |
| Laporan tanpa audit event wajib | > 0 | > 0 setelah rekonsiliasi | Backend/Security |
| Backup gagal | 1 job | 2 job berurutan | Platform/DBA |
| Umur restore drill | > 90 hari | > 180 hari | Service Owner |
| Critical/high vulnerability tanpa owner | > 0 | > SLA remediation | Security/Engineering |
| Secret terdeteksi pada commit/artifact | > 0 | > 0 pada branch rilis | Security/Platform |
| Availability bulanan | < 99,5% | < 99,0% | Service Owner |

## 8. Proses Review dan Risk Acceptance

- Risk register direview minimal setiap bulan, sebelum release, setelah incident, setelah perubahan arsitektur besar, dan ketika ada vulnerability high/critical baru.
- Owner wajib memperbarui status, evidence, residual score, blocker, dan target date.
- Risiko Ekstrem tidak boleh diterima oleh developer sendiri. Acceptance memerlukan Service Owner, Security Owner, alasan bisnis, kompensating control, masa berlaku, dan tanggal review.
- Risiko Tinggi yang melewati target harus dieskalasikan kepada Service Owner.
- Risk acceptance harus memiliki tanggal kedaluwarsa; penerimaan tanpa batas waktu tidak diperbolehkan.
- Risiko baru tidak ditutup hanya karena kode sudah berubah. Status `Closed` membutuhkan retest dan evidence.

Status lifecycle:

`Identified -> Assessed -> Treatment Planned -> In Progress -> Mitigated -> Verified -> Closed`

Cabang keputusan:

`Assessed -> Accepted / Avoided / Transferred`

## 9. Release Gate

Production hanya boleh dilanjutkan jika seluruh kondisi berikut memiliki bukti bertimestamp pada commit yang akan dirilis:

- tidak ada risiko Ekstrem terbuka;
- seluruh risiko Tinggi memiliki mitigasi terverifikasi atau acceptance resmi yang belum kedaluwarsa;
- tidak ada critical/high vulnerability exploitable yang belum ditangani;
- persistence, migration, rollback, backup, dan restore telah diuji;
- MFA privileged account aktif;
- authorization/IDOR, upload, session, dan business-state regression lulus;
- E2E utama lulus;
- secret scan, dependency scan, build, typecheck, dan test lulus;
- monitoring dan alert delivery telah diuji;
- privacy/retention review selesai;
- rollback owner dan incident contact tersedia.

## 10. Evidence Penilaian Awal

Hasil verifikasi repository pada 24 September 2026:

- `npm test`: lulus, 84 test pada 25 file;
- `npm run build`: lulus untuk seluruh workspace; terdapat warning bundle MapLibre lebih dari 500 kB;
- `npm audit --json`: 0 vulnerability pada 323 dependency pada saat scan;
- CI configuration: tidak ditemukan;
- runtime durable production: belum terhubung sebagai runtime utama;
- backup/restore drill: belum ada evidence;
- E2E dan DAST: belum ada evidence.

Hasil tersebut harus diperlakukan sebagai snapshot. Evidence perlu dijalankan ulang pada commit rilis dan environment target.

### 10.1 Pembaruan Evidence 27 September 2026

- direct recovery tanpa OTP telah dihapus dari source API, service, dan web client;
- tracking session MySQL menggunakan `session_hash`; migration `1840000000000-HardenTrackingSessions` mencabut session legacy;
- rotasi tracking ticket mencabut seluruh session lama pada report yang sama;
- persisted internal session ditolak jika akun, role, scope, atau permission tidak lagi cocok dengan konfigurasi identity aktif;
- cookie admin dibatasi ke `/api/v1` dan cookie tracking ke `/api/v1/public/tracking`; atribut HttpOnly, SameSite, Secure production, expiry, dan path dilindungi regression test;
- session internal, tracking session, recovery challenge, dan recovery grant yang kedaluwarsa dibersihkan secara oportunistik dari persistence;
- upload sementara yang tidak terikat laporan dibersihkan setelah 24 jam secara oportunistik;
- runtime container API menggunakan user non-root;
- workflow CI menjalankan dependency audit, secret scan, typecheck/build, dan test;
- `npm run security:scan`: lulus untuk 305 file sumber pada workspace saat pemeriksaan;
- test terkait tracking, identity, media, API gateway, dan web: lulus, 47 test pada 15 file;
- status release tetap diblokir sampai MFA privileged, centralized rate limit, provider OTP production, backup/restore drill, DAST/upload re-encode, dan privacy retention end-to-end memiliki bukti environment target.

## 11. Dokumen Terkait

- `02_NFR_SIPFAS.md`
- `04_SECURITY_PRIVACY_SIPFAS.md`
- `27_BACKUP_RECOVERY_SIPFAS.md`
- `31_THREAT_MODEL_SIPFAS.md`
- `32_UAT_RELEASE_CHECKLIST_SIPFAS.md`
- `37_INCIDENT_RESPONSE_SIPFAS.md`
- `39_VULNERABILITY_MANAGEMENT_SIPFAS.md`
- `53_PRD_OBSERVABILITY_GRAFANA_PROMETHEUS_DOCKER_SIPFAS.md`
