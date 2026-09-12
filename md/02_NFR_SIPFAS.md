# Non-Functional Requirements (NFR) SIPFAS

Dokumen ini menetapkan kualitas sistem yang harus dipenuhi agar SIPFAS aman, stabil, cepat, mudah digunakan, dan dapat dipelihara.

## 1. Performance

### NFR-PERF-001
Halaman publik utama harus menampilkan konten utama dalam target maksimal 3 detik pada koneksi mobile normal dalam kondisi layanan sehat.

### NFR-PERF-002
API read umum harus memiliki target p95 maksimal 800 ms di luar operasi peta, file, atau export yang berat.

### NFR-PERF-003
API mutation umum harus memiliki target p95 maksimal 1.500 ms di luar upload dan proses file.

### NFR-PERF-004
Gambar laporan harus menggunakan thumbnail pada list dan lazy loading.

### NFR-PERF-005
Sistem tidak boleh mengirim file gambar resolusi penuh pada list jika thumbnail tersedia.

### NFR-PERF-006
Daftar laporan harus menggunakan pagination, cursor, atau server-side paging.

### NFR-PERF-007
Peta tidak boleh memuat semua marker tanpa batas. Sistem harus menerapkan viewport query, clustering, atau batas hasil.

### NFR-PERF-008
Query dashboard harus dioptimalkan dan tidak melakukan N+1 query.

### NFR-PERF-009
Export besar harus memiliki batas dataset dan strategi yang mencegah blocking request berlebihan.

## 2. Availability dan Reliability

### NFR-REL-001
Sistem harus menargetkan availability minimal 99,5% pada lingkungan produksi, di luar maintenance terjadwal.

### NFR-REL-002
Operasi submit laporan harus bersifat idempotent atau memiliki mekanisme pencegah duplikasi akibat retry.

### NFR-REL-003
Perubahan status harus dilakukan dalam transaksi yang menjaga konsistensi data terkait.

### NFR-REL-004
Kegagalan notifikasi internal tidak boleh menggagalkan transaksi bisnis utama jika data laporan telah berhasil disimpan.

### NFR-REL-005
Sistem harus menangani kegagalan layanan peta tanpa membuat form laporan sepenuhnya tidak dapat digunakan.

### NFR-REL-006
Sistem harus memiliki health check untuk aplikasi dan koneksi database.

### NFR-REL-007
Job SLA/overdue harus aman dijalankan berulang dan tidak menghasilkan eskalasi duplikat.

## 3. Security

### NFR-SEC-001
Sistem harus mengikuti prinsip secure-by-default dan least privilege.

### NFR-SEC-002
Kontrol keamanan harus mengacu pada OWASP ASVS 5.0 level yang sesuai untuk aplikasi pemerintahan dengan data pengguna.

### NFR-SEC-003
Semua trafik produksi harus menggunakan HTTPS.

### NFR-SEC-004
Password tidak boleh disimpan dalam plaintext atau reversible encryption.

### NFR-SEC-005
Password harus di-hash menggunakan algoritma password hashing yang kuat, dengan Argon2id sebagai pilihan utama jika stack mendukung.

### NFR-SEC-006
Authorization harus divalidasi server-side pada setiap resource yang sensitif.

### NFR-SEC-007
Sistem harus mencegah IDOR/BOLA dengan memeriksa ownership dan role pada setiap akses objek.

### NFR-SEC-008
Query database harus menggunakan ORM aman atau prepared/parameterized query. Dilarang menyusun SQL dari concatenation input pengguna.

### NFR-SEC-009
Input harus divalidasi dengan allow-list jika domain nilai diketahui.

### NFR-SEC-010
Output HTML harus melalui escaping yang sesuai. Raw HTML dari pengguna tidak boleh dirender tanpa sanitasi ketat.

### NFR-SEC-011
State-changing request berbasis cookie harus memiliki proteksi CSRF yang sesuai.

### NFR-SEC-012
Cookie autentikasi produksi harus Secure, HttpOnly, dan memiliki SameSite yang sesuai.

### NFR-SEC-013
Session ID atau token tidak boleh diletakkan pada URL.

### NFR-SEC-014
Secret tidak boleh di-hardcode ke source code atau repository.

### NFR-SEC-015
Sistem harus memiliki rate limit untuk login, reset password, submit laporan, follow-up, dan endpoint berisiko abuse.

### NFR-SEC-016
File upload harus menggunakan allow-list extension, MIME verification, signature verification jika memungkinkan, generated filename, ukuran maksimum, dan storage di luar executable webroot.

### NFR-SEC-017
File upload tidak boleh dapat dieksekusi sebagai script.

### NFR-SEC-018
Sistem harus menggunakan security headers yang sesuai, termasuk CSP, HSTS, X-Content-Type-Options, Referrer-Policy, dan proteksi framing.

### NFR-SEC-019
Error produksi tidak boleh mengungkap stack trace, database connection string, path internal, atau secret.

### NFR-SEC-020
Admin dan Supervisor harus memiliki perlindungan tambahan seperti MFA jika diterapkan pada deployment produksi.

### NFR-SEC-021
Dependency harus dipindai terhadap vulnerability dan diperbarui secara terkontrol.

### NFR-SEC-022
Build produksi harus gagal jika ditemukan secret yang terdeteksi pada source atau konfigurasi yang dilarang.

### NFR-SEC-023
Sistem tidak boleh memiliki hidden admin route, master password, bypass authentication, debug backdoor, atau credential default produksi.

### NFR-SEC-024
Aksi sensitif harus dicatat pada security/audit log.

## 4. Privacy dan Data Protection

### NFR-PRV-001
Sistem hanya boleh mengumpulkan data pribadi yang benar-benar diperlukan.

### NFR-PRV-002
Email dan nomor telepon pelapor tidak boleh tampil pada peta atau halaman publik.

### NFR-PRV-003
Role internal hanya boleh melihat data pribadi sesuai kebutuhan pekerjaannya.

### NFR-PRV-004
Data sensitif pada log harus di-redact atau tidak dicatat.

### NFR-PRV-005
Session token, password, password hash, reset token, API key, dan secret tidak boleh dicatat pada log.

### NFR-PRV-006
Data backup harus memiliki kontrol akses dan enkripsi yang sesuai.

### NFR-PRV-007
Sistem harus memiliki kebijakan retention dan deletion data yang dapat dikonfigurasi sesuai aturan organisasi.

### NFR-PRV-008
Foto yang berpotensi mengandung data pribadi harus dibatasi aksesnya berdasarkan kebutuhan.

### NFR-PRV-009
Jika metadata EXIF tidak dibutuhkan, sistem harus menghapus metadata sensitif dari gambar yang diproses.

### NFR-PRV-010
Data export harus meminimalkan PII dan mengikuti permission pengguna.

## 5. Data Integrity

### NFR-DAT-001
Nomor laporan harus unik pada tingkat database.

### NFR-DAT-002
Foreign key dan constraint harus digunakan untuk relasi kritis.

### NFR-DAT-003
State transition harus divalidasi pada service/domain layer, bukan hanya UI.

### NFR-DAT-004
Timestamp kritis harus bersumber dari server.

### NFR-DAT-005
Perubahan data kritis harus memiliki audit trail.

### NFR-DAT-006
Hard delete terhadap laporan dan audit log harus dilarang pada operasi normal.

### NFR-DAT-007
Migration database harus versioned dan direview.

## 6. Scalability

### NFR-SCL-001
Arsitektur harus dapat menambah instance aplikasi tanpa bergantung pada local in-memory session permanen.

### NFR-SCL-002
File upload tidak boleh bergantung pada filesystem ephemeral aplikasi produksi.

### NFR-SCL-003
Storage foto harus dapat dipindahkan ke object storage S3-compatible atau layanan setara.

### NFR-SCL-004
Query peta harus dapat dioptimalkan menggunakan index geospatial atau strategi setara jika volume meningkat.

### NFR-SCL-005
Kolom yang sering digunakan untuk filter seperti status, category_id, department_id, created_at, priority, dan assignment harus memiliki index yang sesuai berdasarkan profiling.

## 7. Usability

### NFR-USA-001
Form laporan harus dapat diselesaikan dalam alur yang pendek dan jelas.

### NFR-USA-002
Label form harus menggunakan bahasa yang mudah dipahami masyarakat.

### NFR-USA-003
Pesan error harus menjelaskan apa yang perlu diperbaiki tanpa istilah teknis internal.

### NFR-USA-004
Status laporan harus konsisten pada semua halaman.

### NFR-USA-005
Warna tidak boleh menjadi satu-satunya indikator status.

### NFR-USA-006
Preview foto dan lokasi harus terlihat sebelum submit.

### NFR-USA-007
Aksi destruktif atau sensitif harus memiliki konfirmasi yang sesuai.

## 8. Accessibility

### NFR-A11Y-001
Target minimum aksesibilitas adalah WCAG 2.2 AA untuk halaman utama dan flow kritis.

### NFR-A11Y-002
Semua input harus memiliki label programatik.

### NFR-A11Y-003
Navigasi keyboard harus dapat digunakan untuk komponen desktop.

### NFR-A11Y-004
Focus state tidak boleh dihilangkan.

### NFR-A11Y-005
Tap target interaktif pada mobile ditargetkan minimal 44 x 44 px.

### NFR-A11Y-006
Kontras teks dan kontrol harus memenuhi target AA.

### NFR-A11Y-007
Gambar informatif harus memiliki alt text yang relevan atau mekanisme aksesibel setara.

## 9. Responsive dan Compatibility

### NFR-CMP-001
Sistem harus responsif untuk smartphone, tablet, laptop, dan desktop.

### NFR-CMP-002
Flow Masyarakat harus diprioritaskan untuk penggunaan mobile.

### NFR-CMP-003
Dashboard internal harus tetap dapat digunakan pada tablet dan desktop.

### NFR-CMP-004
Browser target adalah Chrome, Edge, Firefox, dan Safari versi stabil yang masih didukung vendor.

### NFR-CMP-005
Fitur kamera/lokasi harus memiliki fallback jika browser tidak mendukung atau izin ditolak.

## 10. Maintainability

### NFR-MNT-001
Codebase harus menggunakan TypeScript strict mode jika stack TypeScript digunakan.

### NFR-MNT-002
Business logic tidak boleh tersebar tanpa struktur. Gunakan service/domain layer yang jelas.

### NFR-MNT-003
Validasi schema request harus terpusat dan reusable.

### NFR-MNT-004
Magic string status dan role harus diganti enum/constant terkontrol.

### NFR-MNT-005
Komentar kode digunakan hanya untuk menjelaskan keputusan yang tidak jelas dari kode, bukan menjelaskan sintaks.

### NFR-MNT-006
Nama variable, function, file, dan component harus deskriptif dan konsisten.

### NFR-MNT-007
Fungsi kompleks harus dipecah jika tanggung jawabnya terlalu banyak.

### NFR-MNT-008
Dependency baru harus memiliki alasan dan tidak boleh ditambahkan hanya untuk fungsi kecil yang dapat dilakukan secara aman dengan stack yang ada.

### NFR-MNT-009
Source harus melewati lint dan typecheck sebelum merge.

## 11. Testing

### NFR-TST-001
Business rule kritis harus memiliki unit test.

### NFR-TST-002
API/service untuk authorization, state transition, SLA, merge duplicate, dan verification harus memiliki integration test.

### NFR-TST-003
Flow E2E minimum harus mencakup login, buat laporan, verifikasi Admin, assignment, pengerjaan Petugas, verifikasi Supervisor, dan konfirmasi Masyarakat.

### NFR-TST-004
Test negatif harus mencakup akses lintas user, role escalation, payload invalid, upload file invalid, dan state transition ilegal.

### NFR-TST-005
Security regression test harus dijalankan pada endpoint kritis.

### NFR-TST-006
Test tidak boleh menggunakan credential produksi atau PII nyata.

## 12. Observability dan Auditability

### NFR-OBS-001
Aplikasi harus memiliki structured log.

### NFR-OBS-002
Setiap request harus memiliki request/correlation ID.

### NFR-OBS-003
Log harus membedakan event aplikasi, error, security, dan audit.

### NFR-OBS-004
Aksi login gagal berulang, akses terlarang, dan upload ditolak harus dapat dimonitor.

### NFR-OBS-005
Audit log harus menyimpan aktor, waktu, action, resource, dan perubahan penting.

### NFR-OBS-006
Log tidak boleh menampilkan secret atau PII yang tidak diperlukan.

### NFR-OBS-007
Monitoring harus memberi alert jika error rate, latency, storage, atau database mencapai threshold operasional.

## 13. Backup dan Disaster Recovery

### NFR-BKP-001
Database produksi harus memiliki backup otomatis.

### NFR-BKP-002
Backup harus diuji restore secara berkala.

### NFR-BKP-003
Backup harus dienkripsi dan dibatasi aksesnya.

### NFR-BKP-004
Object storage foto harus memiliki strategi durability/versioning sesuai kemampuan deployment.

### NFR-BKP-005
RPO dan RTO harus ditentukan sebelum produksi. Target awal yang disarankan untuk project dapat menggunakan RPO 24 jam dan RTO 8 jam, lalu disesuaikan kebutuhan organisasi.

## 14. Deployment dan Configuration

### NFR-DEP-001
Environment development, staging, dan production harus dipisahkan.

### NFR-DEP-002
Secret tiap environment harus berbeda.

### NFR-DEP-003
Debug mode harus nonaktif pada production.

### NFR-DEP-004
Database production tidak boleh menggunakan akun superuser untuk koneksi aplikasi sehari-hari.

### NFR-DEP-005
Deployment harus dapat diulang melalui script atau pipeline terdokumentasi.

### NFR-DEP-006
Migration harus dijalankan terkontrol dan memiliki prosedur rollback atau recovery.

## 15. Acceptance Gate NFR

NFR dianggap terpenuhi jika:

- Terdapat bukti test atau konfigurasi untuk requirement yang dapat diuji.
- Tidak ada vulnerability kritis/tinggi yang belum memiliki mitigasi sebelum production.
- Performance target diuji dengan dataset representatif.
- Authorization diuji dari sisi server.
- Backup dan restore pernah diuji pada environment non-production.
- Security headers dan TLS diverifikasi.
- File upload diuji dengan file valid dan file berbahaya/tidak valid.
- Logging telah diperiksa agar tidak mengandung secret dan PII sensitif.
