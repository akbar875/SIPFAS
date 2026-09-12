# E2E Test Cases SIPFAS

## E2E-001 Create Report
Precondition:
Citizen login.

Steps:
1. Buka Buat Laporan.
2. Pilih Jalan Berlubang.
3. Upload foto valid.
4. Pilih lokasi.
5. Isi deskripsi.
6. Review.
7. Submit.

Expected:
- report number dibuat
- status Menunggu Verifikasi
- muncul di Laporan Saya
- timeline dibuat

## E2E-002 Admin Verification
1. Admin login.
2. Buka laporan masuk.
3. Verifikasi.
4. Pilih PUPR dan bidang.
5. Set priority.

Expected:
status dan audit terupdate.

## E2E-003 Assignment
1. Admin membuka report.
2. Pilih officer.
3. Set target.
4. Submit.

Expected:
officer melihat tugas baru.

## E2E-004 Officer Work
1. Officer login.
2. Buka tugas.
3. Mulai pemeriksaan.
4. Mulai penanganan.
5. Upload hasil.
6. Isi catatan.
7. Submit.

Expected:
status Menunggu Verifikasi Hasil.

## E2E-005 Supervisor Approve
1. Supervisor membuka queue hasil.
2. Membandingkan foto.
3. Approve.

Expected:
status Selesai.

## E2E-006 Citizen Confirm
Citizen memilih Sudah Selesai.

Expected:
status tetap selesai dan rating tersedia.

## E2E-007 Citizen Disagree
Citizen memilih Belum Selesai, mengisi reason dan bukti opsional.

Expected:
status Menunggu Evaluasi.

## E2E-008 Supervisor Reopen
Expected:
status Dibuka Kembali dan dapat diassign ulang.

## E2E-009 Overdue
Gunakan controlled test clock.

Expected:
is_overdue true, escalation muncul.

## E2E-010 Cross User
Citizen A membuka report Citizen B.

Expected:
403 atau 404 aman.

## E2E-011 Wrong Officer
Officer A membuka task Officer B.

Expected:
denied.

## E2E-012 Malicious Upload
Upload SVG atau executable rename JPG.

Expected:
ditolak.

## E2E-013 Double Submit
Replay request dengan idempotency key sama.

Expected:
satu report saja.

## E2E-014 Illegal State
Officer mencoba mengubah report menjadi Selesai.

Expected:
ditolak server.

## E2E-015 Export
Admin export data dengan filter bulan tertentu.

Expected:
data sesuai filter, permission benar, audit tercatat.
