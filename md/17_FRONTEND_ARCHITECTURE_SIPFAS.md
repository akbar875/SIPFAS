# Frontend Architecture SIPFAS

## Target
Masyarakat dan Petugas menggunakan mobile-first.
Admin dan Supervisor memprioritaskan tablet/desktop.

## Struktur
Contoh:

```text
src/
  app/
  components/
    ui/
    forms/
    reports/
    maps/
    dashboard/
  features/
    auth/
    reports/
    assignments/
    notifications/
  lib/
    api/
    validation/
    format/
  hooks/
  types/
```

## Component Rules
Shared:
Button, Input, Select, Modal, Badge, Table, Pagination, Alert.

Domain:
ReportCard, ReportTimeline, ReportStatusBadge, AssignmentPanel, WorkResultGallery.

Jangan membuat page component terlalu besar.

## Data Fetching
Permission dan filter data dilakukan server-side.
Client cache bukan authorization layer.

## Form
Setiap form:
- label
- error per field
- loading
- disabled submit
- success state
- retry state

## Report Wizard
Step:
1. kategori
2. foto
3. lokasi
4. deskripsi
5. review
6. success

Draft client boleh, tetapi jangan menyimpan secret/token/PII berlebihan.

## Double Submit
Disable submit saat request.
Server tetap memakai idempotency protection.

## Status
Tampilkan:
- label
- icon
- color

Warna bukan satu-satunya indikator.

## Table
Admin/Supervisor:
- server pagination
- filter
- sort allow-list
- mobile fallback card

## Map
Lazy-load library.
Jangan render marker tanpa batas.

## Image
List memakai thumbnail.
Full image hanya detail.

## Error
Gunakan safe error UI.
Jangan tampilkan raw server exception.

## Security
- no unsanitized HTML
- no secret in localStorage
- no console log PII production
- no client-side-only role gate

## Accessibility
Gunakan semantic HTML.
Focus visible.
Keyboard usable.
ARIA hanya jika elemen native tidak cukup.
