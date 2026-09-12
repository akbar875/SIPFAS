# Performance Optimization SIPFAS

## Target Awal
- initial useful content <= 3 detik pada koneksi normal
- API read p95 <= 800 ms untuk endpoint umum
- mutation p95 <= 1500 ms di luar upload/export

Target harus divalidasi dengan environment nyata.

## Database
Index berdasarkan query:
- reports.status
- reports.priority
- reports.category_id
- reports.department_id
- reports.created_at
- reports.target_completion_at
- assignments.officer_id
- notifications.user_id + read_at

Hindari N+1.

Gunakan select field yang diperlukan.

## Pagination
List wajib memakai:
- cursor
- atau page/limit server-side

Jangan load seluruh dataset.

## Dashboard
Gunakan aggregate query efisien.

Jika metric berat:
- cache pendek
- materialized view
- scheduled aggregation

hanya jika profiling menunjukkan perlu.

## Images
- thumbnail untuk list
- compression
- lazy loading
- ukuran responsif

## Map
- bounding box
- clustering
- marker cap
- geospatial index jika dibutuhkan

## Client Bundle
- lazy-load map/chart
- hindari library besar untuk fungsi kecil
- tree-shaking
- split role-specific pages

## Upload
Upload langsung ke object storage melalui signed mechanism dapat dipertimbangkan untuk skala tinggi, tetap dengan validation flow aman.

## Export
Batasi:
- periode
- jumlah row
- concurrent export

Untuk export besar:
gunakan background job.

## Caching
Boleh untuk:
- master category
- department list
- public config

Jangan cache response private lintas user tanpa key yang benar.

## Profiling
Ukur sebelum optimasi:
- DB query duration
- API duration
- bundle size
- image transfer
- map payload

## Load Test
Skenario:
- banyak citizen membuka landing
- submit report bersamaan
- Admin dashboard
- map viewport
- notification list
