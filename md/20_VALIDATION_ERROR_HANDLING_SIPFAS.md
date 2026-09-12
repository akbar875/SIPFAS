# Validation and Error Handling SIPFAS

## Prinsip
Frontend validation membantu UX.
Backend validation menjadi sumber keamanan dan integritas.

## Authentication
Email:
- format valid
- trim
- normalize lowercase

Password:
- mengikuti security policy
- tidak dikirim ulang ke response

Phone:
- normalize
- validasi panjang dan karakter

## Report
Category:
harus aktif.

Description:
10 sampai 500 karakter.

Photo:
1 sampai 5, format dan size sesuai policy.

Latitude:
-90 sampai 90.

Longitude:
-180 sampai 180.

Alamat:
optional tetapi panjang dibatasi.

## Assignment
Officer:
- aktif
- sesuai scope
- tidak boleh user role lain

Target:
- timestamp valid
- mengikuti business rule

## Verification
Reject:
reason wajib.

Approve:
current status valid.

## Follow-up
Reason code harus allow-list.
Cooldown divalidasi server.

## Rating
Score integer 1 sampai 5.
Hanya tersedia setelah report selesai.

## Error Codes
- AUTH_INVALID_CREDENTIALS
- AUTH_REQUIRED
- ACCESS_FORBIDDEN
- REPORT_NOT_FOUND
- REPORT_INVALID_STATE
- REPORT_ALREADY_SUBMITTED
- REPORT_PHOTO_REQUIRED
- LOCATION_INVALID
- CATEGORY_INACTIVE
- OFFICER_INACTIVE
- SLA_INVALID_TARGET
- FOLLOW_UP_COOLDOWN
- UPLOAD_INVALID_TYPE
- UPLOAD_TOO_LARGE
- RATE_LIMITED
- INTERNAL_ERROR

## Error Envelope
```json
{
  "error": {
    "code": "REPORT_INVALID_STATE",
    "message": "Status laporan sudah berubah. Muat ulang halaman.",
    "requestId": "req_123"
  }
}
```

## Production Error
Jangan expose:
- stack trace
- SQL query
- environment variable
- internal path
- secret
- raw exception

## Retry
GET dapat diretry.
Mutation hanya diretry jika idempotent atau memakai idempotency key.

## UX Error
User harus tahu:
- apa yang salah
- bagian mana yang perlu diperbaiki
- apakah bisa mencoba lagi

Jangan tampilkan istilah teknis yang tidak perlu.

## Logging
Server log menyimpan detail teknis dengan request ID.
Client menerima pesan aman.
