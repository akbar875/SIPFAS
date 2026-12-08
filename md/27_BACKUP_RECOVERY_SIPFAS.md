# Backup and Recovery SIPFAS

## Scope
Backup mencakup:
- PostgreSQL 17 dengan PostGIS 3.5
- object storage
- migration history
- konfigurasi non-secret
- dokumentasi deployment

## Database Backup
Production minimum:
- backup otomatis harian
- encrypted
- access controlled

Jika platform mendukung:
gunakan point-in-time recovery.

## Target Awal
Untuk project awal:
- RPO 24 jam
- RTO 8 jam

Target resmi production harus ditentukan pemilik layanan.

## Object Storage
Gunakan:
- versioning jika tersedia
- lifecycle policy
- replication jika diperlukan

## Restore Test
Backup tidak dianggap cukup jika belum pernah diuji restore.

Lakukan restore ke environment terisolasi.

## Recovery Procedure
1. identifikasi incident
2. hentikan write jika ada corruption
3. tentukan recovery point
4. restore database
5. verifikasi object storage
6. jalankan migration jika dibutuhkan
7. cek jumlah data
8. smoke test
9. buka traffic kembali
10. dokumentasikan incident

## Validation Setelah Restore
Periksa:
- user count
- report count
- timeline
- assignment
- verification
- photo references
- audit log
- notification critical

## Access
Backup production hanya dapat diakses role infrastructure tertentu.

Developer biasa tidak otomatis memperoleh akses dump production.

## Secret
Jangan menaruh secret plaintext ke file backup dokumentasi.

Secret manager menggunakan mekanisme recovery platform masing-masing.
