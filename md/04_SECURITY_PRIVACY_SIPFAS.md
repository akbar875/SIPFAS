# SIPFAS Security and Privacy Baseline

Dokumen ini adalah baseline keamanan wajib untuk SIPFAS.

Tidak ada sistem yang dapat dijamin 100% kebal dari serangan. Target dokumen ini adalah mengurangi attack surface, mencegah kelas serangan umum, membatasi dampak jika satu kontrol gagal, dan membuat aktivitas berbahaya lebih cepat terdeteksi.

Baseline mengacu pada praktik OWASP ASVS 5.0 dan OWASP Cheat Sheet Series.

## 1. Prinsip Wajib

1. Deny by default.
2. Least privilege.
3. Defense in depth.
4. Server-side authorization.
5. Data minimization.
6. Secure defaults.
7. No hidden bypass.
8. No secret in source.
9. Audit sensitive actions.
10. Fail closed untuk authorization.

## 2. Larangan Backdoor

Dilarang keras menambahkan:

- master password
- hardcoded admin credential
- secret login path
- query parameter untuk bypass auth
- environment flag produksi untuk melewati authorization
- hidden API yang memberi role admin
- debug endpoint yang membuka database
- impersonation tanpa audit dan kontrol resmi
- shell execution endpoint
- remote code execution helper
- default credential produksi
- account yang tidak tercatat pada user management

Review code harus mencari pattern bypass sebelum merge.

## 3. Authentication

### Password
Gunakan Argon2id jika tersedia.

Password:

- tidak disimpan plaintext
- tidak disimpan encrypted reversible
- tidak ditulis ke log
- tidak dikirim kembali melalui API
- tidak dimasukkan ke analytics

Reset password:

- token random cryptographically secure
- single use
- expiry pendek
- simpan hash token jika memungkinkan
- revoke setelah digunakan
- response tidak mengungkap apakah email terdaftar

### MFA
Untuk production pemerintahan, MFA disarankan/diwajibkan untuk Admin dan Supervisor.

### Login Protection
Terapkan:

- rate limiting
- progressive delay atau temporary lock
- monitoring brute force
- generic login errors
- no user enumeration

## 4. Session Security

Prefer server-managed session atau framework session yang mature.

Cookie:

- `HttpOnly`
- `Secure` di production
- `SameSite=Lax` atau lebih ketat jika flow memungkinkan
- scope domain/path minimal

Session:

- regenerate setelah login/privilege change
- expiry idle
- absolute expiry untuk akun internal
- revoke saat logout
- revoke/reset setelah password berubah jika kebijakan mengharuskan
- jangan letakkan token di URL
- jangan simpan PII dalam session ID

Jangan log raw session token.

## 5. Authorization dan IDOR Prevention

Authorization harus dilakukan pada server untuk setiap request.

Contoh rule:

Masyarakat:
`report.citizen_id === session.user.id`

Petugas:
assignment harus aktif untuk petugas atau timnya.

Admin:
scope instansi/permission harus cocok.

Supervisor:
scope pengawasan harus cocok.

Dilarang:

```text
GET /api/reports/123
```

lalu hanya mengandalkan fakta bahwa tombol detail tidak tampil.

Server harus melakukan `assertCanReadReport`.

Untuk mutation gunakan `assertCanUpdateReport`, `assertCanVerifyReport`, atau policy setara.

Gunakan UUID/opaque ID jika berguna, tetapi jangan menganggap ID acak sebagai pengganti authorization.

## 6. SQL/NoSQL Injection

Gunakan ORM/query builder parameterized.

Dilarang:

```ts
`SELECT * FROM reports WHERE id = '${input}'`
```

Gunakan parameter binding.

Untuk dynamic sort/filter:

- allow-list nama field
- allow-list sort direction
- map nilai input ke enum internal

Jangan meneruskan raw query dari user.

Database account aplikasi:

- bukan superuser
- privilege minimum
- tidak memiliki hak membuat user/database pada runtime

## 7. XSS

Jangan render HTML dari deskripsi pengguna.

Default:

- simpan sebagai text
- render sebagai escaped text

Jika rich text benar-benar diperlukan:

- gunakan sanitizer mature
- allow-list tag minimal
- sanitize server-side atau boundary yang terkontrol

Hindari `dangerouslySetInnerHTML`.

Terapkan CSP.

## 8. CSRF

Jika auth menggunakan cookie, state-changing endpoint harus memiliki proteksi CSRF yang sesuai.

Gunakan:

- SameSite cookie
- origin/referer validation bila sesuai
- framework CSRF protection/token jika dibutuhkan

GET tidak boleh mengubah data.

## 9. File Upload Security

SIPFAS menerima foto, sehingga upload adalah attack surface utama.

Wajib:

- allow-list extension: jpg, jpeg, png, webp sesuai kebutuhan
- validasi MIME
- verifikasi file signature/magic bytes jika library mendukung
- limit file size
- limit jumlah file
- generated filename
- path tidak berasal dari filename user
- storage di luar webroot executable
- tidak pernah mengeksekusi file
- strip metadata sensitif bila memungkinkan
- image re-encode jika aman dan tersedia
- antivirus/malware scan jika deployment mendukung
- signed/private access untuk foto non-publik
- foto penilaian hanya dapat diunggah dari sesi tracking pelapor dan ditayangkan secara publik setelah consent eksplisit; endpoint publik memeriksa status feedback setiap kali foto diminta agar foto yang disembunyikan admin tidak lagi dapat diakses publik

Jangan menerima SVG pada flow laporan awal karena dapat membawa active content jika salah ditangani.

Jika library pemroses gambar gagal, file jangan otomatis dianggap aman.

## 10. Path Traversal

User tidak boleh mengontrol filesystem path.

Dilarang:

```text
/uploads/${userFilename}
```

Gunakan generated object key.

Validasi semua resource identifier.

## 11. Command Injection

Hindari OS shell call.

Jika benar-benar diperlukan:

- jangan gunakan input user sebagai command string
- gunakan API library
- gunakan argument array yang aman
- allow-list parameter
- jalankan dengan privilege minimal

Untuk SIPFAS normal, tidak ada kebutuhan shell command dari request pengguna.

## 12. SSRF

Jangan membuat server mengambil URL arbitrer dari pengguna.

Jika fitur external fetch ditambahkan:

- allow-list host
- block private/internal IP
- block metadata endpoint cloud
- validate redirects
- limit protocol ke HTTPS jika memungkinkan
- timeout
- response size limit

## 13. Security Headers

Production harus mengaktifkan:

- Strict-Transport-Security
- Content-Security-Policy
- X-Content-Type-Options: nosniff
- Referrer-Policy
- frame-ancestors melalui CSP
- Permissions-Policy sesuai kebutuhan kamera/geolocation

CORS:

- jangan `*` untuk credentialed endpoint
- allow-list origin resmi
- method/header minimal

## 14. Secrets Management

Secret meliputi:

- database URL
- auth secret
- storage secret
- map provider token jika ada
- SMTP/API credential
- encryption key

Aturan:

- tidak commit `.env`
- sediakan `.env.example` tanpa nilai rahasia
- secret production disimpan di secret manager/platform secret
- secret berbeda per environment
- rotate bila bocor
- review log dan build artifact agar secret tidak ikut keluar

Aktifkan secret scanning pada CI/repository.

## 15. Data Encryption

In transit:
HTTPS/TLS wajib.

At rest:
gunakan encryption storage/database yang tersedia pada platform.

Field-level encryption dipertimbangkan untuk data yang benar-benar sensitif jika threat model membutuhkannya.

Jangan membuat custom cryptography.

Gunakan library/platform mature.

## 16. Privacy

Data minimum Masyarakat:

- nama
- email
- nomor telepon jika benar-benar dibutuhkan
- data laporan

Jangan meminta:

- NIK
- foto KTP
- tanggal lahir
- alamat rumah lengkap

kecuali ada kebutuhan bisnis dan dasar kebijakan yang jelas.

Data pelapor tidak boleh muncul pada:

- public map
- public report card
- public export
- client log
- analytics event

## 17. Location Privacy

Lokasi laporan adalah lokasi fasilitas rusak, bukan lokasi rumah pelapor.

Jangan menyimpan lokasi background pengguna.

Geolocation hanya diambil saat user memilih aksi lokasi.

Jangan meminta continuous tracking.

Jika lokasi publik ditampilkan, pastikan itu lokasi fasilitas dan tidak mengungkap PII.

## 18. Logging

Gunakan structured log.

Boleh log:

- request ID
- actor ID internal
- action
- resource ID
- status
- timestamp
- error code

Jangan log:

- password
- password hash
- session token
- reset token
- API key
- raw Authorization header
- nomor telepon penuh jika tidak perlu
- email penuh jika tidak perlu
- isi file

Security events:

- repeated login failure
- forbidden access
- role change
- suspicious upload
- rate limit hit
- admin action
- export
- deadline override
- report reopen

## 19. Audit Log

Audit log tidak boleh editable oleh role normal.

Catat minimal:

- actor
- role
- action
- resource
- timestamp
- request/correlation ID
- old/new value untuk perubahan penting

Contoh:

- priority changed
- department changed
- officer reassigned
- SLA target changed
- report reopened
- verification approved/rejected
- role/account status changed

## 20. Rate Limiting

Endpoint yang wajib dibatasi:

- login
- forgot/reset password
- register
- create report
- follow-up
- photo upload
- search berat
- export
- public lookup jika ada

Rate limit key dapat kombinasi:

- account
- IP
- route

Jangan hanya mengandalkan IP untuk user terautentikasi.

## 21. Business Logic Abuse

Cegah:

- Petugas menyelesaikan laporan sendiri tanpa verifikasi
- Masyarakat mengubah status
- Admin melewati required reason
- Reopen tanpa authorization
- repeated follow-up spam
- assignment ke petugas inactive
- rating sebelum selesai
- merge report tanpa histori
- deadline mundur tanpa audit

State machine harus dipaksa server-side.

## 22. API Security

Semua endpoint:

- validate authentication
- validate authorization
- validate schema
- normalize input
- return minimal data
- generic error
- rate limit jika berisiko
- audit jika sensitif

Jangan expose internal ORM model langsung.

Gunakan DTO/serializer.

Mass assignment harus dicegah. Hanya field allow-listed yang dapat diubah.

## 23. Database

Gunakan:

- unique constraint
- foreign key
- check constraint jika sesuai
- transaction
- least privilege DB user

Jangan memberikan public network access ke database jika tidak diperlukan.

Backup database:

- encrypted
- access controlled
- tested restore

## 24. Dependency dan Supply Chain

Gunakan lockfile.

Jangan install package yang tidak diperlukan.

Sebelum menambah package:

1. cek maintenance
2. cek license
3. cek vulnerability
4. cek apakah fungsi tersedia dari stack saat ini

CI:

- dependency vulnerability scan
- secret scan
- lint
- typecheck
- test
- build

Lockfile changes harus direview.

## 25. CI/CD

Production deploy hanya dari branch/revision yang disetujui.

Tidak boleh:

- deploy manual dari laptop pribadi tanpa trace
- upload source via FTP sebagai proses utama
- skip test gate tanpa alasan tercatat

Gunakan environment protection untuk production jika platform mendukung.

## 26. Error Handling

Client menerima:

- safe error code
- safe message
- request ID jika perlu support

Server log menerima detail teknis.

Jangan kirim:

- SQL error
- stack trace
- filesystem path
- secret
- environment variables

## 27. Admin Security

Admin/Supervisor:

- MFA production
- session expiry lebih ketat
- rate limit
- audit
- role assignment restricted
- no shared account

Aksi sensitif dapat meminta re-authentication jika dibutuhkan.

## 28. Security Testing Checklist

Sebelum production, uji:

### Authentication
- brute force
- user enumeration
- reset token reuse
- session fixation
- logout invalidation

### Authorization
- Masyarakat A membaca report B
- Petugas A membuka tugas B
- Admin luar scope membaca report
- role parameter tampering
- direct API call tanpa button

### Injection
- SQL payload
- JSON operator injection jika relevan
- XSS payload
- header injection
- command injection jika ada integration

### Upload
- fake extension
- spoofed MIME
- oversized file
- SVG/script
- polyglot test sesuai kemampuan scanner
- filename traversal

### Business Logic
- illegal status transition
- duplicate submit
- follow-up spam
- approval by wrong role
- deadline manipulation

### Privacy
- inspect API payload
- inspect browser storage
- inspect logs
- inspect exports
- inspect public map

## 29. Incident Response Minimum

Jika terjadi dugaan compromise:

1. jangan hapus log
2. rotate secret yang terdampak
3. revoke session
4. isolate service jika perlu
5. identifikasi scope
6. backup bukti
7. patch root cause
8. review akun privileged
9. review data exposure
10. dokumentasikan timeline incident

## 30. Secure Production Checklist

Sebelum production:

- [ ] HTTPS aktif
- [ ] HSTS aktif
- [ ] CSP aktif
- [ ] debug off
- [ ] production secrets berbeda
- [ ] `.env` tidak masuk repo
- [ ] DB user bukan superuser
- [ ] DB tidak public tanpa kebutuhan
- [ ] rate limit aktif
- [ ] admin MFA aktif jika tersedia
- [ ] file storage private
- [ ] upload validation aktif
- [ ] authorization test lulus
- [ ] IDOR test lulus
- [ ] injection test lulus
- [ ] backup aktif
- [ ] restore test pernah dilakukan
- [ ] audit log aktif
- [ ] secret scan lulus
- [ ] dependency scan lulus
- [ ] no critical/high unresolved vulnerability
- [ ] no backdoor/debug bypass
- [ ] production build reproducible

## 31. References

- OWASP Application Security Verification Standard 5.0: https://owasp.org/www-project-application-security-verification-standard/
- OWASP SQL Injection Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Secrets Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
