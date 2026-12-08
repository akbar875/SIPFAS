# Form UAT pilot SIPFAS

Tanggal persiapan: 20 Oktober 2026 WIB. Form ini belum merupakan persetujuan UAT.

Isi sebelum uji: kandidat rilis/commit, URL staging, wilayah/kategori, jumlah petugas/warga, target beban, penanggung jawab teknis, penanggung jawab dinas, waktu mulai, serta lokasi bukti privat. Gunakan data warga sintetis selama pengujian.

| Skenario | Hasil yang diharapkan | Status/bukti/penguji |
| --- | --- | --- |
| Laporan dalam batas pilot | Kategori aktif diterima, tiket tracking hanya diberikan kepada pelapor | Belum diuji pengelola |
| Titik di luar batas dan kategori nonaktif | Pengajuan ditolak tanpa laporan tersimpan | Belum diuji pengelola |
| Verifikasi dan routing beberapa dinas | Setiap supervisor melihat dinasnya; dinas lain ditolak | Belum diuji pengelola |
| Inspeksi dan kebutuhan pekerjaan | Hanya petugas yang ditugaskan dapat memulai/mengisi asesmen | Belum diuji pengelola |
| Pemilihan crew/PIC | Keahlian aktif, scope, ketersediaan, dan kapasitas diperiksa | Belum diuji pengelola |
| Tiga foto pekerjaan | Pemilik dan tujuan foto cocok; foto warga/foto petugas lain ditolak | Belum diuji pengelola |
| Review dan perbaikan | Supervisor menerima atau mengembalikan hasil dengan alasan | Belum diuji pengelola |
| Eskalasi | Kendala tampil pada antrean, progres tetap ada, keputusan sesuai scope | Belum diuji pengelola |
| Tracking dan feedback | Kontak saja tidak membuka laporan; feedback menunggu moderasi; data pribadi tidak tampil publik | Belum diuji pengelola |
| Profil/master/keamanan | Perubahan tersimpan; pembaruan versi lama mendapat 409; role tidak dapat diubah dari profil | Belum diuji pengelola |
| Pencabutan sesi | Sesi yang dicabut kehilangan akses; login ulang mengikuti konfigurasi akun | Belum diuji pengelola |
| Restart dan retry | Laporan, penugasan, audit, profil dan idempotency bertahan; request ulang tidak menggandakan tindakan | Belum diuji pengelola |
| Gangguan notifikasi | Tugas tetap tersimpan; outbox melakukan retry tanpa menggandakan notifikasi | Belum diuji pengelola |
| Backup/restore staging | API dihentikan; backup konsisten; restore ke target kosong; media dan database dapat dibaca | Belum diuji pengelola |
| Respons operasional | Petugas dapat memahami antrean, penolakan, konflik, dan alur bantuan dari perangkat yang dipakai | Belum diuji pengelola |

Catat setiap masalah beserta tingkat dampak, langkah reproduksi, pemilik perbaikan, dan bukti uji ulang. Go hanya setelah masalah kritis/tinggi ditutup, penanggung jawab insiden tersedia, backup dapat dipulihkan, target latensi/beban staging terpenuhi, dan pemilik layanan menyetujui cakupan pilot.

Keputusan: belum ditetapkan. Nama/tanggal persetujuan pengelola: belum diisi.
