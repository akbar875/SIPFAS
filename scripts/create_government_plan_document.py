from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.shared import Pt, RGBColor

from create_business_documents import (
    OUTPUT,
    add_body,
    add_bullets,
    add_cover,
    add_heading,
    add_label_paragraph,
    add_numbered,
    add_page_number,
    add_table,
    configure_document,
)


OUT = OUTPUT / "Rencana_Pengembangan_SIPFAS_2026_2027.docx"


# Build and save the SIPFAS development plan for government services.
def build_document() -> Path:
    doc = Document()
    configure_document(doc, "Rencana Pengembangan SIPFAS")
    for section in doc.sections:
        footer_p = section.footer.paragraphs[0]
        footer_p.text = "SIPFAS  |  Rencana Pengembangan     "
        for run in footer_p.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(8)
            run.font.color.rgb = RGBColor.from_string("666666")
        add_page_number(footer_p)
    add_cover(
        doc,
        "Rencana Pengembangan SIPFAS 2026 2027",
        "Roadmap pengembangan layanan dan operasional dua belas bulan",
        "Pimpinan, pemilik layanan, dan tim pelaksana",
        organization="Unit pengelola layanan",
        date_text="24 September 2026",
    )

    add_heading(doc, "Ringkasan Keputusan")
    add_body(
        doc,
        (
            'SIPFAS dikembangkan sebagai platform layanan yang membantu '
            'warga dan '
            'petugas mengelola laporan fasilitas umum secara terukur. '
            'Keberhasilannya '
            'diukur dari akses, ketepatan tindak lanjut, transparansi '
            'status, pemerataan '
            'layanan, dan manfaatnya bagi perencanaan pemeliharaan fasilitas '
            'umum.'
        )
    )
    add_body(
        doc,
        (
            'Rencana yang disarankan adalah enam fase dari Oktober 2026 '
            'sampai September '
            '2027. Pelaksanaan dimulai dari pilot terbatas, menguji proses dan '
            'kapasitas, lalu memperluas layanan setelah bukti pelayanan, '
            'perlindungan '
            'data, kesiapan sumber daya, dan dukungan antarunit terpenuhi.'
        )
    )
    add_body(
        doc,
        (
            'Pengelolaan diarahkan pada manfaat pengguna, kepatuhan, '
            'kesinambungan '
            'operasi, dan perbaikan kualitas layanan.'
        )
    )

    add_heading(doc, "Tujuan dan Ruang Lingkup")
    add_bullets(doc, [
        (
            'Menyediakan kanal pengaduan fasilitas umum yang mudah diakses '
            'dan dapat '
            'digunakan tanpa biaya oleh warga.'
        ),
        (
            'Memastikan setiap laporan memiliki instansi penanggung jawab, '
            'status yang '
            'jelas, dan batas waktu tindak lanjut.'
        ),
        (
            'Memberi dasar data untuk pemeliharaan fasilitas, prioritas '
            'perbaikan, dan '
            'koordinasi lintas unit.'
        ),
        (
            'Menjaga kerahasiaan data pribadi serta membuka informasi '
            'kinerja hanya '
            'dalam bentuk yang aman dan diperlukan.'
        ),
        (
            'Menyediakan kanal bantuan bagi warga yang menghadapi keterbatasan '
            'perangkat, koneksi, bahasa, atau kemampuan digital.'
        ),
    ])

    add_heading(doc, "Arah Pengelolaan")
    add_table(doc, ["Aspek", "Arah pengelolaan SIPFAS"], [
        [
            "Tujuan",
            (
                'Meningkatkan kualitas layanan dan memastikan proses '
                'penanganan laporan '
                'berjalan konsisten.'
            )
        ],
        [
            "Sumber daya",
            'Menggunakan anggaran, personel, dan pengadaan yang dapat '
            'dipertanggungjawabkan.'
        ],
        [
            "Penerima manfaat",
            'Warga, petugas lapangan, pimpinan, dan unit yang membutuhkan '
            'akses layanan.'
        ],
        [
            "Ukuran keberhasilan",
            (
                'Akses mudah, laporan ditindaklanjuti, waktu layanan '
                'membaik, mutu '
                'terverifikasi, dan manfaat dapat diukur.'
            )
        ],
        [
            "Akuntabilitas",
            (
                'Keputusan, anggaran, akses data, kinerja, dan insiden dapat '
                'ditelusuri '
                'serta dilaporkan.'
            )
        ],
        [
            "Keberlanjutan",
            (
                'Layanan tetap berjalan setelah proyek selesai melalui '
                'pemilik operasi, '
                'anggaran rutin, SOP, dan transfer pengetahuan.'
            )
        ],
    ], [1.4, 5.25], 8.7)

    add_heading(doc, "Kondisi Awal")
    add_bullets(doc, [
        (
            'Kebutuhan fungsional, alur peran, status laporan, keamanan, '
            'observability, '
            'dan desain layanan telah terdokumentasi.'
        ),
        (
            'Portal publik, portal internal, dan layanan backend sudah '
            'tersedia untuk '
            'pengembangan dan pengujian.'
        ),
        (
            'Unit test dan build aplikasi telah berjalan, tetapi uji proses '
            'bisnis '
            'menyeluruh, pilot pengguna, operasi produksi, backup, dan '
            'dukungan layanan '
            'belum dibuktikan.'
        ),
        (
            'Mandat lintas unit, kapasitas petugas, kebijakan data, '
            'pengadaan, anggaran '
            'operasi, dan kanal alternatif perlu disepakati sebelum '
            'peluncuran publik.'
        ),
    ])

    add_heading(doc, "Hasil yang Diharapkan Setelah Dua Belas Bulan")
    add_bullets(doc, [
        'Satu alur pengaduan yang disepakati dari penerimaan sampai '
        'konfirmasi penyelesaian.',
        (
            'Pilot publik yang menghasilkan bukti akses, adopsi, kecepatan, '
            'mutu, '
            'kepuasan, dan beban kerja petugas.'
        ),
        (
            'Tim operasi lintas unit dengan peran, jadwal dukungan, prosedur '
            'eskalasi, '
            'dan pengganti yang jelas.'
        ),
        (
            'Kebijakan data yang diterapkan pada akses, penyimpanan, '
            'publikasi, '
            'penghapusan, dan respons insiden.'
        ),
        (
            'Laporan manfaat publik dan biaya operasi untuk menentukan '
            'cakupan layanan '
            'pada tahun berikutnya.'
        ),
    ])

    add_heading(doc, "Prinsip Pelaksanaan")
    add_numbered(doc, [
        "Mulai terbatas dan perluas berdasarkan bukti pelayanan.",
        'Tetapkan target sesuai kapasitas nyata unit terkait dan petugas '
        'lapangan.',
        (
            'Setiap fitur harus memiliki pemilik proses, dasar kebutuhan '
            'publik, dan '
            'ukuran manfaat.'
        ),
        (
            'Privasi, aksesibilitas, kanal alternatif, dan keselamatan warga '
            'menjadi '
            'syarat sejak pilot.'
        ),
        (
            'Keputusan lanjut, tunda, atau hentikan dibuat pada akhir setiap '
            'fase dengan '
            'bukti yang disepakati.'
        ),
        (
            'Dokumentasi, data, dan pengetahuan operasi dikelola secara '
            'resmi dan dapat '
            'diteruskan saat personel berubah.'
        ),
    ])

    add_heading(doc, "Roadmap Dua Belas Bulan")
    phases = [
        [
            "0",
            "Mandat dan kesiapan",
            "1-31 Okt 2026",
            "Sponsor, pemilik layanan, wilayah pilot, baseline, anggaran awal",
            "Charter dan cakupan disetujui"
        ],
        [
            "1",
            "Fondasi layanan",
            "Nov-Des 2026",
            "SOP, kebijakan data, koordinasi, dukungan, dan kesiapan sistem",
            "Kesiapan internal disahkan"
        ],
        [
            "2",
            "Pilot internal",
            "Jan-Feb 2027",
            "Simulasi kasus, pelatihan, kapasitas, dan perbaikan proses",
            "90 persen skenario kritis lulus"
        ],
        [
            "3",
            "Pilot publik terbatas",
            "Mar-Apr 2027",
            "Layanan pada wilayah dan kategori terbatas dengan bantuan aktif",
            "Target layanan minimum tercapai"
        ],
        [
            "4",
            "Perluasan terkendali",
            "Mei-Jun 2027",
            "Penambahan cakupan, dukungan resmi, dan pelaporan pimpinan",
            "Risiko Tinggi memiliki tindakan"
        ],
        [
            "5",
            "Stabilisasi dan rencana tahun kedua",
            "Jul-Sep 2027",
            "Evaluasi manfaat publik, biaya, dan keputusan kelanjutan",
            "Cakupan berikutnya disetujui"
        ],
    ]
    add_table(
        doc,
        ["Fase", "Nama", "Waktu", "Hasil utama", "Gerbang keputusan"],
        phases,
        [0.42, 1.42, 1.08, 2.6, 1.25],
        8.0
    )

    add_heading(doc, "Rincian Fase")
    phase_details = [
        ("Fase 0 Mandat dan Kesiapan", [
            (
                'Terbitkan charter yang menjelaskan tujuan layanan, sponsor, '
                'pemilik '
                'layanan, kewenangan, dan jalur keputusan.'
            ),
            (
                'Pilih dua atau tiga kategori fasilitas dan wilayah pilot '
                'berdasarkan '
                'urgensi, volume, serta kesiapan unit penanggung jawab.'
            ),
            (
                'Ukur baseline waktu penerimaan, verifikasi, penugasan, '
                'penyelesaian, '
                'volume laporan, dan kanal yang digunakan.'
            ),
            (
                'Susun daftar persetujuan hukum, privasi, pengadaan, '
                'anggaran, dan '
                'komunikasi publik.'
            ),
        ], (
            'Lanjut apabila owner, cakupan, baseline, dan anggaran fase '
            'berikutnya telah '
            'disetujui.'
        )),
        ("Fase 1 Fondasi Layanan", [
            (
                'Sahkan SOP lintas unit, definisi status, prioritas '
                'keselamatan, dan '
                'batas waktu layanan.'
            ),
            (
                'Tentukan target layanan per kategori berdasarkan kapasitas '
                'nyata, bukan '
                'target seragam untuk semua unit.'
            ),
            (
                'Selesaikan kebijakan privasi, masa simpan, hak akses, '
                'publikasi, '
                'penghapusan, dan respons insiden.'
            ),
            (
                'Siapkan helpdesk, backup, monitoring, pelaporan, pemulihan, '
                'dan '
                'prosedur pergantian petugas.'
            ),
            'Lengkapi kebutuhan sistem yang menghambat pengujian dan '
            'penggunaan stabil.',
        ], (
            'Lanjut apabila proses dapat dijalankan tanpa keputusan ad hoc '
            'dan kontrol '
            'wajib tersedia.'
        )),
        ("Fase 2 Pilot Internal", [
            (
                'Latih admin, supervisor, petugas, operator helpdesk, dan '
                'perwakilan '
                'unit terkait dengan kasus realistis.'
            ),
            (
                'Simulasikan laporan normal, darurat, duplikat, salah '
                'instansi, '
                'terlambat, ditolak, dan dibuka kembali.'
            ),
            'Ukur waktu kerja, kapasitas harian, kualitas data, dan hambatan '
            'kerja antarunit.',
            (
                'Perbaiki SOP, formulir, notifikasi, dashboard, dan materi '
                'pelatihan '
                'berdasarkan bukti simulasi.'
            ),
        ], (
            'Lanjut apabila sedikitnya 90 persen skenario kritis lulus dan '
            'tidak ada '
            'risiko Ekstrem terbuka.'
        )),
        ("Fase 3 Pilot Publik Terbatas", [
            (
                'Buka layanan pada wilayah, kategori, dan periode yang '
                'diumumkan kepada '
                'masyarakat.'
            ),
            (
                'Sediakan bantuan petugas, loket, atau kanal lain bagi '
                'pengguna yang '
                'tidak dapat memakai aplikasi.'
            ),
            (
                'Pantau antrean, waktu layanan, pembukaan kembali, kepuasan, '
                'akses '
                'setara, privasi, dan beban petugas setiap hari.'
            ),
            (
                'Jelaskan cakupan, target, status, cara eskalasi, dan '
                'keterbatasan pilot '
                'melalui komunikasi publik yang sederhana.'
            ),
        ], (
            'Lanjut apabila target minimum tercapai selama empat minggu dan '
            'keluhan '
            'kritis memiliki tindak lanjut.'
        )),
        ("Fase 4 Perluasan Terkendali", [
            (
                'Tambahkan wilayah atau kategori satu per satu setelah '
                'kapasitas dan '
                'pemilik layanan siap.'
            ),
            (
                'Aktifkan forum eskalasi, review mutu, laporan pimpinan, dan '
                'jadwal '
                'dukungan yang jelas.'
            ),
            (
                'Pastikan biaya operasi, personel, kontrak, dan dukungan '
                'teknis tersedia '
                'sebelum cakupan ditambah.'
            ),
            "Publikasikan ringkasan kinerja tanpa membuka data pribadi warga.",
        ], (
            'Lanjut apabila mutu, biaya, akses setara, dan risiko Tinggi '
            'terkendali.'
        )),
        ("Fase 5 Stabilisasi dan Rencana Tahun Kedua", [
            (
                'Analisis pola kerusakan untuk membantu perencanaan '
                'pemeliharaan dan '
                'prioritas anggaran.'
            ),
            (
                'Kurangi langkah kerja yang tidak perlu dan gunakan '
                'otomatisasi yang '
                'tetap memiliki kontrol manusia.'
            ),
            (
                'Evaluasi manfaat publik, biaya operasi, kepuasan, akses, '
                'ketepatan '
                'layanan, dan kinerja antarunit.'
            ),
            (
                'Susun rencana tahun kedua berdasarkan bukti, termasuk '
                'kategori, '
                'wilayah, integrasi, personel, dan anggaran.'
            ),
        ], (
            'Perluasan tahun kedua hanya disetujui apabila manfaat publik, '
            'biaya, dan '
            'risiko residual dapat dipertanggungjawabkan.'
        )),
    ]
    for title, actions, gate in phase_details:
        add_heading(doc, title, 2)
        add_bullets(doc, actions)
        add_label_paragraph(doc, "Gerbang keputusan", gate)

    add_heading(doc, "Penyelesaian Masalah Prioritas")
    add_body(
        doc,
        (
            'Masalah yang ditemukan pada manajemen risiko dijadikan '
            'pekerjaan wajib '
            'dalam roadmap. Setiap masalah memiliki tindakan penyelesaian, '
            'penanggung '
            'jawab, batas waktu, dan bukti selesai. Perluasan layanan tidak '
            'dilanjutkan '
            'apabila masalah kritis belum memiliki tindakan yang berjalan '
            'dan hasil yang '
            'dapat diverifikasi.'
        )
    )

    add_heading(doc, "Tata Kelola Kapasitas dan Kesiapan", 2)
    add_table(doc, ["Masalah", "Penyelesaian", "Waktu", "Bukti selesai"], [
        [
            "B01 Kepemilikan program tidak jelas",
            (
                'Tetapkan sponsor, pemilik layanan per kategori, matriks '
                'kewenangan, '
                'forum keputusan, dan batas waktu eskalasi.'
            ),
            "Sebelum pilot",
            "Charter, surat penetapan, RACI, dan daftar pemilik"
        ],
        [
            "B02 Kapasitas petugas tidak mencukupi",
            (
                'Ukur volume dan waktu per kasus, tetapkan kapasitas serta '
                'batas '
                'antrean, mulai dari wilayah terbatas, dan siapkan petugas '
                'tambahan '
                'sementara.'
            ),
            "Fase 0-3",
            "Baseline kapasitas, jadwal petugas, dan dashboard backlog"
        ],
        [
            "B04 Eskalasi antarunit tidak berjalan",
            (
                'Tetapkan unit utama dan pengganti per kategori, batas '
                'penerimaan tugas, '
                'forum penyelesaian sengketa, serta pengambilalihan sementara.'
            ),
            "Sebelum pilot publik",
            "Matriks disposisi, SLA penerimaan, dan log eskalasi"
        ],
        [
            "B05 Anggaran operasi tidak berlanjut",
            (
                'Hitung total biaya tiga tahun, pisahkan biaya wajib dan '
                'pilihan, lalu '
                'masukkan operasi, dukungan, dan pemeliharaan ke anggaran '
                'rutin.'
            ),
            "Sebelum perluasan",
            "Rencana biaya tiga tahun dan persetujuan anggaran"
        ],
        [
            "B14 Persetujuan hukum atau pengadaan terlambat",
            (
                'Buat daftar dokumen, jalur review paralel, tenggat '
                'persetujuan, dan '
                'pemilik tugas sejak fase awal.'
            ),
            "Fase 0-1",
            "Checklist kepatuhan, keputusan hukum, dan jadwal pengadaan"
        ],
    ], [1.65, 3.55, 0.95, 1.85], 8.0)

    add_heading(doc, "Kepercayaan Adopsi dan Mutu Layanan", 2)
    add_table(doc, ["Masalah", "Penyelesaian", "Waktu", "Bukti selesai"], [
        [
            "B03 Kepercayaan masyarakat menurun",
            (
                'Tetapkan target realistis, tampilkan status dan alasan '
                'penundaan, '
                'verifikasi sebelum menutup laporan, ukur kepuasan, dan '
                'siapkan '
                'komunikasi pemulihan.'
            ),
            "Fase 2-5",
            "SLA publik, laporan kepuasan, dan audit kasus dibuka kembali"
        ],
        [
            "B06 Pengguna tidak memakai proses baru",
            (
                'Sahkan SOP, latih pengguna per peran, dampingi pilot, '
                'pantau penggunaan '
                'aktual, dan hentikan pencatatan informal untuk kasus yang '
                'sudah masuk.'
            ),
            "Fase 1-3",
            "Daftar pelatihan, adopsi minimal 80 persen, dan audit proses"
        ],
        [
            "B09 Laporan palsu, duplikat, atau tidak lengkap",
            (
                'Gunakan validasi bertingkat, formulir sederhana, penandaan '
                'duplikat, '
                'permintaan data ulang, dan analisis pola penyalahgunaan.'
            ),
            "Fase 2-3",
            "Aturan validasi, laporan duplikat, dan rasio penolakan"
        ],
        [
            "B10 Layanan tidak dapat diakses semua warga",
            (
                'Sediakan kanal alternatif, bantuan petugas atau loket, uji '
                'aksesibilitas, dan ukur penggunaan berdasarkan wilayah '
                'serta kebutuhan '
                'pengguna.'
            ),
            "Fase 1-3",
            "Kanal alternatif aktif, hasil uji akses, dan laporan pemerataan"
        ],
        [
            "B12 KPI mendorong penutupan prematur",
            (
                'Definisikan selesai berdasarkan bukti hasil, pantau '
                'pembukaan kembali, '
                'audit sampel, dan seimbangkan kecepatan dengan mutu.'
            ),
            "Sebelum KPI berlaku",
            "Definisi selesai, audit sampel, dan rasio pembukaan kembali"
        ],
        [
            "B13 Lonjakan laporan tidak tertangani",
            (
                'Tetapkan ambang lonjakan, mode darurat, prioritas '
                'keselamatan, petugas '
                'cadangan, pesan publik, dan lakukan latihan berkala.'
            ),
            "Sebelum pilot publik",
            "Runbook lonjakan, hasil simulasi, dan daftar petugas cadangan"
        ],
    ], [1.65, 3.55, 0.95, 1.85], 8.0)

    add_heading(doc, "Data Vendor Keberlanjutan dan Manfaat", 2)
    add_table(doc, ["Masalah", "Penyelesaian", "Waktu", "Bukti selesai"], [
        [
            "B07 Data digunakan di luar tujuan layanan",
            (
                'Klasifikasikan data, tetapkan matriks akses dan masa '
                'simpan, minta '
                'persetujuan yang diperlukan, audit akses, dan siapkan '
                'respons insiden.'
            ),
            "Sebelum data publik",
            "Kebijakan data, matriks akses, dan hasil audit"
        ],
        [
            "B08 Pergantian pimpinan menghentikan program",
            (
                'Lembagakan mandat, keputusan komite, target manfaat, '
                'dokumentasi, paket '
                'transisi, dan sponsor pengganti.'
            ),
            "Setiap transisi",
            "Paket serah terima, keputusan formal, dan sponsor pengganti"
        ],
        [
            "B11 Ketergantungan vendor meningkat",
            (
                'Tetapkan kepemilikan data, ekspor standar, SLA, '
                'dokumentasi, transfer '
                'pengetahuan, dan uji rencana keluar.'
            ),
            "Sebelum kontrak",
            "Uji ekspor, dokumen SLA, dan rencana keluar"
        ],
        [
            "B15 Manfaat proyek tidak dapat dibuktikan",
            (
                'Ambil baseline waktu, biaya, mutu, dan kepuasan; tetapkan '
                'rumus KPI; '
                'lakukan review triwulanan; tunda ekspansi jika bukti belum '
                'tersedia.'
            ),
            "Fase 0 dan triwulanan",
            "Baseline, dashboard manfaat, dan laporan triwulanan"
        ],
    ], [1.65, 3.55, 0.95, 1.85], 8.0)

    add_heading(doc, "Urutan Pelaksanaan Penyelesaian", 2)
    add_table(doc, [
        "Periode",
        "Fokus penyelesaian",
        "Hasil yang harus tersedia"
    ], [
        [
            "Hari 1-30",
            "B01, B02, B04, B07, dan B14",
            'Mandat, pemilik, baseline kapasitas, matriks eskalasi, dan '
            'daftar persetujuan'
        ],
        [
            "Hari 31-60",
            "B05, B06, B09, B10, dan B13",
            (
                'Rencana biaya, SOP, pelatihan, kanal alternatif, aturan '
                'validasi, dan '
                'simulasi lonjakan'
            )
        ],
        [
            "Hari 61-90",
            "B03, B08, B11, B12, dan B15",
            (
                'Rencana komunikasi, paket transisi, uji portabilitas, '
                'definisi selesai, '
                'dan baseline manfaat'
            )
        ],
        [
            "Setiap bulan dan triwulan",
            "Meninjau seluruh tindakan dan risiko residual",
            "Laporan status, bukti tindakan, keputusan lanjut atau koreksi"
        ],
    ], [1.35, 2.35, 4.3], 8.2)

    add_heading(doc, "Program Kerja")
    workstreams = [
        [
            "Tata kelola publik",
            'Charter, kewenangan, forum keputusan, register risiko, laporan '
            'pimpinan',
            "Sponsor dan koordinator program"
        ],
        [
            "Proses layanan",
            "SOP, standar waktu, eskalasi, pembagian wilayah, review mutu",
            "Pemilik layanan dan pemilik proses"
        ],
        [
            "Sumber daya tim",
            'Pelatihan, penjadwalan, dukungan, evaluasi adopsi, transfer '
            'pengetahuan',
            "Pimpinan unit dan change lead"
        ],
        [
            "Produk dan teknologi",
            "Prioritas kebutuhan, stabilitas, keamanan, integrasi, dokumentasi",
            "Product owner dan technical lead"
        ],
        [
            "Data dan privasi",
            "Klasifikasi, akses, masa simpan, kualitas, publikasi aman",
            "Pemilik data dan hukum"
        ],
        [
            "Operasi dan kesinambungan",
            "Helpdesk, monitoring, insiden, backup, pemulihan, vendor",
            "Koordinator operasi"
        ],
        [
            "Manfaat dan anggaran",
            (
                'Baseline, indikator pelayanan, biaya operasi, evaluasi, dan '
                'rencana '
                'anggaran lanjutan'
            ),
            "Sponsor, keuangan, dan pemilik layanan"
        ],
        [
            "Komunikasi pengguna",
            'Sosialisasi, panduan, kanal bantuan, umpan balik, pengumuman '
            'perubahan',
            "Komunikasi dan pemilik layanan"
        ],
    ]
    add_table(
        doc,
        ["Program kerja", "Cakupan", "Penanggung jawab"],
        workstreams,
        [1.45, 4.2, 1.4],
        8.3
    )

    add_heading(doc, "Struktur Tim yang Disarankan")
    add_body(
        doc,
        (
            'Komposisi berikut digunakan untuk memastikan fungsi layanan '
            'publik '
            'tertutup. Jumlah personel ditetapkan setelah cakupan pilot dan '
            'beban kerja '
            'tiap unit terkait dihitung.'
        )
    )
    add_table(doc, ["Peran", "Tanggung jawab utama", "Keterlibatan"], [
        [
            "Sponsor program",
            "Mandat, anggaran, penyelesaian hambatan lintas instansi",
            "Bulanan dan saat eskalasi"
        ],
        [
            "Koordinator program",
            "Jadwal, keputusan, risiko, dependency, dan pelaporan",
            "Penuh"
        ],
        [
            "Pemilik layanan",
            "Mutu proses, target waktu, kapasitas, dan penerimaan hasil",
            "Penuh pada fase aktif"
        ],
        [
            "Pemilik proses",
            "SOP, kebutuhan pengguna, alur kerja, dan perbaikan",
            "Fase 0-4"
        ],
        [
            "Tim pengembangan",
            "Produk, integrasi, perbaikan, dan dokumentasi teknis",
            "Penuh"
        ],
        [
            "QA dan keamanan",
            "Test, UAT, kontrol keamanan, dan bukti rilis",
            "Menjelang pilot dan rilis"
        ],
        [
            "Operasi dan helpdesk",
            "Monitoring, bantuan, insiden, pemulihan, dan vendor",
            "Mulai fase 1 dan berlanjut"
        ],
        [
            "Kepatuhan dan pemilik data",
            "Kebijakan, privasi, pengadaan, dan masa simpan",
            "Pada keputusan terkait"
        ],
        [
            "Komunikasi dan pendamping pengguna",
            "Sosialisasi, akses alternatif, dan umpan balik",
            "Fase 2-4"
        ],
        [
            "Perwakilan unit terkait",
            "Validasi proses, kapasitas, pilot, dan eskalasi",
            "Paruh waktu terjadwal"
        ],
    ], [1.55, 4.25, 1.2], 8.3)

    add_heading(doc, "Kerangka Anggaran dan Sumber Daya")
    add_body(
        doc,
        (
            'Anggaran SIPFAS perlu disusun sebagai biaya layanan dan total '
            'biaya '
            'kepemilikan sekurang-kurangnya tiga tahun. Nilai rupiah '
            'ditetapkan setelah '
            'cakupan pilot, pilihan hosting, model dukungan, integrasi, dan '
            'kebutuhan '
            'unit terkait disepakati.'
        )
    )
    add_bullets(doc, [
        "Pembangunan, penyempurnaan, dan pengujian aplikasi.",
        'Hosting, penyimpanan foto, backup, monitoring, keamanan, dan '
        'konektivitas.',
        'Lisensi atau layanan pihak ketiga yang benar-benar diperlukan untuk '
        'layanan publik.',
        (
            'Pelatihan petugas, sosialisasi pengguna, bantuan akses, dan '
            'pendampingan '
            'unit terkait.'
        ),
        'Operasi harian, pemeliharaan, respons insiden, audit, dan pengujian '
        'berkala.',
        (
            'Cadangan untuk lonjakan laporan, pemulihan bencana, pergantian '
            'kebijakan, '
            'dan perubahan regulasi.'
        ),
    ])

    doc.add_page_break()
    add_heading(doc, "Indikator Keberhasilan Pelayanan")
    metrics = [
        [
            "Akses warga",
            (
                'Persentase laporan pada cakupan pilot yang masuk melalui '
                'SIPFAS atau '
                'kanal bantuan resmi'
            ),
            "Baseline fase 0; target ditetapkan sebelum fase 3"
        ],
        [
            "Adopsi petugas",
            "Persentase tindakan yang dicatat di SIPFAS tanpa proses paralel",
            "Minimal 80 persen saat pilot publik"
        ],
        [
            "Kecepatan verifikasi",
            "Median waktu dari laporan masuk sampai keputusan verifikasi",
            "Target per kategori berdasarkan baseline"
        ],
        [
            "Ketepatan waktu",
            "Persentase laporan selesai dalam standar waktu kategori",
            "Minimal 85 persen pada cakupan pilot"
        ],
        [
            "Mutu penyelesaian",
            "Persentase laporan selesai yang tidak dibuka kembali",
            "Minimal 90 persen"
        ],
        [
            "Kepuasan warga",
            "Rating atau survei setelah penyelesaian",
            "Target ditetapkan setelah baseline pilot"
        ],
        [
            "Akses setara",
            'Penggunaan dan hambatan menurut wilayah, kanal, dan kebutuhan '
            'pengguna',
            "Tidak ada kelompok pilot tanpa kanal yang dapat digunakan"
        ],
        [
            "Biaya pelayanan",
            "Biaya operasi per laporan yang selesai dan terverifikasi",
            "Dilaporkan per triwulan"
        ],
        [
            "Keandalan",
            "Ketersediaan layanan dan jumlah insiden kritis",
            "Minimal 99,5 persen setelah go live"
        ],
        [
            "Manfaat kebijakan",
            (
                'Jumlah temuan fasilitas yang dipakai dalam rencana '
                'pemeliharaan atau '
                'prioritas anggaran'
            ),
            "Dilaporkan setiap triwulan"
        ],
    ]
    add_table(
        doc,
        ["Indikator", "Cara ukur", "Target awal"],
        metrics,
        [1.4, 3.9, 1.7],
        8.0
    )

    add_heading(doc, "Rencana Sembilan Puluh Hari Pertama")
    add_table(doc, ["Periode", "Hasil yang harus selesai"], [
        [
            "Hari 1-30",
            (
                'Tetapkan charter, sponsor, pemilik layanan, forum '
                'keputusan, cakupan '
                'pilot, baseline, dependency, dan pemilik risiko.'
            )
        ],
        [
            "Hari 31-60",
            (
                'Sahkan SOP, standar waktu awal, kategori pilot, kebutuhan '
                'personel, '
                'kebijakan data, rencana pelatihan, dan estimasi anggaran.'
            )
        ],
        [
            "Hari 61-90",
            (
                'Selesaikan kesiapan operasi dan sistem, jalankan simulasi '
                'internal, '
                'perbaiki gap kritis, dan putuskan kesiapan pilot internal.'
            )
        ],
    ], [1.15, 5.9], 8.8)

    add_heading(doc, "Gerbang Keputusan")
    add_table(doc, ["Keputusan", "Kriteria minimum", "Pihak yang menyetujui"], [
        [
            "Mulai pilot internal",
            'Pemilik layanan, SOP, skenario, data uji, dukungan, dan risiko '
            'utama siap',
            "Sponsor dan koordinator program"
        ],
        [
            "Mulai pilot publik",
            'UAT lulus, kebijakan data sah, kapasitas tersedia, kanal '
            'bantuan aktif',
            "Komite program"
        ],
        [
            "Perluas cakupan",
            (
                'Standar waktu, mutu, kepuasan, akses, dan beban kerja stabil '
                'sekurang-kurangnya empat minggu'
            ),
            "Sponsor dan pimpinan unit"
        ],
        [
            "Hentikan sementara",
            'Risiko keselamatan atau privasi, antrean tidak terkendali, atau '
            'pemulihan gagal',
            "Sponsor atau komandan insiden"
        ],
        [
            "Rencana tahun kedua",
            'Manfaat layanan, biaya, risiko residual, dan anggaran lanjutan '
            'disetujui',
            "Pimpinan program dan keuangan"
        ],
    ], [1.4, 4.3, 1.4], 8.2)

    add_heading(doc, "Pelaporan dan Akuntabilitas")
    add_bullets(doc, [
        (
            'Laporan mingguan untuk jadwal, hambatan, keputusan tertunda, '
            'kapasitas, dan '
            'risiko operasional.'
        ),
        (
            'Laporan bulanan kepada komite program untuk cakupan, anggaran, '
            'risiko '
            'Tinggi, mutu, dan keputusan fase.'
        ),
        (
            'Laporan pilot dua mingguan untuk volume, antrean, standar '
            'waktu, mutu, '
            'kepuasan, akses, dan insiden.'
        ),
        (
            'Evaluasi triwulanan untuk manfaat kebijakan, biaya pelayanan, '
            'pemerataan '
            'akses, vendor, dan kesiapan ekspansi.'
        ),
        (
            'Ringkasan kinerja publik diterbitkan tanpa identitas atau '
            'informasi yang '
            'dapat mengungkap data pribadi warga.'
        ),
    ])

    add_heading(doc, "Keputusan Awal yang Harus Diambil")
    add_numbered(doc, [
        (
            'Menetapkan sponsor, koordinator program, dan pemilik layanan '
            'pada setiap '
            'unit yang terlibat.'
        ),
        "Menentukan kategori fasilitas, wilayah, dan periode untuk pilot awal.",
        'Menyetujui perencanaan biaya tiga tahun dan sumber anggaran fase '
        'pertama.',
        'Menetapkan pemilik kebijakan data, privasi, pengadaan, operasi, dan '
        'komunikasi warga.',
        (
            'Menyetujui indikator pelayanan, baseline, serta kriteria '
            'lanjut, tunda, dan '
            'hentikan pada setiap fase.'
        ),
    ])

    add_heading(doc, "Kesimpulan")
    add_body(
        doc,
        (
            'SIPFAS perlu dikembangkan sebagai infrastruktur layanan yang '
            'dapat '
            'dipertanggungjawabkan. Prioritas dua belas bulan pertama adalah '
            'mengesahkan '
            'mandat, menguji kapasitas, menjaga akses setara, melindungi '
            'data pengguna, '
            'dan memastikan biaya operasi masuk dalam perencanaan. Perluasan '
            'hanya '
            'dilakukan ketika bukti menunjukkan layanan benar-benar membantu '
            'pengguna '
            'dan unit terkait.'
        )
    )

    doc.core_properties.title = "Rencana Pengembangan SIPFAS 2026 2027"
    doc.core_properties.subject = "Roadmap pengembangan layanan SIPFAS"
    doc.core_properties.author = "Tim Pengelola SIPFAS"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    return OUT


if __name__ == "__main__":
    print(build_document())
