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


OUT = OUTPUT / "Rencana_Pengembangan_Lanjutan_SIPFAS_Untuk_Umum_2026_2027.docx"


# Build and save the public-facing SIPFAS development plan.
def build_document() -> Path:
    doc = Document()
    configure_document(doc, "Rencana Pengembangan Lanjutan SIPFAS")
    for section in doc.sections:
        footer_p = section.footer.paragraphs[0]
        footer_p.text = "SIPFAS  |  Rencana Pengembangan Lanjutan     "
        for run in footer_p.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(8)
            run.font.color.rgb = RGBColor.from_string("666666")
        add_page_number(footer_p)

    add_cover(
        doc,
        "Rencana Pengembangan Lanjutan SIPFAS",
        "Rencana pengembangan layanan pengaduan fasilitas umum 2026 2027",
        "Warga, pimpinan, petugas, dan mitra layanan",
        organization="Unit pengelola layanan publik",
        date_text="24 September 2026",
    )

    add_heading(doc, "Ringkasan Singkat")
    add_body(
        doc,
        (
            'SIPFAS adalah layanan untuk melaporkan masalah fasilitas umum, '
            'seperti '
            'jalan rusak, drainase tersumbat, lampu jalan, taman, '
            'kebersihan, dan '
            'keadaan darurat.'
        )
    )
    add_body(
        doc,
        (
            'Rencana pengembangan lanjutan berfokus pada layanan yang mudah '
            'dipakai, '
            'tanggapan yang lebih cepat, status yang jelas, pembagian tugas '
            'yang tegas, '
            'dan perlindungan data pengguna.'
        )
    )
    add_body(
        doc,
        (
            'Pengembangan dilakukan bertahap. Setiap tahap diuji lebih dahulu, '
            'diperbaiki berdasarkan pengalaman pengguna, lalu diperluas jika '
            'sudah cukup '
            'siap.'
        )
    )

    add_heading(doc, "Apa yang Ingin Dicapai")
    add_bullets(doc, [
        (
            'Warga dapat mengirim laporan dengan informasi yang jelas, foto, '
            'dan lokasi '
            'bila diperlukan.'
        ),
        (
            'Warga dapat melihat apakah laporan sedang diperiksa, diteruskan, '
            'dikerjakan, atau sudah selesai.'
        ),
        "Setiap laporan memiliki petugas dan unit yang bertanggung jawab.",
        (
            'Warga yang tidak dapat menggunakan aplikasi tetap memiliki '
            'pilihan melalui '
            'petugas, loket, atau kanal bantuan.'
        ),
        (
            'Data laporan dapat membantu menentukan fasilitas mana yang '
            'perlu diperbaiki '
            'lebih dahulu.'
        ),
        (
            'Data pribadi hanya digunakan untuk kebutuhan layanan dan tidak '
            'ditampilkan '
            'sembarangan.'
        ),
    ])

    add_heading(doc, "Area Risiko dan Tindakan Penguatan")
    add_body(
        doc,
        (
            'Tabel ini merangkum area yang perlu dijaga selama SIPFAS '
            'dikembangkan dan '
            'dioperasikan. Penjelasan operasional untuk kapasitas petugas '
            'dan antrean '
            'disampaikan pada bagian berikutnya.'
        )
    )
    add_table(doc, ["Area", "Tindakan penguatan", "Indikator"], [
        [
            "Tata kelola",
            "Menetapkan admin utama, pemilik layanan, dan jalur keputusan.",
            "Peran tertulis dan keputusan tidak tertunda."
        ],
        [
            "Kapasitas dan antrean",
            (
                'Memisahkan antrean berdasarkan prioritas, menyediakan '
                'kapasitas minimum '
                'untuk P3 dan P4, serta mengaktifkan rencana tambahan saat '
                'beban '
                'meningkat.'
            ),
            "Antrean tiap kelompok terkendali."
        ],
        [
            "Pelacakan laporan",
            (
                'Menjaga status, riwayat, waktu pembaruan, dan alasan '
                'keterlambatan '
                'tetap terlihat oleh warga.'
            ),
            "Pertanyaan berulang berkurang."
        ],
        [
            "Kelengkapan dan duplikasi",
            (
                'Meminta informasi tambahan melalui tracking serta '
                'memverifikasi, '
                'menolak, atau menggabungkan laporan yang sama dengan alasan '
                'jelas.'
            ),
            "Data lengkap dan pekerjaan ganda berkurang."
        ],
        [
            "Akses warga",
            'Melakukan sosialisasi, menyediakan bantuan, kanal alternatif, '
            'dan video tutorial.',
            "Warga dapat melapor atau memperoleh bantuan."
        ],
        [
            "Keamanan data",
            'Mempertahankan kontrol akses, audit, pencadangan, dan prosedur '
            'insiden.',
            "Akses dapat ditelusuri dan insiden ditangani."
        ],
        [
            "Keberlanjutan operasi",
            (
                'Menyiapkan kebutuhan biaya, petugas, pemeliharaan, dan '
                'dukungan untuk '
                'beberapa tahun.'
            ),
            "Operasi memiliki rencana dan anggaran."
        ],
        [
            "Lonjakan laporan",
            (
                'Menerapkan verifikasi, prioritas keselamatan, koordinasi '
                'antarunit, dan '
                'rencana penambahan kapasitas.'
            ),
            "Laporan penting tetap tertangani."
        ],
        [
            "Pengukuran manfaat",
            'Mengukur waktu, mutu, biaya, kepuasan, dan hasil perbaikan '
            'secara berkala.',
            "Laporan manfaat tersedia dan dapat diperiksa."
        ],
    ], [1.75, 4.15, 2.1], 8.0)

    add_heading(doc, "Penanganan Kapasitas dan Antrean")
    add_body(
        doc,
        (
            'Penanganan laporan dimulai dari tingkat prioritas. Laporan P1 '
            'dan P2 '
            'ditangani lebih dahulu karena berkaitan dengan keselamatan atau '
            'layanan '
            'penting. Laporan P3 dan P4 tetap memiliki kapasitas dan jadwal '
            'kerja '
            'tersendiri sehingga tidak harus menunggu seluruh P1 dan P2 '
            'selesai. Setelah '
            'dikelompokkan berdasarkan prioritas, laporan dalam kelompok '
            'yang sama '
            'dikerjakan berdasarkan urutan masuk atau FIFO. Jika jumlah '
            'laporan P1 dan '
            'P2 melebihi kemampuan petugas, kapasitas tambahan diaktifkan '
            'secara '
            'bertahap.'
        )
    )
    add_table(doc, [
        "Kelompok",
        "Cara kerja",
        "Respons saat kapasitas kurang"
    ], [
        [
            "P1 Kritis",
            'Ditangani segera karena menyangkut keselamatan atau layanan '
            'penting.',
            "Tim utama dan bantuan tambahan diaktifkan."
        ],
        [
            "P2 Tinggi",
            "Ditangani cepat sesuai batas waktu layanan.",
            "Petugas internal atau lintas dinas diperbantukan."
        ],
        [
            "P3 Sedang",
            "Dikerjakan pada jalur standar dengan FIFO di kelompoknya.",
            'Kapasitas minimum dipertahankan; antrean dieskalasi jika '
            'melewati batas.'
        ],
        [
            "P4 Rendah",
            'Dijadwalkan berkala berdasarkan wilayah atau pekerjaan '
            'pemeliharaan.',
            "Dijadwalkan ulang atau dialihkan ke pekerjaan pemeliharaan."
        ],
    ], [1.2, 3.6, 3.2], 8.0)
    add_body(
        doc,
        (
            'Jika P1 dan P2 melebihi kapasitas, penambahan kapasitas '
            'dilakukan bertahap '
            'sesuai kebutuhan.'
        )
    )
    add_label_paragraph(
        doc,
        "Pembagian kewenangan.",
        (
            'Admin utama SIPFAS mengatur koordinasi lintas dinas, '
            'mengaktifkan rencana '
            'penambahan kapasitas pada tingkat layanan, dan memastikan '
            'perubahan '
            'penugasan serta status tercatat di sistem. Dinas pemilik '
            'laporan mengatur '
            'pelaksanaan teknis, yaitu menetapkan PIC, menugaskan petugas, '
            'mengarahkan '
            'pekerjaan, memeriksa hasil, dan memperbarui status. Admin utama '
            'tidak '
            'menggantikan kewenangan dinas dalam keputusan teknis, '
            'kepegawaian, atau '
            'pengadaan.'
        )
    )
    add_table(doc, [
        "Pilihan kapasitas",
        "Pihak yang mengatur",
        "Kapan digunakan",
        "Kontrol wajib"
    ], [
        [
            "Penataan petugas internal",
            (
                'Kepala atau supervisor dinas pemilik laporan menetapkan '
                'petugas dan '
                'membagi ulang tugas. Admin utama mencatat perubahan '
                'kapasitas dan '
                'memantau dampaknya.'
            ),
            (
                'Antrean meningkat, tetapi masih dapat ditangani dengan '
                'sumber daya di '
                'dinas tersebut.'
            ),
            "Surat tugas, batas waktu, kompetensi, dan ruang lingkup pekerjaan."
        ],
        [
            "Bantuan lintas dinas",
            (
                'PIC dinas pemilik laporan mengajukan kebutuhan. Admin utama '
                'mengoordinasikan permintaan dengan dinas lain, lalu '
                'pimpinan dinas '
                'pembantu menunjuk petugas.'
            ),
            (
                'Dibutuhkan kompetensi atau tenaga tambahan yang tersedia di '
                'perangkat '
                'daerah lain.'
            ),
            (
                'PIC tetap pada dinas pemilik laporan; serah terima, target, '
                'dan catatan '
                'pekerjaan wajib tersedia.'
            )
        ],
        [
            "Petugas cadangan atau kerja tambahan",
            (
                'Kepala dinas atau pejabat berwenang menyetujui penggunaan '
                'petugas '
                'cadangan atau kerja tambahan dengan dukungan bagian '
                'kepegawaian dan '
                'keuangan. Admin utama memantau antrean.'
            ),
            "Lonjakan bersifat sementara dan diperlukan pemulihan antrean.",
            (
                'Persetujuan resmi, aturan kepegawaian, anggaran, '
                'keselamatan, dan batas '
                'waktu kerja.'
            )
        ],
        [
            "Penyedia jasa",
            (
                'Dinas pemilik laporan menyusun kebutuhan teknis. PPK, pejabat '
                'pengadaan, atau unit pengadaan melaksanakan prosesnya. PIC '
                'dinas '
                'terkait mengawasi dan menerima hasil.'
            ),
            (
                'Pekerjaan lapangan atau teknis memiliki ruang lingkup, '
                'target, dan '
                'hasil yang terukur.'
            ),
            (
                'Proses pengadaan, target, bukti pekerjaan, perlindungan '
                'data, dan '
                'pemeriksaan akhir oleh PIC.'
            )
        ],
    ], [1.55, 2.45, 2.1, 1.9], 8.0)
    add_label_paragraph(
        doc,
        "Ketentuan pengadaan.",
        (
            'Dalam kondisi darurat, pengadaan dapat dilakukan melalui '
            'swakelola dan/atau '
            'penyedia sesuai Peraturan LKPP Nomor 6 Tahun 2024 '
            '(https://jdih.lkpp.go.id/regulation/download/peraturan-lkpp-nomo'
            'r-6-tahun-20'
            '24/1). Pekerjaan rutin mengikuti kerangka pengadaan pemerintah '
            'yang '
            'berlaku, termasuk Perpres Nomor 46 Tahun 2025 '
            '(https://jdih.lkpp.go.id/regulation/peraturan-presiden/peraturan'
            '-presiden-no'
            'mor-46-tahun-2025).'
        )
    )
    add_label_paragraph(
        doc,
        "Akuntabilitas.",
        (
            'PIC dari dinas pemilik laporan tetap menentukan tindakan '
            'teknis, memeriksa '
            'hasil, memperbarui status, dan berkomunikasi dengan warga. '
            'Admin utama '
            'memastikan permintaan bantuan, penugasan, dan perubahan status '
            'tercatat '
            'serta membantu eskalasi lintas dinas. Setiap pekerjaan harus '
            'memiliki '
            'target, bukti, dan persetujuan akhir. Supervisor mengevaluasi '
            'antrean P3 '
            'dan P4 agar tidak tertunda tanpa batas.'
        )
    )
    add_body(
        doc,
        (
            'Sebagian kapasitas mingguan dialokasikan untuk P3 dan P4. Jika '
            'antrean '
            'melewati batas waktu, supervisor mengaktifkan rencana tambahan. '
            'Bila '
            'perbaikan penuh belum dapat dilakukan, tindakan sementara '
            'seperti rambu, '
            'pembatas, atau pengamanan lokasi diberikan kepada warga.'
        )
    )

    add_heading(doc, "Siapa yang Bertanggung Jawab")
    add_body(
        doc,
        (
            'Karena laporan fasilitas umum dapat menyangkut beberapa bidang, '
            'SIPFAS '
            'membutuhkan satu pengelola utama dan beberapa pengelola sesuai '
            'bidang '
            'pekerjaan.'
        )
    )
    add_table(doc, ["Pihak", "Tanggung jawab utama"], [
        [
            "Dinas Komunikasi dan Informatika",
            (
                'Menjadi admin utama SIPFAS: mengelola akun dan hak akses, '
                'menjaga '
                'sistem, memantau keamanan, mengatur kategori laporan, dan '
                'memastikan '
                'sistem dapat digunakan.'
            )
        ],
        ["Dinas PUPR", "Menangani laporan jalan dan drainase."],
        [
            "Dinas Perhubungan",
            "Menangani laporan lampu jalan, rambu, dan fasilitas lalu lintas."
        ],
        [
            "Dinas Lingkungan Hidup",
            "Menangani laporan taman, kebersihan, dan fasilitas lingkungan."
        ],
        [
            "BPBD",
            'Menangani laporan yang berkaitan dengan keadaan darurat dan '
            'keselamatan.'
        ],
        [
            "Pimpinan program",
            (
                'Menetapkan arah, menyelesaikan hambatan lintas unit, dan '
                'memutuskan '
                'apakah layanan dapat diperluas.'
            )
        ],
        [
            "Petugas lapangan",
            (
                'Memeriksa kondisi, mengerjakan perbaikan, mengirim bukti '
                'pekerjaan, dan '
                'memperbarui status laporan.'
            )
        ],
    ], [2.35, 5.65], 8.3)

    add_heading(doc, "Cara Kerja yang Diharapkan Warga")
    add_numbered(doc, [
        'Warga mengirim laporan melalui SIPFAS atau kanal bantuan yang '
        'tersedia.',
        (
            'Petugas memeriksa kelengkapan informasi dan membandingkan '
            'laporan dengan '
            'laporan yang sudah ada.'
        ),
        (
            'Jika informasi belum cukup, warga menerima permintaan tambahan '
            'dan dapat '
            'menambah detail melalui halaman tracking.'
        ),
        (
            'Jika laporan sudah pernah disampaikan warga lain, petugas '
            'memberikan alasan '
            'penolakan atau penggabungan dan menghubungkannya dengan '
            'penanganan yang '
            'sedang berjalan.'
        ),
        (
            'Jika laporan valid, unit terkait menerima tugas dan menentukan '
            'langkah '
            'penanganan. Bila kapasitas kurang, supervisor mengaktifkan '
            'rencana '
            'penambahan kapasitas.'
        ),
        (
            'Petugas lapangan memeriksa kondisi, mengerjakan perbaikan '
            'sesuai prioritas, '
            'dan memperbarui status.'
        ),
        (
            'Hasil pekerjaan diperiksa sebelum laporan dinyatakan selesai. '
            'Warga dapat '
            'melihat perkembangannya dan memberikan penilaian.'
        ),
    ])

    add_heading(doc, "Tahapan Pengembangan Dua Belas Bulan")
    add_table(doc, ["Tahap", "Waktu", "Kegiatan utama", "Hasil bagi warga"], [
        [
            "1. Persiapan",
            "Okt-Nov 2026",
            (
                'Menetapkan peran, aturan layanan, wilayah uji coba, '
                'kebutuhan petugas, '
                'dan perlindungan data.'
            ),
            "Warga mengetahui cara melapor dan siapa yang menangani."
        ],
        [
            "2. Uji internal",
            "Des 2026-Jan 2027",
            (
                'Menguji alur dengan petugas, memperbaiki formulir, melatih '
                'pengguna, '
                'dan menguji keadaan darurat.'
            ),
            "Kesalahan dasar diperbaiki sebelum layanan dibuka lebih luas."
        ],
        [
            "3. Uji publik terbatas",
            "Feb-Mar 2027",
            'Membuka layanan pada wilayah dan jenis laporan tertentu dengan '
            'bantuan aktif.',
            'Warga dapat mencoba layanan dengan ruang perbaikan yang '
            'terkendali.'
        ],
        [
            "4. Perbaikan dan perluasan",
            "Apr-Jun 2027",
            'Menambah wilayah atau kategori secara bertahap setelah '
            'kapasitas dan mutu stabil.',
            "Lebih banyak laporan dapat ditangani tanpa mengurangi kualitas."
        ],
        [
            "5. Penataan berkelanjutan",
            "Jul-Sep 2027",
            (
                'Menilai manfaat, biaya, kepuasan, keamanan, dan kebutuhan '
                'pengembangan '
                'berikutnya.'
            ),
            'Warga mendapat layanan yang lebih stabil dan dapat '
            'dipertanggungjawabkan.'
        ],
    ], [1.35, 1.15, 3.25, 2.25], 8.0)

    add_heading(doc, "Pengembangan Tingkat Lanjut")
    add_table(doc, ["Pengembangan", "Manfaat yang diharapkan"], [
        [
            "Satu alur laporan dari awal sampai selesai",
            'Warga tidak perlu mengulang laporan ketika laporan berpindah ke '
            'unit lain.'
        ],
        [
            "Pemberitahuan perkembangan melalui kanal pilihan",
            (
                'Warga mendapat informasi perubahan status dan permintaan '
                'tambahan '
                'melalui email, WhatsApp, atau kanal lain yang telah '
                'dikonfigurasi.'
            )
        ],
        [
            "Video tutorial dan sosialisasi",
            (
                'Warga lebih mudah memahami cara membuat laporan, mengecek '
                'status, dan '
                'menambahkan informasi.'
            )
        ],
        [
            "Verifikasi dan penggabungan laporan serupa",
            (
                'Laporan yang sama tidak diproses berulang; warga tetap '
                'mendapat alasan '
                'dan rujukan penanganan yang jelas.'
            )
        ],
        [
            "Peta dan data wilayah",
            (
                'Petugas dapat melihat lokasi masalah dan menentukan prioritas '
                'berdasarkan kebutuhan.'
            )
        ],
        [
            "Hubungan dengan rencana pemeliharaan",
            'Data laporan membantu menentukan fasilitas yang perlu '
            'diperbaiki lebih dahulu.'
        ],
        [
            "Cara kerja khusus saat kejadian besar",
            'Laporan keselamatan dapat diprioritaskan ketika jumlah laporan '
            'meningkat tajam.'
        ],
        [
            "Akses untuk semua pengguna",
            (
                'Layanan dapat digunakan melalui aplikasi, bantuan petugas, '
                'loket, atau '
                'kanal alternatif.'
            )
        ],
        [
            "Ringkasan kinerja yang terbuka",
            'Masyarakat dapat melihat perkembangan layanan tanpa melihat '
            'data pribadi pelapor.'
        ],
        [
            "Pemindahan layanan yang aman",
            (
                'Data dan pengetahuan tetap dapat digunakan jika penyedia '
                'layanan atau '
                'anggota tim berubah.'
            )
        ],
    ], [2.65, 5.35], 8.2)

    add_heading(doc, "Perlindungan Data dan Keamanan")
    add_bullets(doc, [
        "Mengumpulkan hanya data yang diperlukan untuk menangani laporan.",
        (
            'Membatasi akses berdasarkan tugas, sehingga setiap orang hanya '
            'melihat data '
            'yang diperlukan.'
        ),
        (
            'Tidak menampilkan nama, nomor kontak, foto, atau lokasi '
            'sensitif kepada '
            'umum tanpa alasan yang jelas.'
        ),
        'Menyimpan salinan cadangan dan memiliki langkah pemulihan jika '
        'sistem terganggu.',
        'Mencatat perubahan dan akses penting agar dapat diperiksa jika '
        'terjadi masalah.',
        (
            'Memberi tahu pihak yang bertanggung jawab dan menjalankan '
            'langkah pemulihan '
            'jika terjadi insiden keamanan.'
        ),
    ])

    doc.add_page_break()
    add_heading(doc, "Cara Mengukur Keberhasilan")
    add_body(
        doc,
        (
            'Keberhasilan tidak hanya dilihat dari banyaknya laporan yang '
            'masuk. Yang '
            'lebih penting adalah apakah laporan ditangani dengan benar dan '
            'warga '
            'merasakan perbaikan.'
        )
    )
    add_table(doc, ["Yang diukur", "Cara melihat hasil", "Target awal"], [
        [
            "Kecepatan tanggapan",
            "Waktu dari laporan diterima sampai diperiksa.",
            "Target ditetapkan berdasarkan data awal tiap jenis laporan."
        ],
        [
            "Ketepatan waktu",
            "Jumlah laporan yang selesai sesuai batas waktu.",
            "Minimal 85 persen pada wilayah uji coba."
        ],
        [
            "Mutu penyelesaian",
            'Jumlah laporan yang tidak dibuka kembali karena masalah belum '
            'selesai.',
            "Minimal 90 persen."
        ],
        [
            "Kepuasan warga",
            "Penilaian warga setelah laporan selesai.",
            "Diukur sejak uji publik dan ditingkatkan setiap periode."
        ],
        [
            "Akses yang merata",
            "Perbandingan penggunaan dan hambatan antarwilayah serta kanal.",
            "Tidak ada wilayah uji coba tanpa pilihan kanal."
        ],
        [
            "Keandalan sistem",
            "Ketersediaan layanan dan jumlah gangguan penting.",
            "Minimal 99,5 persen setelah layanan stabil."
        ],
        [
            "Manfaat untuk perbaikan",
            "Jumlah data laporan yang dipakai untuk menentukan pemeliharaan.",
            "Dilaporkan setiap tiga bulan."
        ],
    ], [1.75, 3.35, 2.9], 8.0)

    add_heading(doc, "Rencana Sembilan Puluh Hari Pertama")
    add_table(doc, ["Periode", "Hal yang harus selesai"], [
        [
            "Hari 1-30",
            (
                'Menetapkan Diskominfo sebagai admin utama, menetapkan '
                'pemilik layanan '
                'tiap bidang, menentukan wilayah uji coba, dan mengukur '
                'jumlah petugas '
                'serta laporan.'
            )
        ],
        [
            "Hari 31-60",
            (
                'Menyelesaikan aturan layanan, pelatihan, perlindungan data, '
                'kanal '
                'bantuan, aturan laporan lengkap, dan rencana biaya.'
            )
        ],
        [
            "Hari 61-90",
            (
                'Menjalankan uji internal, simulasi laporan banyak dan '
                'keadaan darurat, '
                'memperbaiki kekurangan, lalu memutuskan kesiapan uji publik.'
            )
        ],
    ], [1.25, 6.75], 8.2)

    add_heading(doc, "Keputusan yang Perlu Ditetapkan")
    add_numbered(doc, [
        (
            'Menetapkan Dinas Komunikasi dan Informatika sebagai admin utama '
            'dan '
            'pengelola platform SIPFAS.'
        ),
        (
            'Menetapkan PUPR, Perhubungan, Lingkungan Hidup, dan BPBD '
            'sebagai pemilik '
            'layanan sesuai bidangnya.'
        ),
        'Menetapkan wilayah, kategori laporan, dan waktu pelaksanaan uji '
        'coba publik.',
        (
            'Menyetujui aturan perlindungan data, kanal bantuan, batas waktu '
            'layanan, '
            'dan cara penanganan keluhan.'
        ),
        'Menyetujui biaya operasi, petugas, pemeliharaan, dan evaluasi untuk '
        'tahun berikutnya.',
    ])

    doc.add_page_break()
    add_heading(doc, "Istilah Sederhana")
    add_table(doc, ["Istilah", "Arti sederhana"], [
        [
            "Uji coba",
            (
                'Membuka layanan dalam ruang lingkup terbatas untuk melihat '
                'apa yang '
                'sudah baik dan apa yang perlu diperbaiki.'
            )
        ],
        [
            "Admin utama",
            'Pengelola pusat yang mengatur sistem, pengguna, keamanan, dan '
            'pengaturan layanan.'
        ],
        [
            "Pemilik layanan",
            'Unit yang bertanggung jawab menangani jenis laporan tertentu '
            'sampai selesai.'
        ],
        [
            "Batas waktu layanan",
            "Waktu yang ditargetkan untuk memeriksa atau menyelesaikan laporan."
        ],
        [
            "Laporan dibuka kembali",
            'Laporan yang harus ditangani lagi karena masalah belum '
            'benar-benar selesai.'
        ],
    ], [1.9, 6.1], 8.2)

    add_heading(doc, "Kesimpulan")
    add_body(
        doc,
        (
            'Pengembangan lanjutan SIPFAS diarahkan untuk membuat layanan '
            'yang mudah '
            'dipahami, mudah diakses, dan dapat dipercaya. Admin utama '
            'mengelola '
            'platform, sedangkan setiap dinas menangani laporan sesuai '
            'bidangnya. Dengan '
            'uji coba bertahap, pembagian tugas yang jelas, perlindungan '
            'data, dan '
            'evaluasi terbuka, SIPFAS dapat berkembang menjadi layanan yang '
            'benar-benar '
            'membantu warga dan petugas.'
        )
    )

    doc.core_properties.title = (
        'Rencana Pengembangan Lanjutan SIPFAS Untuk Umum 2026 2027'
    )
    doc.core_properties.subject = "Panduan umum pengembangan layanan SIPFAS"
    doc.core_properties.author = "Tim Pengelola SIPFAS"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    return OUT


if __name__ == "__main__":
    print(build_document())
