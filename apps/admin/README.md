# SIPFAS Admin Dashboard

`apps/admin` adalah frontend terpisah untuk seluruh actor internal SIPFAS: Admin Pemerintah, Supervisor, dan Petugas Lapangan. Semua actor internal login melalui portal ini; portal masyarakat berada di `apps/web` dan tidak menyediakan login internal.

Jangan menambahkan halaman publik Masyarakat di sini. Workspace Supervisor dan Petugas Lapangan tetap berada di portal internal yang sama, tetapi akses navigasi dan data harus mengikuti role/session server. Semua data diambil melalui API Gateway; aplikasi ini tidak mengakses database.
