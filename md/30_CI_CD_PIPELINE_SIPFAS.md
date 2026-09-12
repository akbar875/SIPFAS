# CI CD Pipeline SIPFAS

## Pull Request Pipeline
Urutan minimum:
1. checkout
2. install locked dependencies
3. lint
4. format check
5. typecheck
6. unit test
7. integration test
8. secret scan
9. dependency vulnerability scan
10. build
11. migration validation

## Branch Protection
Main branch:
- pull request required
- review required
- required checks
- no force push
- direct push dibatasi

## Build
Build menghasilkan artifact immutable.

Catat:
- commit SHA
- build ID
- dependency lock
- migration version

## Staging
Setelah merge:
1. deploy staging
2. run migration
3. smoke test
4. E2E
5. security smoke test

## Production
Membutuhkan approval.

Deploy artifact yang sudah diuji di staging.

## Secret Scan
Pipeline gagal jika secret nyata terdeteksi.

## Dependency Scan
Critical/high vulnerability harus:
- diperbaiki
- atau memiliki risk acceptance resmi sebelum release

## Migration Validation
CI:
- create DB kosong
- run migration
- run seed
- test schema

## Deployment Checks
Sebelum production:
- env valid
- backup ready
- storage private
- debug off
- HTTPS
- rate limit
- audit
- no test admin account

## Rollback
Simpan artifact versi sebelumnya.

Database migration dirancang backward-compatible jika memungkinkan.

## Larangan
- mematikan test hanya agar pipeline hijau
- deploy source lokal yang belum commit
- menyimpan secret production di pipeline file
- skip security scan tanpa dokumentasi
