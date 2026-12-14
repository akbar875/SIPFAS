from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

from create_business_documents import (
    BLACK,
    BLUE,
    LIGHT_GRAY,
    NAVY,
    PALE_BLUE,
    WHITE,
    add_body,
    add_bullets,
    add_cover,
    add_heading,
    add_numbered,
    add_table,
    cant_split_row,
    configure_document,
    repeat_table_header,
    set_cell_borders,
    set_cell_margins,
    set_cell_shading,
)


ROOT = Path(r"D:\TugasMagang")
OUTPUT = ROOT / "deliverables" / "Manajemen_Risiko_Bisnis_SIPFAS_Lengkap.docx"


RISKS = [
    {
        "id": "B01",
        "category": "Tata kelola",
        "name": "Kepemilikan program tidak jelas",
        "summary": (
            'Keputusan lintas perangkat daerah akan lambat jika sponsor, '
            'pemilik '
            'layanan, dan batas kewenangan belum disahkan.'
        ),
        "cause": (
            'Peran masih berbasis rancangan dan belum menjadi keputusan '
            'organisasi.'
        ),
        "impact": (
            'Masalah dapat saling dilempar, eskalasi terlambat, dan jadwal '
            'layanan gagal.'
        ),
        "control": (
            'Peran admin, supervisor, petugas, dan alur disposisi sudah '
            'dirancang, '
            'tetapi mandat bisnis belum disahkan.'
        ),
        "action": (
            'Tetapkan sponsor, product owner, pemilik layanan per kategori, '
            'matriks '
            'keputusan, dan batas waktu eskalasi.'
        ),
        "owner": "Sponsor program",
        "target": "Sebelum pilot",
        "inherent": "20 Ekstrem",
        "current": "20 Ekstrem",
        "target_score": "8 Sedang",
        "kri": (
            'Keputusan lintas unit melewati 5 hari kerja atau laporan '
            'berpindah lebih '
            'dari dua kali.'
        ),
        "contingency": (
            'Batasi kategori pilot pada layanan dengan pemilik yang sudah '
            'menyetujui '
            'mandat.'
        ),
    },
    {
        "id": "B02", "category": "Kapasitas layanan", "name": (
            'Kapasitas petugas tidak mencukupi'
        ),
        "summary": (
            'Peluncuran luas akan menambah antrean jika kapasitas verifikasi '
            'dan '
            'penyelesaian belum diukur.'
        ),
        "cause": (
            'Volume laporan, waktu kerja per kasus, dan ketersediaan petugas '
            'belum '
            'memiliki data dasar.'
        ),
        "impact": (
            'Backlog meningkat, SLA gagal, dan manfaat sistem tidak '
            'dirasakan masyarakat.'
        ),
        "control": (
            'Alur penugasan dan status telah dirancang, tetapi kapasitas '
            'operasional '
            'belum dibuktikan.'
        ),
        "action": (
            'Ukur kapasitas mingguan, tetapkan batas antrean, mulai dari '
            'wilayah '
            'terbatas, dan tambah cakupan hanya setelah target stabil.'
        ),
        "owner": "Pemilik layanan",
        "target": "Sebelum pilot publik",
        "inherent": "20 Ekstrem",
        "current": "20 Ekstrem",
        "target_score": "9 Sedang",
        "kri": (
            'Backlog melebihi kapasitas dua minggu berturut-turut atau lebih '
            'dari 15 '
            'persen kasus melewati SLA.'
        ),
        "contingency": (
            'Kurangi cakupan, prioritaskan kasus keselamatan, dan aktifkan '
            'petugas '
            'tambahan sementara.'
        ),
    },
    {
        "id": "B03",
        "category": "Reputasi",
        "name": "Kepercayaan masyarakat menurun",
        "summary": (
            'Transparansi status tidak cukup jika tindak lanjut lambat atau '
            'alasan '
            'penundaan tidak dijelaskan.'
        ),
        "cause": (
            'Janji layanan dapat melampaui kapasitas dan komunikasi '
            'keterlambatan belum '
            'distandardisasi.'
        ),
        "impact": (
            'Penggunaan menurun, keluhan meningkat, dan reputasi pemerintah '
            'memburuk.'
        ),
        "control": (
            'Status dan notifikasi telah dirancang untuk memberi informasi '
            'perkembangan '
            'laporan.'
        ),
        "action": (
            'Publikasikan target realistis, beri alasan penundaan, ukur '
            'kepuasan, dan '
            'verifikasi hasil sebelum menutup laporan.'
        ),
        "owner": "Kepala layanan",
        "target": "Berkelanjutan",
        "inherent": "20 Ekstrem",
        "current": "16 Tinggi",
        "target_score": "8 Sedang",
        "kri": (
            'Kepuasan turun dua periode, keluhan tanpa jawaban naik, atau '
            'pembukaan '
            'kembali melebihi 10 persen.'
        ),
        "contingency": (
            'Hubungi pelapor terdampak, koreksi status, dan umumkan rencana '
            'pemulihan '
            'layanan.'
        ),
    },
    {
        "id": "B04", "category": "Koordinasi", "name": (
            'Eskalasi antarinstansi tidak berjalan'
        ),
        "summary": (
            'Laporan lintas kewenangan akan tertahan jika tidak ada instansi '
            'utama dan '
            'batas waktu penerimaan tugas.'
        ),
        "cause": (
            'Kategori layanan, kewenangan, dan jalur eskalasi belum '
            'disepakati bersama.'
        ),
        "impact": (
            'Laporan dialihkan berulang, waktu penyelesaian bertambah, dan '
            'akuntabilitas '
            'melemah.'
        ),
        "control": "Disposisi lintas unit tersedia dalam rancangan proses.",
        "action": (
            'Tetapkan instansi utama dan pengganti per kategori, SLA '
            'penerimaan, serta '
            'forum penyelesaian sengketa kewenangan.'
        ),
        "owner": "Sekretariat program",
        "target": "Sebelum pilot",
        "inherent": "20 Ekstrem",
        "current": "20 Ekstrem",
        "target_score": "8 Sedang",
        "kri": (
            'Lebih dari 5 persen laporan dialihkan lebih dari dua kali atau '
            'tidak '
            'diterima dalam 2 hari kerja.'
        ),
        "contingency": (
            'Sekretariat program mengambil alih penetapan pemilik sementara '
            'dalam satu '
            'hari kerja.'
        ),
    },
    {
        "id": "B05",
        "category": "Keuangan",
        "name": "Anggaran operasi tidak berlanjut",
        "summary": (
            'Sistem dapat berhenti setelah pembangunan jika biaya operasi, '
            'dukungan, dan '
            'peningkatan belum masuk siklus anggaran.'
        ),
        "cause": (
            'Fokus biaya masih pada pembangunan awal dan total biaya '
            'kepemilikan belum '
            'disepakati.'
        ),
        "impact": (
            'Pemeliharaan tertunda, mutu layanan turun, dan investasi awal '
            'tidak '
            'menghasilkan manfaat berkelanjutan.'
        ),
        "control": (
            'Kebutuhan operasional sudah dikenali, tetapi komitmen anggaran '
            'belum '
            'tersedia.'
        ),
        "action": (
            'Susun biaya tiga tahun, pisahkan biaya wajib dan pilihan, lalu '
            'masukkan '
            'operasi ke perencanaan anggaran rutin.'
        ),
        "owner": "Sponsor dan keuangan",
        "target": "Sebelum siklus anggaran",
        "inherent": "16 Tinggi",
        "current": "16 Tinggi",
        "target_score": "8 Sedang",
        "kri": (
            'Anggaran tahun berikutnya belum disetujui tiga bulan sebelum '
            'tahun berjalan '
            'berakhir.'
        ),
        "contingency": (
            'Bekukan perluasan fitur dan pertahankan hanya fungsi layanan '
            'yang paling '
            'penting.'
        ),
    },
    {
        "id": "B06", "category": "Perubahan organisasi", "name": (
            'Pegawai tidak memakai proses baru'
        ),
        "summary": (
            'Manfaat SIPFAS akan hilang jika pekerjaan tetap dilakukan '
            'melalui pesan '
            'pribadi atau pencatatan terpisah.'
        ),
        "cause": (
            'SOP, pelatihan per peran, dukungan awal, dan pengawasan '
            'penggunaan belum '
            'diterapkan.'
        ),
        "impact": (
            'Data tidak lengkap, pelacakan lemah, dan laporan resmi tidak '
            'mencerminkan '
            'pekerjaan lapangan.'
        ),
        "control": (
            'Peran dan alur kerja sudah dirancang sebagai dasar pelatihan.'
        ),
        "action": (
            'Sahkan SOP, latih pengguna per peran, sediakan pendamping saat '
            'pilot, dan '
            'pantau penggunaan aktual per unit.'
        ),
        "owner": "Pemilik proses dan change lead",
        "target": "Sebelum pilot internal",
        "inherent": "16 Tinggi",
        "current": "16 Tinggi",
        "target_score": "6 Sedang",
        "kri": (
            'Kurang dari 80 persen tindakan tercatat di SIPFAS atau '
            'penggunaan unit '
            'turun dua minggu.'
        ),
        "contingency": (
            'Lakukan pendampingan wajib dan hentikan kanal informal untuk '
            'kasus yang '
            'sudah masuk SIPFAS.'
        ),
    },
    {
        "id": "B07", "category": "Privasi", "name": (
            'Data digunakan di luar tujuan layanan'
        ),
        "summary": (
            'Foto, identitas, dan lokasi dapat menimbulkan kerugian jika '
            'akses, masa '
            'simpan, dan penggunaan belum dibatasi.'
        ),
        "cause": (
            'Dasar penggunaan, klasifikasi data, retention, dan proses hak '
            'subjek data '
            'belum disahkan.'
        ),
        "impact": (
            'Keluhan hukum, insiden privasi, biaya pemulihan, dan hilangnya '
            'kepercayaan.'
        ),
        "control": (
            'Kontrol akses dan dokumentasi keamanan tersedia sebagai '
            'rancangan teknis.'
        ),
        "action": (
            'Sahkan pemberitahuan privasi, akses berbasis peran, masa simpan, '
            'penghapusan, audit akses, dan respons insiden.'
        ),
        "owner": "Pemilik data dan hukum",
        "target": "Sebelum data publik diproses",
        "inherent": "15 Tinggi",
        "current": "15 Tinggi",
        "target_score": "5 Sedang",
        "kri": (
            'Satu insiden terkonfirmasi, akses tanpa kebutuhan kerja, atau '
            'permintaan '
            'hak data melewati batas waktu.'
        ),
        "contingency": (
            'Batasi akses, hentikan pemrosesan terdampak, lakukan '
            'investigasi, dan beri '
            'pemberitahuan sesuai kewajiban.'
        ),
    },
    {
        "id": "B08", "category": "Strategi", "name": (
            'Pergantian pimpinan menghentikan program'
        ),
        "summary": (
            'Program akan rentan jika keputusan, manfaat, dan anggarannya '
            'melekat pada '
            'individu tertentu.'
        ),
        "cause": (
            'Mandat layanan, indikator manfaat, dan rencana multi-tahun belum '
            'dilembagakan.'
        ),
        "impact": (
            'Roadmap tertunda, pendanaan berhenti, dan tanggung jawab '
            'berpindah tanpa '
            'transisi.'
        ),
        "control": (
            'Dokumen proyek dan kebutuhan sudah tersedia untuk mendukung '
            'serah terima.'
        ),
        "action": (
            'Tetapkan mandat organisasi, keputusan komite, target manfaat, '
            'dokumentasi, '
            'dan paket transisi kepemimpinan.'
        ),
        "owner": "Sponsor program",
        "target": "Setiap transisi pimpinan",
        "inherent": "15 Tinggi",
        "current": "15 Tinggi",
        "target_score": "8 Sedang",
        "kri": (
            'Sponsor kosong lebih dari 30 hari atau keputusan pendanaan '
            'tertunda satu '
            'siklus rapat.'
        ),
        "contingency": (
            'Aktifkan sponsor pengganti dan pertahankan operasi inti tanpa '
            'perluasan '
            'sampai mandat diperbarui.'
        ),
    },
    {
        "id": "B09", "category": "Integritas laporan", "name": (
            'Laporan palsu duplikat atau tidak lengkap'
        ),
        "summary": (
            'Volume tidak valid akan menghabiskan waktu verifikasi dan '
            'membuat data '
            'prioritas menyesatkan.'
        ),
        "cause": (
            'Kualitas input masyarakat bervariasi dan aturan validasi bisnis '
            'belum diuji '
            'dengan data nyata.'
        ),
        "impact": (
            'Biaya verifikasi naik, antrean bertambah, dan keputusan '
            'perencanaan menjadi '
            'bias.'
        ),
        "control": (
            'Validasi data dan penandaan kandidat duplikat telah dirancang.'
        ),
        "action": (
            'Gunakan verifikasi bertingkat, panduan input sederhana, '
            'penandaan duplikat, '
            'dan analisis pola penyalahgunaan.'
        ),
        "owner": "Manajer operasi",
        "target": "Sebelum dan selama pilot publik",
        "inherent": "16 Tinggi",
        "current": "12 Tinggi",
        "target_score": "6 Sedang",
        "kri": (
            'Lebih dari 20 persen laporan ditolak, digabung, atau '
            'membutuhkan permintaan '
            'data ulang.'
        ),
        "contingency": (
            'Perketat verifikasi pada kategori bermasalah tanpa menutup '
            'akses laporan '
            'yang sah.'
        ),
    },
    {
        "id": "B10", "category": "Inklusi", "name": (
            'Layanan tidak dapat diakses semua warga'
        ),
        "summary": (
            'Kanal digital tunggal dapat mengecualikan warga dengan '
            'keterbatasan '
            'perangkat, koneksi, bahasa, atau kemampuan.'
        ),
        "cause": (
            'Kanal bantuan, uji aksesibilitas, dan pemantauan kesenjangan '
            'penggunaan '
            'belum disiapkan.'
        ),
        "impact": (
            'Akses layanan tidak setara dan data hanya mewakili kelompok '
            'yang mudah '
            'terhubung.'
        ),
        "control": (
            'Antarmuka publik dirancang sederhana, tetapi bukti '
            'aksesibilitas belum '
            'tersedia.'
        ),
        "action": (
            'Sediakan bantuan petugas atau loket, uji aksesibilitas, gunakan '
            'bahasa '
            'sederhana, dan pantau penggunaan per wilayah.'
        ),
        "owner": "Pemilik layanan",
        "target": "Sebelum pilot publik",
        "inherent": "12 Tinggi",
        "current": "12 Tinggi",
        "target_score": "6 Sedang",
        "kri": (
            'Keluhan akses meningkat atau wilayah tertentu memiliki tingkat '
            'pelaporan '
            'jauh di bawah pola masalah lapangan.'
        ),
        "contingency": (
            'Aktifkan pencatatan oleh petugas dan kegiatan jemput laporan di '
            'wilayah '
            'terdampak.'
        ),
    },
    {
        "id": "B11",
        "category": "Pihak ketiga",
        "name": "Ketergantungan vendor meningkat",
        "summary": (
            'Biaya dan kesinambungan layanan sulit dikendalikan jika data, '
            'pengetahuan, '
            'atau komponen utama hanya dikuasai vendor.'
        ),
        "cause": (
            'Persyaratan portabilitas, dokumentasi, layanan, dan rencana '
            'keluar belum '
            'menjadi syarat kontrak.'
        ),
        "impact": (
            'Perubahan mahal, perpindahan lambat, dan operasi terganggu saat '
            'vendor '
            'gagal memenuhi layanan.'
        ),
        "control": (
            'Arsitektur dan dokumentasi teknis tersedia sebagai dasar '
            'pengadaan.'
        ),
        "action": (
            'Tetapkan kepemilikan data, ekspor standar, dokumentasi, SLA, '
            'transfer '
            'pengetahuan, dan uji rencana keluar.'
        ),
        "owner": "Pengadaan dan TI",
        "target": "Sebelum kontrak vendor",
        "inherent": "12 Tinggi",
        "current": "12 Tinggi",
        "target_score": "6 Sedang",
        "kri": (
            'Ekspor data belum diuji, dokumentasi tertinggal, atau SLA '
            'vendor gagal dua '
            'periode.'
        ),
        "contingency": (
            'Gunakan cadangan data, jalankan prosedur manual terbatas, dan '
            'aktifkan '
            'penyedia pengganti.'
        ),
    },
    {
        "id": "B12",
        "category": "Kinerja",
        "name": "KPI mendorong penutupan prematur",
        "summary": (
            'Target jumlah laporan selesai dapat mendorong penutupan '
            'administratif '
            'sebelum masalah lapangan benar-benar pulih.'
        ),
        "cause": (
            'Definisi selesai dan indikator mutu belum memasukkan verifikasi '
            'hasil atau '
            'pembukaan kembali.'
        ),
        "impact": (
            'Laporan terlihat baik, tetapi masalah berulang dan kepercayaan '
            'masyarakat '
            'menurun.'
        ),
        "control": (
            'Status penyelesaian tersedia, namun aturan verifikasi bisnis '
            'belum disahkan.'
        ),
        "action": (
            'Definisikan selesai berdasarkan bukti, pantau pembukaan '
            'kembali, audit '
            'sampel, dan seimbangkan kecepatan dengan mutu.'
        ),
        "owner": "Pengawas layanan",
        "target": "Sebelum KPI berlaku",
        "inherent": "12 Tinggi",
        "current": "12 Tinggi",
        "target_score": "4 Rendah",
        "kri": (
            'Pembukaan kembali melebihi 10 persen atau audit menemukan bukti '
            'penyelesaian tidak memadai.'
        ),
        "contingency": (
            'Batalkan status selesai, koreksi KPI, dan tinjau ulang kasus '
            'pada unit '
            'terdampak.'
        ),
    },
    {
        "id": "B13", "category": "Ketahanan operasi", "name": (
            'Lonjakan laporan tidak tertangani'
        ),
        "summary": (
            'Bencana atau kejadian besar dapat melampaui kapasitas normal '
            'dan menutupi '
            'laporan keselamatan yang mendesak.'
        ),
        "cause": (
            'Mode lonjakan, prioritas darurat, petugas cadangan, dan '
            'komunikasi massal '
            'belum diuji.'
        ),
        "impact": (
            'Antrean melonjak, respons penting terlambat, dan informasi '
            'publik tidak '
            'konsisten.'
        ),
        "control": (
            'Kategori dan prioritas laporan dapat mendukung triase, tetapi '
            'prosedur '
            'lonjakan belum dibuktikan.'
        ),
        "action": (
            'Tetapkan ambang lonjakan, prioritas darurat, petugas cadangan, '
            'pesan '
            'publik, dan latihan dengan pusat komando.'
        ),
        "owner": "Manajer operasi",
        "target": "Sebelum peluncuran publik",
        "inherent": "15 Tinggi",
        "current": "15 Tinggi",
        "target_score": "8 Sedang",
        "kri": (
            'Volume harian melebihi 150 persen kapasitas atau kasus '
            'prioritas menunggu '
            'lebih dari satu jam.'
        ),
        "contingency": (
            'Aktifkan mode darurat, fokus pada keselamatan, tambah petugas, '
            'dan tunda '
            'kasus nonkritis.'
        ),
    },
    {
        "id": "B14", "category": "Kepatuhan dan pengadaan", "name": (
            'Persetujuan hukum atau pengadaan terlambat'
        ),
        "summary": (
            'Pilot dapat mundur jika kebutuhan kontrak, data, dan kepatuhan '
            'baru '
            'diproses menjelang peluncuran.'
        ),
        "cause": (
            'Jadwal persetujuan dan daftar dokumen wajib belum terintegrasi '
            'dengan '
            'roadmap proyek.'
        ),
        "impact": "Kontrak, pilot, integrasi, atau pemrosesan data tertunda.",
        "control": (
            'Kebutuhan vendor dan keamanan telah teridentifikasi secara awal.'
        ),
        "action": (
            'Buat daftar persetujuan, pemilik dokumen, tanggal keputusan, '
            'jalur '
            'percepatan, dan alternatif tanpa vendor.'
        ),
        "owner": "Pengadaan dan hukum",
        "target": "Sebelum kontrak pilot",
        "inherent": "12 Tinggi",
        "current": "12 Tinggi",
        "target_score": "6 Sedang",
        "kri": (
            'Dokumen wajib terlambat lebih dari 10 hari kerja atau keputusan '
            'melewati '
            'jalur kritis.'
        ),
        "contingency": (
            'Ubah urutan pekerjaan dan jalankan pilot terbatas tanpa '
            'komponen yang belum '
            'disetujui.'
        ),
    },
    {
        "id": "B15", "category": "Manfaat", "name": (
            'Manfaat proyek tidak dapat dibuktikan'
        ),
        "summary": (
            'Keberlanjutan sulit dipertahankan jika tidak ada data dasar untuk '
            'membandingkan waktu, biaya, mutu, dan kepuasan.'
        ),
        "cause": (
            'Baseline dan metode pengukuran manfaat belum menjadi pekerjaan '
            'wajib fase '
            'awal.'
        ),
        "impact": (
            'Keputusan ekspansi lemah, anggaran sulit dipertahankan, dan '
            'perbaikan tidak '
            'tepat sasaran.'
        ),
        "control": (
            'Tujuan bisnis dan indikator layanan telah dirumuskan secara '
            'awal.'
        ),
        "action": (
            'Ambil baseline, tetapkan rumus KPI dan sumber data, ukur biaya '
            'per kasus, '
            'lalu review manfaat setiap triwulan.'
        ),
        "owner": "Product owner dan keuangan",
        "target": "Fase awal dan triwulanan",
        "inherent": "12 Tinggi",
        "current": "12 Tinggi",
        "target_score": "4 Rendah",
        "kri": (
            'Baseline belum tersedia saat pilot dimulai atau laporan manfaat '
            'tidak '
            'diterbitkan satu triwulan.'
        ),
        "contingency": (
            'Tunda ekspansi dan lakukan pengukuran tambahan sebelum menambah '
            'anggaran '
            'atau cakupan.'
        ),
    },
]


# Mark the detail table header for repetition on later pages.
def set_repeat_header(table) -> None:
    repeat_table_header(table.rows[0])


# Lay out the fields of one risk in a compact detail table.
def add_compact_detail_table(doc: Document, risk: dict[str, str]) -> None:
    table = doc.add_table(rows=1, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.rows[0].cells[0].merge(table.rows[0].cells[1])
    repeat_table_header(table.rows[0])
    header = table.rows[0].cells[0]
    header.text = f"{risk['id']}  {risk['name']}"
    set_cell_shading(header, NAVY)
    set_cell_borders(header)
    set_cell_margins(header, 90, 120, 90, 120)
    header.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    for p in header.paragraphs:
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        for run in p.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(10)
            run.font.bold = True
            run.font.color.rgb = RGBColor.from_string(WHITE)

    fields = [
        ("Kesimpulan risiko", risk["summary"]),
        ("Penyebab utama", risk["cause"]),
        ("Dampak bisnis", risk["impact"]),
        ("Kontrol saat ini", risk["control"]),
        ("Tindakan utama", risk["action"]),
        ("Indikator eskalasi", risk["kri"]),
        ("Kontinjensi", risk["contingency"]),
    ]
    for idx, (label, value) in enumerate(fields):
        row = table.add_row()
        cant_split_row(row)
        row.cells[0].width = Inches(1.25)
        row.cells[1].width = Inches(5.5)
        for cell in row.cells:
            set_cell_borders(cell)
            set_cell_margins(cell, 70, 100, 70, 100)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if idx % 2 == 1:
                set_cell_shading(cell, PALE_BLUE)
        row.cells[0].text = label
        row.cells[1].text = value
        for p in row.cells[0].paragraphs:
            p.paragraph_format.space_after = Pt(0)
            for run in p.runs:
                run.font.name = "Aptos"
                run.font.size = Pt(8.2)
                run.font.bold = True
        for p in row.cells[1].paragraphs:
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            for run in p.runs:
                run.font.name = "Aptos"
                run.font.size = Pt(8.2)

    meta = table.add_row()
    cant_split_row(meta)
    meta.cells[0].merge(meta.cells[1])
    cell = meta.cells[0]
    set_cell_shading(cell, BLUE)
    set_cell_borders(cell)
    set_cell_margins(cell, 80, 100, 80, 100)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    entries = [
        ("Pemilik", risk["owner"]), ("Target", risk["target"]),
        ("Inheren", risk["inherent"]), ("Residual saat ini", risk["current"]),
        ("Residual target", risk["target_score"]),
    ]
    for i, (label, value) in enumerate(entries):
        if i:
            p.add_run("   |   ")
        lead = p.add_run(label + " ")
        lead.bold = True
        p.add_run(value)
    for run in p.runs:
        run.font.name = "Aptos"
        run.font.size = Pt(7.7)

    doc.add_paragraph().paragraph_format.space_after = Pt(2)


# Add a titled group of risk details using the supplied page layout.
def add_risk_section(doc: Document, title: str, pages: list[list[str]]) -> None:
    lookup = {risk["id"]: risk for risk in RISKS}
    for page_index, ids in enumerate(pages):
        heading = doc.add_heading(
            title if page_index == 0 else title + " Lanjutan",
            level=1
        )
        if page_index:
            heading.paragraph_format.page_break_before = True
        for risk_id in ids:
            add_compact_detail_table(doc, lookup[risk_id])


# Build and save the complete SIPFAS risk management document.
def build_document() -> Path:
    doc = Document()
    configure_document(doc, "Manajemen Risiko Bisnis SIPFAS Lengkap")
    add_cover(
        doc,
        "Manajemen Risiko Bisnis SIPFAS Lengkap",
        (
            'Register risiko dan rencana pengendalian untuk keputusan pilot '
            'dan '
            'pengembangan layanan'
        ),
        'Sponsor program, pimpinan perangkat daerah, pemilik layanan, dan '
        'tim pelaksana',
    )

    add_heading(doc, "Ringkasan Eksekutif")
    add_body(
        doc,
        (
            'Kesimpulan utama adalah SIPFAS layak dilanjutkan melalui pilot '
            'terbatas, '
            'tetapi belum siap untuk peluncuran luas. Lima prasyarat bisnis '
            'harus '
            'diselesaikan lebih dahulu: mandat pemilik layanan, kapasitas '
            'petugas, '
            'aturan koordinasi, perlindungan data, dan anggaran operasi.'
        )
    )
    add_body(
        doc,
        (
            'Register ini memuat 15 risiko bisnis. Empat risiko berlevel '
            'Ekstrem pada '
            'kondisi saat ini: kepemilikan program, kapasitas petugas, '
            'kepercayaan '
            'masyarakat, dan eskalasi antarinstansi. Semua risiko memiliki '
            'pemilik, '
            'target waktu, indikator eskalasi, tindakan, dan rencana '
            'kontinjensi.'
        )
    )
    add_body(
        doc,
        (
            'Target pengendalian adalah menurunkan seluruh risiko menjadi '
            'Sedang atau '
            'Rendah sebelum perluasan layanan. Risiko keselamatan, privasi, '
            'manipulasi '
            'kinerja, dan ketidakadilan akses tidak dapat diterima hanya '
            'untuk mengejar '
            'jadwal.'
        )
    )

    add_heading(doc, "Keputusan Manajemen")
    add_numbered(doc, [
        (
            'Setujui pilot terbatas hanya pada kategori dan wilayah yang '
            'sudah memiliki '
            'pemilik layanan serta kapasitas terukur.'
        ),
        (
            'Tunda perluasan apabila salah satu risiko Ekstrem belum turun '
            'atau tindakan '
            'wajib melewati target.'
        ),
        'Tinjau register setiap minggu selama pilot dan setiap bulan setelah '
        'layanan stabil.',
        (
            'Catat penerimaan risiko Tinggi secara tertulis, lengkap dengan '
            'alasan, masa '
            'berlaku, dan pejabat yang menyetujui.'
        ),
    ])

    add_heading(doc, "Tujuan dan Ruang Lingkup")
    add_body(
        doc,
        (
            'Dokumen ini menjadi dasar keputusan bisnis untuk pilot, '
            'operasi, dan '
            'perluasan SIPFAS. Penilaian mencakup tata kelola, kapasitas '
            'layanan, '
            'keuangan, perubahan organisasi, privasi, inklusi, pihak ketiga, '
            'integritas '
            'laporan, reputasi, kepatuhan, ketahanan operasi, dan pengukuran '
            'manfaat.'
        )
    )
    add_body(
        doc,
        (
            'Penilaian didasarkan pada rancangan SIPFAS dan kondisi proyek '
            'per 25 '
            'September 2026. Skor perlu dikonfirmasi setelah data volume, '
            'kapasitas, '
            'biaya, dan hasil pilot tersedia.'
        )
    )

    add_heading(doc, "Metode Penilaian")
    add_body(
        doc,
        (
            'Kemungkinan dan dampak diberi nilai 1 sampai 5. Skor adalah '
            'hasil perkalian '
            'keduanya. Skor inheren menggambarkan risiko sebelum kontrol; '
            'residual saat '
            'ini menggambarkan kondisi dengan kontrol yang sudah tersedia; '
            'residual '
            'target adalah tingkat yang harus dicapai setelah tindakan selesai.'
        )
    )
    add_table(doc, ["Skor", "Level", "Keputusan"], [
        [
            "17 sampai 25",
            "Ekstrem",
            "Tidak boleh diluncurkan atau diperluas sebelum risiko turun"
        ],
        [
            "10 sampai 16",
            "Tinggi",
            'Hanya diterima sementara dengan persetujuan tertulis dan batas '
            'waktu'
        ],
        [
            "5 sampai 9",
            "Sedang",
            "Dikelola oleh pemilik risiko dan dipantau melalui KRI"
        ],
        [
            "1 sampai 4",
            "Rendah",
            "Dikelola dalam kegiatan rutin dan ditinjau berkala"
        ],
    ], [1.1, 1.1, 4.55], 9)

    add_heading(doc, "Kriteria Kemungkinan")
    add_table(doc, ["Nilai", "Kriteria ringkas"], [
        ["1", "Jarang dan belum pernah terjadi dalam kondisi sebanding"],
        ["2", "Dapat terjadi tetapi hanya pada kondisi tertentu"],
        ["3", "Mungkin terjadi selama masa pilot atau operasi tahunan"],
        ["4", "Besar kemungkinan terjadi tanpa pengendalian tambahan"],
        ["5", "Hampir pasti atau sudah terlihat pada kondisi berjalan"],
    ], [0.7, 6.05], 9)

    add_heading(doc, "Kriteria Dampak")
    add_table(doc, ["Nilai", "Kriteria ringkas"], [
        ["1", "Gangguan kecil dan pulih melalui kegiatan rutin"],
        ["2", "Dampak terbatas pada satu unit atau kelompok pengguna"],
        ["3", "Target layanan terganggu dan perlu koordinasi lintas unit"],
        [
            "4",
            "Layanan utama, anggaran, kepatuhan, atau reputasi terdampak nyata"
        ],
        [
            "5",
            'Program berhenti atau terjadi dampak keselamatan, hukum, dan '
            'reputasi serius'
        ],
    ], [0.7, 6.05], 9)

    doc.add_page_break()
    add_heading(doc, "Profil Risiko")
    summary_rows = [[
        r["id"],
        r["name"],
        r["inherent"],
        r["current"],
        r["target_score"],
        r["owner"]
    ] for r in RISKS]
    add_table(doc, [
        "ID",
        "Risiko",
        "Inheren",
        "Saat ini",
        "Target",
        "Pemilik"
    ], summary_rows,
              [0.4, 2.65, 0.75, 0.75, 0.7, 1.5], 7.5)
    add_body(
        doc,
        (
            'Kesimpulan profil risiko adalah pengendalian bisnis belum cukup '
            'untuk '
            'peluncuran luas. Fokus pertama adalah B01, B02, B03, B04, B05, '
            'dan B07 '
            'karena menentukan kemampuan organisasi menerima, menyelesaikan, '
            'membiayai, '
            'dan mempertanggungjawabkan layanan.'
        )
    )

    doc.add_page_break()
    add_risk_section(
        doc,
        "Tata Kelola dan Strategi",
        [["B01", "B04"], ["B08", "B15"]]
    )
    doc.add_page_break()
    add_risk_section(
        doc,
        "Kapasitas dan Mutu Layanan",
        [["B02", "B03"], ["B09", "B12"]]
    )
    doc.add_page_break()
    add_risk_section(doc, "Ketahanan Kapasitas Layanan", [["B13"]])
    doc.add_page_break()
    add_risk_section(
        doc,
        "Keuangan dan Perubahan Organisasi",
        [["B05", "B06", "B14"]]
    )
    doc.add_page_break()
    add_risk_section(
        doc,
        "Privasi Inklusi dan Pihak Ketiga",
        [["B07", "B10"], ["B11"]]
    )

    doc.add_page_break()
    add_heading(doc, "Rencana Penanganan Bertahap")
    add_table(doc, ["Tahap", "Tindakan wajib", "Risiko", "Bukti selesai"], [
        [
            "Sebelum pilot",
            'Sahkan sponsor, pemilik, kewenangan, eskalasi, ruang lingkup, '
            'dan kapasitas',
            "B01 B02 B04",
            "Surat keputusan, RACI, daftar layanan, dan hasil uji kapasitas"
        ],
        [
            "Sebelum data publik",
            'Sahkan privasi, akses, retention, respons insiden, dan '
            'persetujuan hukum',
            "B07 B14",
            "Dokumen kebijakan, matriks akses, dan hasil review hukum"
        ],
        [
            "Selama pilot",
            'Pantau backlog, SLA, mutu, adopsi, duplikat, aksesibilitas, dan '
            'kepuasan',
            "B03 B06 B09 B10 B12",
            "Dashboard mingguan dan daftar tindakan koreksi"
        ],
        [
            "Sebelum perluasan",
            'Pastikan anggaran, vendor, mode lonjakan, dan manfaat dapat '
            'dibuktikan',
            "B05 B08 B11 B13 B15",
            "Anggaran, uji keluar, simulasi lonjakan, dan laporan manfaat"
        ],
    ], [1.0, 2.9, 1.15, 1.7], 7.8)

    add_heading(doc, "Indikator Risiko Utama")
    add_table(doc, [
        "Indikator",
        "Ambang eskalasi",
        "Tindakan segera",
        "Pemilik"
    ], [
        [
            "Backlog",
            "Melebihi kapasitas dua minggu",
            "Kurangi cakupan dan tambah kapasitas",
            "Pemilik layanan"
        ],
        [
            "SLA",
            "Lebih dari 15 persen terlambat",
            "Analisis hambatan dan eskalasi unit",
            "Manajer operasi"
        ],
        [
            "Pembukaan kembali",
            "Lebih dari 10 persen",
            "Audit bukti dan koreksi definisi selesai",
            "Pengawas layanan"
        ],
        [
            "Adopsi internal",
            "Kurang dari 80 persen tindakan tercatat",
            "Pendampingan dan hentikan kanal informal",
            "Pemilik proses"
        ],
        [
            "Privasi",
            "Satu insiden terkonfirmasi",
            "Batasi akses dan jalankan respons insiden",
            "Pemilik data"
        ],
        [
            "Kepercayaan",
            "Kepuasan turun dua periode",
            "Analisis keluhan dan pemulihan komunikasi",
            "Kepala layanan"
        ],
        [
            "Anggaran",
            "Belum disetujui tiga bulan sebelum tahun akhir",
            "Bekukan perluasan nonprioritas",
            "Sponsor dan keuangan"
        ],
        [
            "Vendor",
            "Ekspor data atau rencana keluar belum diuji",
            "Uji portabilitas dan siapkan alternatif",
            "Pengadaan dan TI"
        ],
        [
            "Lonjakan",
            "Volume di atas 150 persen kapasitas",
            "Aktifkan mode darurat",
            "Manajer operasi"
        ],
        [
            "Manfaat",
            "Baseline atau review triwulan tidak tersedia",
            "Tunda ekspansi",
            "Product owner"
        ],
    ], [1.2, 2.05, 2.35, 1.15], 7.6)

    doc.add_page_break()
    add_heading(doc, "Tata Kelola dan Siklus Review")
    add_table(doc, ["Forum", "Frekuensi", "Keputusan", "Peserta utama"], [
        [
            "Rapat operasi",
            "Mingguan",
            "Backlog, SLA, mutu, kapasitas, dan eskalasi",
            "Operasi, supervisor, unit layanan"
        ],
        [
            "Komite program",
            "Bulanan",
            "Risiko Tinggi, anggaran, cakupan, dan ketergantungan",
            "Sponsor, product owner, pimpinan unit"
        ],
        [
            "Review privasi",
            "Triwulanan dan setelah insiden",
            "Akses, retention, keluhan, dan pemulihan",
            "Pemilik data, hukum, keamanan"
        ],
        [
            "Review manfaat",
            "Triwulanan",
            "KPI hasil, biaya, adopsi, dan keputusan ekspansi",
            "Sponsor, keuangan, product owner"
        ],
    ], [1.25, 1.25, 2.9, 1.35], 8)
    add_bullets(doc, [
        (
            'Pemilik risiko memperbarui status, bukti, skor residual, tindakan '
            'berikutnya, dan target tanggal.'
        ),
        (
            'Komite hanya menutup risiko jika bukti menunjukkan kemungkinan '
            'atau dampak '
            'sudah turun.'
        ),
        (
            'Risiko baru dicatat paling lambat satu hari kerja setelah '
            'ditemukan dan '
            'dinilai pada forum terdekat.'
        ),
        (
            'Risiko Tinggi yang diterima memiliki tanggal kedaluwarsa dan '
            'harus ditinjau '
            'kembali sebelum tanggal tersebut.'
        ),
    ])

    add_heading(doc, "RACI Pengelolaan Risiko")
    add_table(doc, [
        "Kegiatan",
        "Sponsor",
        "Product owner",
        "Pemilik risiko",
        "Komite"
    ], [
        ["Menetapkan toleransi", "A", "C", "C", "R"],
        ["Menilai dan memperbarui risiko", "I", "C", "R A", "I"],
        ["Menyetujui penerimaan risiko Tinggi", "A", "R", "C", "C"],
        ["Mendanai tindakan", "A", "R", "C", "C"],
        ["Memutuskan pilot atau perluasan", "A", "R", "C", "C"],
        ["Melaporkan insiden dan penyimpangan", "I", "C", "R A", "I"],
    ], [2.5, 0.85, 1.1, 1.15, 1.15], 7.8)
    add_body(
        doc,
        (
            'R berarti pelaksana, A berarti penanggung jawab akhir, C '
            'berarti pihak yang '
            'dikonsultasikan, dan I berarti pihak yang diberi informasi.'
        )
    )

    add_heading(doc, "Kriteria Go dan No Go")
    add_table(doc, ["Keputusan", "Kriteria minimum"], [
        [
            "Go pilot terbatas",
            (
                'B01 B02 B04 dan B07 turun dari Ekstrem atau Tinggi yang tidak '
                'terkendali; pemilik, kapasitas, privasi, dukungan, dan '
                'kontinjensi '
                'tersedia'
            )
        ],
        [
            "Go perluasan",
            (
                'Tidak ada risiko Ekstrem; semua tindakan wajib selesai; KRI '
                'stabil '
                'sekurang-kurangnya empat minggu; anggaran dan manfaat '
                'terkonfirmasi'
            )
        ],
        [
            "No Go atau hentikan sementara",
            (
                'Risiko Ekstrem belum ditangani, insiden privasi serius, '
                'backlog tidak '
                'terkendali, kapasitas darurat gagal, atau anggaran operasi '
                'tidak '
                'tersedia'
            )
        ],
    ], [1.55, 5.2], 8.2)

    add_heading(doc, "Kesimpulan")
    add_body(
        doc,
        (
            'SIPFAS dapat dilanjutkan apabila pengembangan aplikasi berjalan '
            'bersama '
            'penguatan layanan. Prioritas manajemen bukan menambah fitur, '
            'melainkan '
            'memastikan siapa yang bertanggung jawab, berapa kapasitas yang '
            'tersedia, '
            'bagaimana data dilindungi, bagaimana biaya operasi dipenuhi, '
            'dan bagaimana '
            'manfaat dibuktikan. Pilot terbatas menjadi cara paling aman '
            'untuk menguji '
            'kelima hal tersebut sebelum perluasan.'
        )
    )

    doc.core_properties.title = "Manajemen Risiko Bisnis SIPFAS Lengkap"
    doc.core_properties.subject = (
        'Register risiko, pengendalian, indikator, kontinjensi, dan tata '
        'kelola SIPFAS'
    )
    doc.core_properties.author = "Pemerintah Kota Depok"
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUTPUT)
    return OUTPUT


if __name__ == "__main__":
    print(build_document())
