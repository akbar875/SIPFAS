# Deployment and DevOps SIPFAS

## Environment
Pisahkan:
- development
- staging
- production

## Production Components
- reverse proxy/load balancer
- application
- PostgreSQL
- private object storage
- scheduled worker
- centralized log
- monitoring
- backup

## Deployment Principle
Build once, deploy immutable artifact.

Jangan edit source langsung di server.

## HTTPS
Wajib.
HTTP redirect ke HTTPS.
HSTS setelah domain dan HTTPS stabil.

## Database
- private network jika tersedia
- least privilege DB user
- backup otomatis
- pooling
- no superuser app connection

## Storage
- private bucket
- signed access
- lifecycle policy
- versioning jika tersedia

## Deployment Strategy
Gunakan:
- rolling
- blue-green
- atau platform deployment dengan rollback

## Migration Order
1. backup
2. run compatible migration
3. deploy app
4. smoke test
5. monitor

## Health Endpoints
`/health/live`
untuk proses hidup.

`/health/ready`
untuk readiness dependency penting.

Jangan expose secret atau detail database pada health response.

## Production Config
- debug off
- secure cookie
- CSP
- HSTS
- CORS allow-list
- rate limit
- logging
- audit

## Rollback Trigger
- error rate naik signifikan
- auth gagal massal
- data corruption indication
- latency berat
- storage failure kritis

## Smoke Test
- landing
- login
- report flow pada staging
- DB
- object storage
- notification
- scheduler

## No Manual Shortcut
Jangan upload source dengan FTP sebagai proses utama.
Jangan deploy dari uncommitted laptop state.
