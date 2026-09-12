# API Error Catalog SIPFAS

## Tujuan
Membuat error konsisten antara backend dan frontend.

## Format
```json
{
  "error": {
    "code": "ACCESS_FORBIDDEN",
    "message": "Anda tidak memiliki akses untuk tindakan ini.",
    "requestId": "req_xxx",
    "fields": {}
  }
}
```

`fields` hanya untuk validation error yang aman.

## Authentication
AUTH_REQUIRED
HTTP 401.
Pesan:
`Silakan masuk untuk melanjutkan.`

AUTH_INVALID_CREDENTIALS
HTTP 401.
Pesan:
`Email atau password tidak valid.`

AUTH_SESSION_EXPIRED
HTTP 401.

AUTH_RATE_LIMITED
HTTP 429.

## Authorization
ACCESS_FORBIDDEN
HTTP 403.

RESOURCE_NOT_ACCESSIBLE
HTTP 404 jika perlu menyembunyikan keberadaan resource.

## Report
REPORT_NOT_FOUND
404.

REPORT_INVALID_STATE
409.

REPORT_ALREADY_SUBMITTED
409.

REPORT_PHOTO_REQUIRED
422.

REPORT_DESCRIPTION_INVALID
422.

REPORT_CATEGORY_INVALID
422.

## Location
LOCATION_INVALID
422.

GEOLOCATION_UNAVAILABLE
422 atau client-specific fallback.

## Upload
UPLOAD_INVALID_TYPE
422.

UPLOAD_TOO_LARGE
413/422.

UPLOAD_CORRUPTED
422.

UPLOAD_LIMIT_EXCEEDED
422.

UPLOAD_PROCESSING_FAILED
500 safe message.

## Assignment
OFFICER_NOT_FOUND
404.

OFFICER_INACTIVE
422.

ASSIGNMENT_CONFLICT
409.

## SLA
SLA_INVALID_TARGET
422.

SLA_OVERRIDE_REASON_REQUIRED
422.

## Verification
VERIFICATION_REASON_REQUIRED
422.

VERIFICATION_INVALID_STATE
409.

## Follow Up
FOLLOW_UP_COOLDOWN
429 atau 422 sesuai design.

## Rating
RATING_NOT_ALLOWED
409.

RATING_ALREADY_EXISTS
409.

## Generic
VALIDATION_ERROR
422.

CONFLICT
409.

RATE_LIMITED
429.

INTERNAL_ERROR
500.

## Rules
- kode stabil
- message dapat dilokalisasi
- internal error detail hanya di server log
- jangan memasukkan SQL/stack pada message
