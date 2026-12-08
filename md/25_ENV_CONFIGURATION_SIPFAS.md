# Environment Configuration SIPFAS

## Prinsip
Secret tidak boleh disimpan di repository. Setiap environment memiliki nilai berbeda.

## Environment
- development
- staging
- production

## Contoh variable
```text
APP_ENV=
APP_URL=
DATABASE_URL=
AUTH_SECRET=
SESSION_COOKIE_NAME=
OBJECT_STORAGE_ENDPOINT=
OBJECT_STORAGE_REGION=
OBJECT_STORAGE_BUCKET=
OBJECT_STORAGE_ACCESS_KEY=
OBJECT_STORAGE_SECRET_KEY=
MAP_PROVIDER_URL=
MAP_PROVIDER_TOKEN=
RATE_LIMIT_REDIS_URL=
LOG_LEVEL=
ERROR_TRACKING_DSN=
```

Gunakan hanya variable yang benar-benar diperlukan.

## .env.example
Boleh berisi nama key dan contoh non-secret.

Contoh:
```text
APP_ENV=development
APP_URL=http://localhost:3000
DATABASE_URL=
AUTH_SECRET=
```

Jangan taruh credential nyata.

## Startup Validation
Aplikasi harus gagal start jika variable kritis tidak ada.

Validasi:
- URL valid
- enum environment valid
- secret minimum length
- bucket tidak kosong di production

## Production Rules
- debug false
- secret berbeda dari staging
- cookie secure
- public client env hanya yang memang boleh dilihat browser
- no local fallback credential

## Secret Rotation
Dokumentasikan:
1. siapa yang boleh rotate
2. generate secret baru
3. deploy support dua secret jika perlu
4. revoke secret lama
5. monitor error

## Git Ignore
Wajib ignore:
- .env
- .env.local
- *.pem
- *.key
- production dump
- credential JSON

## Client Environment
Jangan expose:
- database URL
- auth secret
- storage secret
- server token

Map token yang memang client-side harus dibatasi origin dan quota jika provider mendukung.

## Logging
Jangan print seluruh environment saat startup.

## Tracking Ticket Recovery Links

Pemulihan ticket dapat memakai kontak terdaftar langsung dan membuka sesi tracking terbatas 45 menit. Cara ini tidak memerlukan layanan email/SMS. Jika organisasi mengaktifkan recovery link sekali pakai sebagai opsi tambahan, gateway memerlukan:

- `WEB_ORIGIN`: HTTPS origin portal publik; digunakan untuk membentuk tautan recovery.
- `RECOVERY_LINK_HMAC_SECRET`: secret acak minimal 32 byte untuk menyimpan hash token recovery.
- `RECOVERY_LINK_DELIVERY_WEBHOOK_URL`: endpoint HTTPS layanan email/SMS. Opsional.
- `RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET`: secret acak minimal 32 byte untuk menandatangani request webhook. Wajib jika URL webhook diisi.

Gateway mengirim `POST` JSON dengan `type: sipfas.tracking_recovery_link.v1`, `eventId`, `channel`, `destination`, `recoveryUrl`, dan `expiresInMinutes`. Header `X-SIPFAS-Timestamp` berisi epoch millisecond dan `X-SIPFAS-Signature` berisi `sha256=<hex HMAC-SHA256>` dari string `<timestamp>.<raw JSON body>`. Penerima harus membandingkan signature secara constant-time, menolak timestamp di luar jendela lima menit, dan mencegah pemrosesan ganda berdasarkan `eventId`.

Request webhook memuat data kontak dan tautan bearer yang singkat masa berlakunya. Batasi akses, jangan simpan token atau body mentah pada log, dan kirim tautan hanya melalui channel yang diminta.
