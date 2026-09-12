# Seed and Migration SIPFAS

## Migration
Semua schema change melalui migration.

Contoh nama:
`20260910_create_reports`
`20260911_add_sla_deadlines`

## Rules
- migration yang sudah production tidak diedit
- review SQL generated
- backup sebelum perubahan berisiko
- migration harus dapat dijalankan otomatis

## Initial Department Seed
- PUPR
- DISHUB
- DLH
- BPBD

## Initial Category Seed
- Jalan Berlubang
- Jalan Retak
- Jalan Amblas
- Drainase Tersumbat
- Drainase Rusak
- Genangan
- Trotoar Rusak
- Jembatan Rusak
- Lampu Jalan Rusak
- Rambu Rusak
- Halte Rusak
- Taman Rusak
- Bangku Taman Rusak
- Tempat Sampah Umum Rusak
- Fasilitas Lainnya

## Development Users
Boleh membuat user test hanya pada dev.

Gunakan config:
`SEED_DEV_USERS=true`

Production:
false.

Tidak boleh ada akun admin default dengan password tetap.

## Idempotent Seed
Gunakan upsert berdasarkan code unik.

## Rollback
Perubahan destructive harus punya recovery plan.

Jangan drop column data penting langsung.
Gunakan:
1. deprecate
2. stop writing
3. migrate data
4. remove pada release berikutnya

## Enum Change
Jika status berubah:
- mapping nilai lama
- validate count
- test pada staging

## Migration CI
CI harus:
- membuat DB kosong
- menjalankan seluruh migration
- menjalankan seed master
- menjalankan test schema

Staging juga harus menguji upgrade dari versi sebelumnya.
