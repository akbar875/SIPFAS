# SIPFAS — Sistem Pengaduan Fasilitas Umum Kota Depok

SIPFAS adalah aplikasi web untuk melaporkan kerusakan fasilitas umum di Kota Depok,
seperti jalan, jembatan, drainase, taman, rambu, dan lampu lalu lintas. Warga dapat
mengirim laporan tanpa membuat akun dan memantau penanganannya dengan kode tracking.
Admin Pemerintah, Supervisor, dan Petugas Lapangan menggunakan portal internal untuk
memverifikasi laporan, mengelola penugasan, dan memperbarui progres sesuai peran.

## Akses web

| Portal | Tautan | Kegunaan |
| --- | --- | --- |
| Portal warga | [sipfas.vercel.app](https://sipfas.vercel.app/) | Membuat dan melacak laporan tanpa login. |
| Portal petugas | [sipfas.vercel.app/admin/login](https://sipfas.vercel.app/admin/login) | Masuk dengan akun internal untuk menangani laporan. |

## Cara melapor

1. Buka portal warga dan pilih **Buat laporan**.
2. Isi nama lengkap, nomor telepon atau WhatsApp, dan email. Setujui penggunaan data kontak untuk komunikasi terkait laporan.
3. Pilih kategori fasilitas yang rusak. Gunakan **Kategori lainnya** jika jenis fasilitas belum tersedia.
4. Unggah 1–5 foto kondisi dalam format JPG, PNG, atau WebP.
5. Tentukan lokasi pada peta, isi alamat, dan tambahkan detail lokasi seperti patokan terdekat.
6. Jelaskan kerusakan dan dampaknya dalam 10–500 karakter. Periksa kembali isian, lalu pilih **Kirim laporan**.
7. Simpan **nomor laporan** sebagai referensi dan **kode tracking** untuk mengakses perkembangan laporan.

Untuk memantau penanganan, buka kembali portal warga, pilih **Cek laporan**, lalu
masukkan **kode tracking**. Halaman pelacakan menampilkan status, riwayat perkembangan,
dan informasi penanganan yang sudah tersedia. Simpan kode tracking secara pribadi
karena kode tersebut memberikan akses ke detail laporan.

## Tech stack

| Lapisan | Teknologi |
| --- | --- |
| Portal warga dan petugas | React 19, TypeScript, dan Vite |
| Peta dan lokasi | MapLibre GL dan OpenStreetMap |
| API | Node.js 22 dan NestJS 11 dengan Express |
| Penyimpanan data | PostgreSQL, PostGIS, dan TypeORM |
| Deployment | Vercel untuk portal web dan relay unggahan, Railway untuk API Gateway, serta Docker Compose untuk lingkungan lokal dan pilot |
| Pengembangan dan pengujian | npm Workspaces, ESLint, Vitest, dan GitHub Actions |

Repositori ini menggunakan monorepo. [`apps/web`](apps/web) berisi portal warga,
[`apps/admin`](apps/admin) berisi portal petugas, dan [`apps/api-gateway`](apps/api-gateway)
menyediakan API bersama di `/api/v1`. Tipe data dan kontrak event bersama berada di
[`packages/`](packages/), sedangkan konfigurasi deployment berada di [`infra/`](infra/).
