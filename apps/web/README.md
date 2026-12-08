# SIPFAS Web

`apps/web` hanya menangani portal publik masyarakat: melihat informasi, membuat laporan tanpa login, dan nantinya memeriksa perkembangan laporan melalui tracking ticket.

Admin Pemerintah, Supervisor, dan Petugas Lapangan tidak memiliki halaman kerja di aplikasi ini. Mereka menggunakan portal internal `apps/admin` pada base path `/admin` dan session cookie internal yang berbeda.
