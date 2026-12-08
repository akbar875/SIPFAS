# Map and Geolocation SIPFAS

## Fungsi
Map dipakai untuk:
- memilih lokasi laporan
- melihat lokasi tugas
- memonitor sebaran laporan

## Flow Masyarakat
1. User membuka step lokasi dan melihat satu peta, satu marker, tombol Gunakan Lokasi Saya, panel koordinat yang dapat diedit, satu kolom Alamat Lengkap, serta kolom detail/patokan.
2. Browser hanya meminta permission setelah user menekan Gunakan Lokasi Saya.
3. Setelah lokasi perangkat didapat, sistem langsung memperbarui koordinat dan marker lalu melakukan reverse geocoding. User tidak perlu menekan tombol konfirmasi kedua.
4. Hasil reverse geocoding mengisi kolom Alamat Lengkap. Kolom yang sama tetap dapat dikoreksi atau ditulis manual.
5. User dapat memilih atau menggeser marker, atau mengedit koordinat pada panel yang sama. Perubahan koordinat diterapkan setelah user keluar dari kolom dengan nilai valid; tidak ada tombol Gunakan Koordinat terpisah.
6. Pemilihan titik baru mencoba mengisi ulang kolom Alamat Lengkap. User tetap dapat mengedit hasilnya.
7. User mengisi detail/patokan jika diperlukan dan mengirim laporan; koordinat dan alamat tersimpan bersama laporan.

## Validation
Latitude: -90 sampai 90.
Longitude: -180 sampai 180.

## Privacy
Tidak ada continuous tracking.
Lokasi hanya diambil saat user melakukan aksi.
Lokasi yang disimpan adalah lokasi fasilitas rusak.

## Reverse Geocoding
Boleh digunakan untuk membantu alamat.
Jangan menjadikannya satu-satunya sumber kebenaran.
User boleh mengoreksi alamat atau menambah patokan.
Hasilnya harus ditampilkan pada kolom Alamat Lengkap yang sama dengan input manual.
Jika layanan gagal, user tetap dapat mengisi kolom alamat itu secara manual dan melanjutkan form.

## Peta Masyarakat
Jika menampilkan laporan:
- jangan tampilkan identitas pelapor
- jangan tampilkan nomor telepon
- jangan tampilkan email
- jangan tampilkan catatan internal

## Admin/Supervisor Map
Filter:
- bounding box
- status
- category
- priority
- department
- date
- region

## Officer Map
Hanya menampilkan tugas dalam scope.

## Performance
Gunakan:
- bounding-box query
- clustering
- marker limit
- lazy loading

Jangan mengirim semua report sekaligus.

## Geospatial Index
Jika volume tinggi, pertimbangkan PostGIS dan spatial index.

## Duplicate Candidate
Kriteria awal:
- kategori sama
- jarak <= radius konfigurasi
- waktu berdekatan

Default radius:
50 meter.

Tidak boleh auto-merge.

## Fallback
Jika permission lokasi ditolak:
user memilih marker atau mengisi koordinat secara manual; form tetap dapat digunakan.

Jika geolocation tidak didukung atau melewati batas waktu:
user dapat mencoba kembali atau memilih marker/koordinat manual.

Jika provider map gagal:
alamat dan koordinat yang sudah ada tetap dapat digunakan; sediakan input manual yang ada tanpa meminta user menekan tombol konfirmasi lokasi kedua.

Jika reverse geocoding gagal:
kolom Alamat Lengkap tetap dapat diisi dan diedit manual.
