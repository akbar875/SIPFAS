# Map and Geolocation SIPFAS

## Fungsi
Map dipakai untuk:
- memilih lokasi laporan
- melihat lokasi tugas
- memonitor sebaran laporan

## Flow Masyarakat
1. User membuka step lokasi.
2. User memilih Gunakan Lokasi Saya atau titik manual.
3. Browser meminta permission bila diperlukan.
4. Marker tampil.
5. User dapat menggeser marker.
6. User mengisi alamat/patokan.
7. Koordinat disimpan saat submit.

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
user memilih marker manual.

Jika provider map gagal:
alamat dan koordinat yang sudah ada tetap dapat digunakan.
