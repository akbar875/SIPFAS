# API Specification SIPFAS

## Konvensi
Base path: `/api/v1`

Format utama: JSON.
Upload dapat menggunakan multipart atau signed upload flow.

Setiap endpoint terlindungi wajib melakukan:
1. authenticate
2. authorize
3. validate
4. execute business rule
5. audit jika sensitif
6. return safe DTO

## Authentication
POST `/auth/register`
Role: publik.
Membuat akun Masyarakat.

POST `/auth/login`
Body: email, password.

POST `/auth/logout`

POST `/auth/forgot-password`
Response harus generik agar tidak membocorkan email terdaftar.

POST `/auth/reset-password`

## Category
GET `/categories`
Mengembalikan kategori aktif.

## Citizen report
POST `/reports`
Role: CITIZEN.
Body:
- categoryId
- description
- latitude
- longitude
- address optional
- landmark optional
- photo references
- idempotencyKey

GET `/reports/my`
Query:
status, sort, cursor/page.

GET `/reports/:id`
Permission-aware.

## Admin
GET `/admin/reports/incoming`

GET `/admin/reports`

POST `/admin/reports/:id/verify`

POST `/admin/reports/:id/reject`
Reason wajib.

POST `/admin/reports/:id/request-info`

PUT `/admin/reports/:id/routing`

PUT `/admin/reports/:id/priority`

POST `/admin/reports/:id/assign`

## Officer
GET `/officer/tasks`

GET `/officer/tasks/:id`

POST `/officer/tasks/:id/start-inspection`

POST `/officer/tasks/:id/start-work`

POST `/officer/tasks/:id/submit-result`
Body:
- note
- work photo references

Petugas tidak boleh mengirim status Selesai.

## Supervisor
GET `/supervisor/reports/overdue`

GET `/supervisor/escalations`

GET `/supervisor/verifications`

POST `/supervisor/reports/:id/approve-result`

POST `/supervisor/reports/:id/reject-result`
Reason wajib.

POST `/supervisor/reports/:id/reassign`

POST `/supervisor/reports/:id/reopen`

POST `/supervisor/reports/:id/change-deadline`
Old/new deadline dan reason harus diaudit.

## Follow-up
POST `/reports/:id/follow-ups`
Role: owner citizen.
Server memeriksa cooldown.

## Confirmation
POST `/reports/:id/confirmation`
Body:
- resolved boolean
- reason jika false
- evidence optional

## Rating
POST `/reports/:id/rating`

## Notification
GET `/notifications`

POST `/notifications/:id/read`

POST `/notifications/read-all`

## Map
GET `/map/reports`
Query:
bbox, status, categoryId, priority, departmentId.

Server harus membatasi jumlah marker.

## Dashboard
GET `/dashboard/citizen`
GET `/dashboard/admin`
GET `/dashboard/officer`
GET `/dashboard/supervisor`

## Upload
POST `/uploads/images`

Wajib:
- auth
- rate limit
- extension allow-list
- MIME validation
- magic bytes
- size limit
- generated filename

## Export
POST `/admin/exports/reports`

Body:
- filters
- format PDF/XLSX

Audit wajib.

## Error envelope
```json
{
  "error": {
    "code": "REPORT_INVALID_STATE",
    "message": "Status laporan sudah berubah.",
    "requestId": "req_xxx"
  }
}
```

## HTTP status
200 success.
201 created.
400 malformed input.
401 unauthenticated.
403 forbidden.
404 not found atau hidden private resource.
409 conflict.
422 business validation.
429 rate limited.
500 safe internal error.

Jangan pernah mengembalikan stack trace atau raw database error.
