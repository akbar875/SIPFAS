from __future__ import annotations

from pathlib import Path
from typing import Iterable

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor


ROOT = Path(r"D:\TugasMagang")
OUTPUT = ROOT / "deliverables"
LOGO = ROOT / "apps" / "web" / "public" / "assets" / "depok-logo.png"
OUTPUT.mkdir(parents=True, exist_ok=True)

NAVY = "17365D"
BLUE = "DCE6F1"
PALE_BLUE = "EEF4FA"
PALE_GRAY = "F5F6F7"
MID_GRAY = "666666"
LIGHT_GRAY = "D9D9D9"
BLACK = "000000"
WHITE = "FFFFFF"
RED = "C00000"
AMBER = "C65911"
GREEN = "548235"


# Set the Word shading color on a table cell.
def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


# Apply a consistent border to the edges of a Word table cell.
def set_cell_borders(cell, color: str = LIGHT_GRAY, size: str = "6") -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = "w:" + edge
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:color"), color)


# Control the padding between cell content and the Word table borders.
def set_cell_margins(
    cell,
    top: int = 110,
    start: int = 110,
    bottom: int = 110,
    end: int = 110
) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (
        ("top", top),
        ("start", start),
        ("bottom", bottom),
        ("end", end)
    ):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


# Mark a Word table row to repeat on subsequent pages.
def repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


# Keep a table row together when the table crosses a page break.
def cant_split_row(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


# Mark the first row as the header that repeats on each page.
def set_repeat_table_header(table) -> None:
    repeat_table_header(table.rows[0])


# Insert a Word field that displays the current page number.
def add_page_number(paragraph) -> None:
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = " PAGE "
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)


# Keep this paragraph on the same page as the following paragraph.
def keep_with_next(paragraph) -> None:
    paragraph.paragraph_format.keep_with_next = True


# Configure the page, typography, headers, and footers used in the document.
def configure_document(doc: Document, short_title: str) -> None:
    section = doc.sections[0]
    section.different_first_page_header_footer = True
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.7)
    section.left_margin = Inches(0.8)
    section.right_margin = Inches(0.8)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Aptos"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Aptos")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos")
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor(0, 0, 0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.08

    title = styles["Title"]
    title.font.name = "Aptos Display"
    title._element.rPr.rFonts.set(qn("w:ascii"), "Aptos Display")
    title._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos Display")
    title.font.size = Pt(28)
    title.font.bold = True
    title.font.color.rgb = RGBColor(0, 0, 0)
    title.paragraph_format.space_after = Pt(12)
    title_p_pr = title._element.get_or_add_pPr()
    title_border = title_p_pr.find(qn("w:pBdr"))
    if title_border is not None:
        title_p_pr.remove(title_border)

    for name, size, before, after in (
        ("Heading 1", 17, 14, 7),
        ("Heading 2", 13, 11, 5),
        ("Heading 3", 11, 8, 4),
    ):
        style = styles[name]
        style.font.name = "Aptos Display"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Aptos Display")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Aptos Display")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    for section in doc.sections:
        header = section.header
        p = header.paragraphs[0]
        p.text = short_title
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        for run in p.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(8)
            run.font.color.rgb = RGBColor.from_string(MID_GRAY)
        footer = section.footer
        footer_p = footer.paragraphs[0]
        footer_p.add_run("SIPFAS  |  Pemerintah Kota Depok     ")
        for run in footer_p.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(8)
            run.font.color.rgb = RGBColor.from_string(MID_GRAY)
        add_page_number(footer_p)

        first_header = section.first_page_header
        first_header.paragraphs[0].text = ""
        first_footer = section.first_page_footer
        first_footer.paragraphs[0].text = ""


# Lay out the report cover with its title and publication details.
def add_cover(
    doc: Document,
    title: str,
    subtitle: str,
    audience: str,
    organization: str = "Pemerintah Kota Depok",
    date_text: str = "25 September 2026",
) -> None:
    if LOGO.exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        picture = p.add_run().add_picture(str(LOGO), width=Cm(2.5))
        picture._inline.docPr.set("descr", "Lambang Kota Depok")
        picture._inline.docPr.set("title", "Lambang Kota Depok")
        p.paragraph_format.space_after = Pt(24)

    p = doc.add_paragraph(style="Title")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run(title)
    p_pr = p._p.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is not None:
        p_pr.remove(p_bdr)

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub.paragraph_format.space_after = Pt(26)
    r = sub.add_run(subtitle)
    r.font.name = "Aptos"
    r.font.size = Pt(13)
    r.font.color.rgb = RGBColor.from_string(MID_GRAY)

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    meta.paragraph_format.space_before = Pt(18)
    for label, value in (
        ("Organisasi", organization),
        ("Sistem", "Sistem Informasi Pengaduan Fasilitas Umum SIPFAS"),
        ("Ditujukan kepada", audience),
        ("Tanggal", date_text),
        ("Status", "Rancangan untuk pembahasan dan persetujuan"),
    ):
        line = meta.add_run(f"{label}: ")
        line.bold = True
        value_run = meta.add_run(value + "\n")
        line.font.size = value_run.font.size = Pt(10.5)

    doc.add_page_break()


# Add a section heading at the corresponding document outline level.
def add_heading(doc: Document, text: str, level: int = 1) -> None:
    doc.add_heading(text, level=level)


# Add a body paragraph and emphasize its optional leading text.
def add_body(doc: Document, text: str, bold_lead: str | None = None) -> None:
    p = doc.add_paragraph()
    if bold_lead and text.startswith(bold_lead):
        p.add_run(bold_lead).bold = True
        p.add_run(text[len(bold_lead):])
    else:
        p.add_run(text)


# Render the supplied items as a bulleted list at the requested level.
def add_bullets(doc: Document, items: Iterable[str], level: int = 0) -> None:
    style = "List Bullet" if level == 0 else "List Bullet 2"
    for item in items:
        p = doc.add_paragraph(style=style)
        p.add_run(item)
        p.paragraph_format.space_after = Pt(3)


# Render the supplied items as a numbered list.
def add_numbered(doc: Document, items: Iterable[str]) -> None:
    for number, item in enumerate(items, start=1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.28)
        p.paragraph_format.first_line_indent = Inches(-0.22)
        p.add_run(f"{number}.  {item}")
        p.paragraph_format.space_after = Pt(3)


# Build and style a Word table from the headers, rows, and column widths.
def add_table(
    doc: Document,
    headers: list[str],
    rows: list[list[str]],
    widths: list[float] | None = None,
    font_size: float = 8.7
) -> None:
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    hdr = table.rows[0]
    repeat_table_header(hdr)
    for idx, header in enumerate(headers):
        cell = hdr.cells[idx]
        cell.text = header
        set_cell_shading(cell, NAVY)
        set_cell_borders(cell)
        set_cell_margins(cell)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        if widths:
            cell.width = Inches(widths[idx])
        for p in cell.paragraphs:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.keep_with_next = True
            for run in p.runs:
                run.font.name = "Aptos"
                run.font.size = Pt(font_size)
                run.font.bold = True
                run.font.color.rgb = RGBColor.from_string(WHITE)

    for row_idx, values in enumerate(rows):
        row = table.add_row()
        cant_split_row(row)
        for col_idx, value in enumerate(values):
            cell = row.cells[col_idx]
            cell.text = value
            set_cell_borders(cell)
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if widths:
                cell.width = Inches(widths[col_idx])
            if row_idx % 2 == 1:
                set_cell_shading(cell, PALE_BLUE)
            for p in cell.paragraphs:
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.0
                if col_idx == 0 or (len(headers) > 3 and col_idx in (3, 4)):
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in p.runs:
                    run.font.name = "Aptos"
                    run.font.size = Pt(font_size)
        
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


# Render a labeled paragraph with emphasis on the label.
def add_label_paragraph(doc: Document, label: str, text: str) -> None:
    p = doc.add_paragraph()
    p.add_run(label + " ").bold = True
    p.add_run(text)


# Assemble and save the SIPFAS business risk document.
def business_risk_document() -> Path:
    doc = Document()
    configure_document(doc, "Manajemen Risiko Bisnis SIPFAS")
    add_cover(
        doc,
        "Manajemen Risiko Bisnis SIPFAS",
        'Kerangka keputusan untuk menjaga manfaat layanan publik dan '
        'keberlanjutan program',
        'Sponsor program, pimpinan perangkat daerah, pemilik layanan, dan '
        'tim pelaksana',
    )

    add_heading(doc, "Ringkasan Eksekutif")
    add_body(
        doc,
        (
            'SIPFAS berpotensi mempercepat penerimaan, penugasan, '
            'pemantauan, dan '
            'penyelesaian pengaduan fasilitas umum. Manfaat tersebut hanya '
            'tercapai '
            'apabila pemerintah mengelola SIPFAS sebagai perubahan layanan '
            'lintas unit, '
            'bukan sekadar pembangunan aplikasi.'
        )
    )
    add_body(
        doc,
        (
            'Keputusan yang disarankan adalah melanjutkan proyek secara '
            'bertahap melalui '
            'pilot terbatas. Peluncuran luas ditunda sampai pemilik layanan, '
            'standar '
            'proses, kapasitas petugas, anggaran operasional, perlindungan '
            'data, dan '
            'mekanisme penanganan keluhan telah disepakati.'
        )
    )
    add_body(
        doc,
        (
            'Empat risiko bisnis tertinggi adalah ketidakjelasan kepemilikan '
            'lintas '
            'instansi, penumpukan laporan tanpa kapasitas penyelesaian, '
            'hilangnya '
            'kepercayaan masyarakat karena tindak lanjut lambat, dan '
            'perubahan kebijakan '
            'atau pimpinan yang menghentikan kesinambungan program.'
        )
    )

    add_heading(doc, "Tujuan Bisnis")
    add_bullets(doc, [
        'Menyediakan satu kanal pengaduan fasilitas umum yang mudah dipahami '
        'masyarakat.',
        (
            'Memperjelas siapa yang menerima, memverifikasi, menugaskan, dan '
            'menyelesaikan laporan.'
        ),
        (
            'Membuat target waktu dan status penanganan dapat dipantau oleh '
            'pimpinan '
            'serta masyarakat.'
        ),
        (
            'Menghasilkan data yang dapat digunakan untuk perencanaan '
            'pemeliharaan '
            'fasilitas dan pengalokasian anggaran.'
        ),
        (
            'Menjaga kepercayaan publik melalui informasi yang akurat, '
            'perlindungan '
            'data, dan tindak lanjut yang dapat dibuktikan.'
        ),
    ])

    add_heading(doc, "Batasan dan Asumsi")
    add_body(
        doc,
        (
            'Penilaian ini menggunakan kebutuhan SIPFAS, alur pelayanan yang '
            'dirancang, '
            'dan kondisi proyek per 25 September 2026. Skor adalah dasar '
            'pembahasan '
            'awal. Pemilik layanan perlu mengonfirmasi skor setelah '
            'kapasitas setiap '
            'perangkat daerah, volume laporan, anggaran, dasar hukum, dan '
            'pola kerja '
            'lapangan diketahui.'
        )
    )

    add_heading(doc, "Metode Penilaian")
    add_body(
        doc,
        (
            'Kemungkinan dan dampak dinilai dari 1 sampai 5. Skor risiko '
            'adalah hasil '
            'perkalian keduanya. Skor 17 sampai 25 dikategorikan Ekstrem, 10 '
            'sampai 16 '
            'Tinggi, 5 sampai 9 Sedang, dan 1 sampai 4 Rendah.'
        )
    )
    add_table(doc, ["Nilai", "Kemungkinan", "Dampak bisnis"], [
        [
            "1",
            "Jarang",
            "Gangguan kecil yang dapat dipulihkan dalam kegiatan rutin"
        ],
        ["2", "Kecil", "Dampak terbatas pada satu unit atau kelompok pengguna"],
        [
            "3",
            "Mungkin",
            "Memengaruhi target layanan dan membutuhkan koordinasi lintas unit"
        ],
        [
            "4",
            "Besar",
            "Mengganggu layanan utama, anggaran, atau kepercayaan publik"
        ],
        [
            "5",
            "Hampir pasti",
            'Menghentikan program atau menimbulkan dampak hukum dan reputasi '
            'yang serius'
        ],
    ], [0.55, 1.25, 4.95], 9)

    add_heading(doc, "Ringkasan Risiko Bisnis")
    risks = [
        [
            "B01",
            "Kepemilikan program dan keputusan lintas instansi tidak jelas",
            "Keputusan lambat dan masalah saling dilempar",
            "20",
            "Ekstrem",
            "Sponsor program"
        ],
        [
            "B02",
            "Kapasitas petugas tidak sebanding dengan volume laporan",
            "Backlog meningkat dan SLA gagal",
            "20",
            "Ekstrem",
            "Pemilik layanan"
        ],
        [
            "B03",
            'Masyarakat kehilangan kepercayaan karena laporan tidak '
            'ditindaklanjuti',
            "Adopsi turun dan reputasi pemerintah memburuk",
            "20",
            "Ekstrem",
            "Kepala layanan"
        ],
        [
            "B04",
            "Koordinasi antarperangkat daerah tidak memiliki aturan eskalasi",
            "Laporan tertunda atau dialihkan berulang",
            "20",
            "Ekstrem",
            "Sekretariat program"
        ],
        [
            "B05",
            "Anggaran berhenti setelah pembangunan awal",
            "Sistem tidak terpelihara dan layanan menurun",
            "16",
            "Tinggi",
            "Sponsor dan keuangan"
        ],
        [
            "B06",
            "Pegawai menolak atau tidak konsisten memakai proses baru",
            "Data tidak lengkap dan pekerjaan kembali ke kanal informal",
            "16",
            "Tinggi",
            "Pemilik proses"
        ],
        [
            "B07",
            "Data pribadi, foto, dan lokasi digunakan tidak sesuai tujuan",
            "Keluhan hukum, hilangnya kepercayaan, dan kewajiban pemulihan",
            "15",
            "Tinggi",
            "Pemilik data"
        ],
        [
            "B08",
            "Pergantian pimpinan atau kebijakan menghentikan prioritas program",
            "Roadmap tertunda dan pendanaan tidak berlanjut",
            "15",
            "Tinggi",
            "Sponsor program"
        ],
        [
            "B09",
            "Laporan palsu, duplikat, atau tidak lengkap membebani operasi",
            "Waktu verifikasi meningkat dan data keputusan bias",
            "16",
            "Tinggi",
            "Manajer operasi"
        ],
        [
            "B10",
            'Layanan tidak inklusif bagi pengguna dengan keterbatasan akses '
            'digital',
            "Sebagian masyarakat tidak memperoleh akses setara",
            "12",
            "Tinggi",
            "Pemilik layanan"
        ],
        [
            "B11",
            "Ketergantungan pada vendor atau layanan eksternal meningkat",
            "Biaya, jadwal, dan kesinambungan layanan sulit dikendalikan",
            "12",
            "Tinggi",
            "Pengadaan dan TI"
        ],
        [
            "B12",
            'Indikator kinerja mendorong penutupan laporan tanpa mutu yang '
            'cukup',
            "Data terlihat baik tetapi masalah lapangan belum selesai",
            "12",
            "Tinggi",
            "Pengawas layanan"
        ],
        [
            "B13",
            "Lonjakan laporan saat bencana atau kejadian besar",
            "Antrean dan kanal komunikasi tidak mampu menampung kebutuhan",
            "15",
            "Tinggi",
            "Manajer operasi"
        ],
        [
            "B14",
            "Pengadaan dan persetujuan hukum terlambat",
            "Pilot atau peluncuran mundur",
            "12",
            "Tinggi",
            "Pengadaan dan hukum"
        ],
        [
            "B15",
            "Manfaat proyek tidak terukur dengan data dasar",
            "Anggaran sulit dipertahankan dan prioritas salah",
            "12",
            "Tinggi",
            "Product owner"
        ],
    ]
    add_table(
        doc,
        ["ID", "Risiko", "Dampak utama", "Skor", "Level", "Pemilik"],
        risks,
        [0.42, 2.0, 2.05, 0.45, 0.65, 0.95],
        7.8
    )

    add_heading(doc, "Rencana Penanganan Prioritas")
    priorities = [
        (
            "B01 dan B04",
            (
                'Tetapkan sponsor, product owner, forum lintas perangkat '
                'daerah, matriks '
                'kewenangan, batas waktu keputusan, dan jalur eskalasi. '
                'Setiap kategori '
                'laporan harus memiliki instansi utama dan instansi pengganti.'
            )
        ),
        (
            "B02 dan B03",
            (
                'Mulai dari wilayah dan kategori terbatas. Ukur kapasitas '
                'verifikasi dan '
                'petugas sebelum membuka cakupan baru. Tampilkan target yang '
                'realistis '
                'dan komunikasikan keterlambatan secara jujur.'
            )
        ),
        (
            "B05 dan B08",
            (
                'Susun total biaya kepemilikan tiga tahun, masukkan operasi '
                'dan '
                'pemeliharaan ke perencanaan anggaran, dokumentasikan '
                'keputusan, dan '
                'tetapkan program sebagai layanan organisasi, bukan proyek '
                'personal.'
            )
        ),
        (
            "B06",
            (
                'Libatkan pengguna internal sejak desain proses, tetapkan '
                'SOP, siapkan '
                'pelatihan berbasis peran, sediakan dukungan saat pilot, dan '
                'ukur '
                'penggunaan aktual per unit.'
            )
        ),
        (
            "B07",
            (
                'Sahkan tujuan penggunaan data, pemberitahuan privasi, hak '
                'akses, masa '
                'simpan, proses penghapusan, penanganan insiden, dan '
                'penilaian dampak '
                'perlindungan data sebelum pilot publik.'
            )
        ),
        (
            "B09",
            (
                'Gunakan verifikasi berjenjang, penandaan duplikat, batas '
                'tindak lanjut, '
                'kategori yang jelas, dan analisis pola penyalahgunaan tanpa '
                'menghambat '
                'laporan masyarakat yang sah.'
            )
        ),
        (
            "B10",
            (
                'Pertahankan kanal alternatif seperti bantuan petugas atau '
                'loket, uji '
                'aksesibilitas, gunakan bahasa sederhana, dan pantau '
                'penggunaan '
                'berdasarkan wilayah serta kelompok pengguna.'
            )
        ),
        (
            "B11 dan B14",
            (
                'Petakan ketergantungan vendor, syarat layanan, kepemilikan '
                'data, '
                'portabilitas, rencana keluar, jadwal pengadaan, dan '
                'persetujuan hukum '
                'sejak fase awal.'
            )
        ),
        (
            "B12 dan B15",
            (
                'Gunakan indikator hasil, bukan hanya jumlah laporan '
                'ditutup. Ukur '
                'penyelesaian yang diverifikasi, pembukaan kembali, '
                'kepuasan, ketepatan '
                'SLA, dan biaya per laporan selesai.'
            )
        ),
        (
            "B13",
            (
                'Tetapkan mode lonjakan, prioritas darurat, penambahan petugas '
                'sementara, kanal informasi publik, dan prosedur koordinasi '
                'dengan pusat '
                'komando ketika terjadi kejadian besar.'
            )
        ),
    ]
    for code, text in priorities:
        add_heading(doc, code, 2)
        add_body(doc, text)

    add_heading(doc, "Tingkat Risiko yang Dapat Diterima")
    add_bullets(doc, [
        (
            'Risiko Ekstrem tidak dapat diterima untuk peluncuran publik dan '
            'harus '
            'diturunkan atau dihindari.'
        ),
        (
            'Risiko Tinggi hanya dapat diterima sementara melalui '
            'persetujuan sponsor '
            'dan pemilik layanan, dengan tindakan, pemilik, dan tanggal '
            'kedaluwarsa yang '
            'jelas.'
        ),
        (
            'Risiko Sedang dapat dikelola dalam operasi rutin selama '
            'indikator dan '
            'jadwal perbaikannya dipantau.'
        ),
        (
            'Risiko yang menyangkut keselamatan, pelanggaran data, '
            'manipulasi kinerja, '
            'dan akses layanan yang tidak adil tidak boleh diterima hanya '
            'karena manfaat '
            'jadwal atau biaya.'
        ),
    ])

    add_heading(doc, "Indikator Risiko Utama")
    kris = [
        [
            "Backlog laporan",
            'Jumlah laporan aktif melebihi kapasitas mingguan selama dua '
            'minggu',
            "Pemilik layanan"
        ],
        [
            "Keterlambatan SLA",
            "Lebih dari 15 persen laporan melewati target",
            "Manajer operasi"
        ],
        [
            "Laporan dibuka kembali",
            "Lebih dari 10 persen laporan selesai dibuka kembali",
            "Pengawas layanan"
        ],
        [
            "Adopsi internal",
            "Kurang dari 80 persen tindakan tercatat di SIPFAS",
            "Pemilik proses"
        ],
        [
            "Keluhan privasi",
            "Satu insiden terkonfirmasi atau tren keluhan meningkat",
            "Pemilik data"
        ],
        [
            "Kepercayaan masyarakat",
            "Kepuasan turun dua periode atau keluhan tanpa jawaban meningkat",
            "Kepala layanan"
        ],
        [
            "Ketersediaan anggaran",
            'Biaya operasi tahun berikutnya belum disetujui sebelum siklus '
            'anggaran',
            "Sponsor dan keuangan"
        ],
        [
            "Ketergantungan vendor",
            "Tidak ada rencana keluar atau ekspor data yang diuji",
            "Pengadaan dan TI"
        ],
    ]
    add_table(
        doc,
        ["Indikator", "Ambang eskalasi", "Pemilik"],
        kris,
        [1.55, 4.05, 1.15],
        8.6
    )

    add_heading(doc, "Tata Kelola Risiko")
    add_table(doc, ["Forum", "Frekuensi", "Fokus keputusan", "Peserta utama"], [
        [
            "Rapat operasi",
            "Mingguan",
            "Backlog, SLA, hambatan lapangan, dan eskalasi",
            "Admin, supervisor, perwakilan unit"
        ],
        [
            "Komite program",
            "Bulanan",
            "Risiko Tinggi, anggaran, cakupan, dan ketergantungan",
            "Sponsor, product owner, pimpinan unit"
        ],
        [
            "Review perlindungan data",
            "Triwulanan dan setelah insiden",
            "Akses, retention, keluhan, dan perbaikan",
            "Pemilik data, hukum, keamanan"
        ],
        [
            "Review manfaat",
            "Triwulanan",
            "KPI hasil, biaya, adopsi, dan keputusan ekspansi",
            "Sponsor, keuangan, product owner"
        ],
    ], [1.2, 1.05, 3.15, 1.35], 8.4)
    add_body(
        doc,
        (
            'Setiap risiko harus memiliki status, pemilik, tindakan '
            'berikutnya, target '
            'tanggal, bukti, dan skor residual. Risiko tidak ditutup hanya '
            'karena '
            'tindakan telah dimulai; penutupan memerlukan bukti bahwa '
            'kemungkinan atau '
            'dampaknya benar-benar turun.'
        )
    )

    add_heading(doc, "Keputusan yang Diperlukan")
    add_numbered(doc, [
        (
            'Tunjuk sponsor program, product owner, dan pemilik layanan pada '
            'setiap '
            'perangkat daerah yang terlibat.'
        ),
        (
            'Setujui cakupan pilot, volume yang dapat ditangani, dan kanal '
            'alternatif '
            'bagi masyarakat.'
        ),
        (
            'Setujui target layanan, jalur eskalasi, serta aturan '
            'pengalihan, penundaan, '
            'dan penutupan laporan.'
        ),
        (
            'Amankan anggaran operasi dan pemeliharaan sekurang-kurangnya '
            'untuk satu '
            'tahun setelah peluncuran.'
        ),
        (
            'Setujui kebijakan data serta kriteria lanjut, tunda, atau '
            'hentikan pada '
            'setiap fase proyek.'
        ),
    ])

    path = OUTPUT / "Manajemen_Risiko_Bisnis_SIPFAS.docx"
    doc.save(path)
    return path


# Assemble and save the SIPFAS development plan.
def future_plan_document() -> Path:
    doc = Document()
    configure_document(doc, "Rencana Pengembangan SIPFAS")
    add_cover(
        doc,
        "Rencana Pengembangan Proyek SIPFAS",
        "Roadmap dua belas bulan dari validasi layanan sampai operasi terukur",
        'Sponsor program, pimpinan perangkat daerah, product owner, dan tim '
        'pelaksana',
    )

    add_heading(doc, "Ringkasan Keputusan")
    add_body(
        doc,
        (
            'Rencana yang disarankan adalah menjalankan SIPFAS melalui enam '
            'fase dari '
            'Oktober 2026 sampai September 2027. Proyek tidak langsung '
            'diluncurkan ke '
            'seluruh kota. Cakupan diperluas hanya setelah proses kerja, '
            'kapasitas '
            'petugas, perlindungan data, mutu layanan, dan manfaat bisnis '
            'memenuhi '
            'kriteria setiap fase.'
        )
    )
    add_body(
        doc,
        (
            'Hasil akhir yang dituju adalah layanan pengaduan yang dipakai '
            'secara '
            'konsisten oleh masyarakat dan perangkat daerah, memiliki target '
            'penanganan '
            'yang realistis, menghasilkan data untuk pengambilan keputusan, '
            'serta '
            'mempunyai biaya operasi dan tata kelola yang dapat dipertahankan.'
        )
    )

    add_heading(doc, "Kondisi Awal")
    add_bullets(doc, [
        (
            'Kebutuhan fungsional, alur peran, status laporan, keamanan, '
            'observability, '
            'dan desain layanan telah terdokumentasi.'
        ),
        (
            'Prototype portal publik dan portal internal serta layanan '
            'backend sudah '
            'tersedia untuk pengembangan dan pengujian.'
        ),
        (
            'Unit test dan build aplikasi telah berjalan, tetapi uji proses '
            'bisnis end '
            'to end, pilot pengguna, operasi produksi, backup, dan dukungan '
            'layanan '
            'belum dibuktikan.'
        ),
        (
            'Keputusan lintas perangkat daerah, model operasi, kebutuhan '
            'personel, '
            'anggaran berkelanjutan, dan dasar kebijakan perlu disahkan '
            'sebelum '
            'peluncuran publik.'
        ),
    ])

    add_heading(doc, "Hasil yang Diharapkan Setelah Dua Belas Bulan")
    add_bullets(doc, [
        'Satu alur pengaduan yang disepakati dari penerimaan sampai '
        'konfirmasi penyelesaian.',
        (
            'Pilot publik yang menghasilkan bukti adopsi, kecepatan layanan, '
            'mutu '
            'penyelesaian, dan kepuasan masyarakat.'
        ),
        (
            'Tim operasi dengan peran, kapasitas, jadwal dukungan, dan '
            'prosedur eskalasi '
            'yang jelas.'
        ),
        (
            'Kebijakan data dan privasi yang diterapkan pada akses, '
            'penyimpanan, '
            'publikasi, serta penghapusan data.'
        ),
        (
            'Laporan manfaat dan biaya yang dapat digunakan untuk menentukan '
            'perluasan '
            'cakupan pada tahun berikutnya.'
        ),
    ])

    add_heading(doc, "Prinsip Pelaksanaan")
    add_numbered(doc, [
        "Mulai terbatas dan perluas berdasarkan bukti.",
        (
            'Sesuaikan target layanan dengan kapasitas nyata, bukan target '
            'aspiratif '
            'yang tidak dapat dipenuhi.'
        ),
        'Setiap fitur baru harus memiliki pemilik proses dan cara mengukur '
        'manfaatnya.',
        (
            'Perlindungan data, aksesibilitas, dan kanal alternatif menjadi '
            'syarat '
            'layanan sejak pilot.'
        ),
        (
            'Keputusan lanjut atau tunda dibuat pada akhir setiap fase '
            'dengan bukti yang '
            'disepakati.'
        ),
    ])

    add_heading(doc, "Roadmap Dua Belas Bulan")
    phases = [
        [
            "0",
            "Penyelarasan program",
            "1-31 Okt 2026",
            "Mandat, owner, cakupan pilot, baseline, anggaran awal",
            "Sponsor menyetujui charter"
        ],
        [
            "1",
            "Fondasi layanan",
            "Nov-Des 2026",
            'SOP, kebijakan data, proses lintas unit, kesiapan operasi dan '
            'sistem',
            "Kesiapan internal disetujui"
        ],
        [
            "2",
            "Pilot internal",
            "Jan-Feb 2027",
            "Simulasi kasus, pelatihan, pengukuran kapasitas, perbaikan alur",
            "Minimal 90 persen skenario lulus"
        ],
        [
            "3",
            "Pilot publik terbatas",
            "Mar-Apr 2027",
            'Peluncuran pada wilayah dan kategori terbatas dengan dukungan '
            'aktif',
            "Target layanan dan kepuasan minimum tercapai"
        ],
        [
            "4",
            "Peluncuran terkendali",
            "Mei-Jun 2027",
            "Perluasan bertahap, pusat dukungan, pelaporan pimpinan",
            "Risiko tinggi memiliki treatment"
        ],
        [
            "5",
            "Stabilisasi dan ekspansi",
            "Jul-Sep 2027",
            "Optimasi, evaluasi manfaat, rencana tahun kedua",
            "Keputusan ekspansi disetujui"
        ],
    ]
    add_table(
        doc,
        ["Fase", "Nama", "Waktu", "Hasil utama", "Gerbang keputusan"],
        phases,
        [0.42, 1.25, 1.08, 2.75, 1.25],
        8.2
    )

    add_heading(doc, "Rincian Fase")
    phase_details = [
        ("Fase 0 Penyelarasan Program", [
            (
                'Terbitkan charter program yang menjelaskan tujuan, cakupan, '
                'sponsor, '
                'product owner, pemilik layanan, dan jalur keputusan.'
            ),
            (
                'Pilih dua atau tiga kategori fasilitas dan wilayah pilot '
                'berdasarkan '
                'volume, urgensi, serta kesiapan unit penanggung jawab.'
            ),
            (
                'Ukur baseline proses saat ini meliputi waktu penerimaan, '
                'verifikasi, '
                'penugasan, penyelesaian, jumlah pengaduan, dan kanal yang '
                'digunakan.'
            ),
            (
                'Susun daftar keputusan hukum, pengadaan, anggaran, dan '
                'perlindungan '
                'data yang harus selesai sebelum pilot publik.'
            ),
        ], (
            'Lanjut apabila owner, scope, baseline, dan anggaran fase '
            'berikutnya telah '
            'disetujui.'
        )),
        ("Fase 1 Fondasi Layanan", [
            "Sahkan SOP lintas unit dan definisi status laporan yang sama.",
            'Tentukan target layanan per kategori dan prioritas berdasarkan '
            'kapasitas nyata.',
            (
                'Selesaikan kebijakan privasi, retention, hak akses, '
                'publikasi data, dan '
                'penanganan insiden.'
            ),
            'Siapkan operasi dukungan, backup, monitoring, pelaporan, dan '
            'prosedur pemulihan.',
            (
                'Lengkapi kebutuhan sistem yang menghalangi penggunaan '
                'stabil dan '
                'pengujian end to end.'
            ),
        ], (
            'Lanjut apabila proses dapat dijalankan tanpa keputusan ad hoc '
            'dan seluruh '
            'kontrol wajib tersedia.'
        )),
        ("Fase 2 Pilot Internal", [
            (
                'Latih Admin, Supervisor, Petugas, dan petugas dukungan '
                'menggunakan '
                'kasus realistis.'
            ),
            (
                'Jalankan simulasi laporan normal, darurat, duplikat, salah '
                'instansi, '
                'terlambat, ditolak, dan dibuka kembali.'
            ),
            (
                'Ukur waktu kerja per peran, kapasitas harian, kualitas '
                'data, serta '
                'hambatan penggunaan.'
            ),
            (
                'Perbaiki SOP, form, notifikasi, dashboard, dan materi '
                'pelatihan '
                'berdasarkan hasil simulasi.'
            ),
        ], (
            'Lanjut apabila sedikitnya 90 persen skenario kritis lulus dan '
            'tidak ada '
            'risiko Ekstrem terbuka.'
        )),
        ("Fase 3 Pilot Publik Terbatas", [
            'Buka layanan untuk wilayah, kategori, dan periode yang telah '
            'diumumkan.',
            (
                'Sediakan kanal bantuan serta cara menyampaikan pengaduan bagi '
                'masyarakat yang tidak dapat memakai aplikasi.'
            ),
            (
                'Pantau antrean, SLA, pembukaan kembali, kepuasan, insiden '
                'privasi, dan '
                'beban petugas setiap hari.'
            ),
            (
                'Lakukan komunikasi publik yang menjelaskan cakupan, target, '
                'status, dan '
                'keterbatasan pilot.'
            ),
        ], (
            'Lanjut apabila target layanan minimum tercapai selama empat '
            'minggu dan '
            'keluhan kritis ditangani.'
        )),
        ("Fase 4 Peluncuran Terkendali", [
            "Perluas wilayah atau kategori satu per satu sesuai kapasitas.",
            (
                'Aktifkan pelaporan pimpinan, forum eskalasi, review mutu, '
                'dan jadwal '
                'dukungan resmi.'
            ),
            (
                'Pastikan biaya operasi, kontrak vendor, dan kapasitas '
                'petugas tersedia '
                'untuk cakupan baru.'
            ),
            "Publikasikan ringkasan kinerja yang tidak membuka data pribadi.",
        ], (
            'Lanjut apabila manfaat terbukti, biaya dapat ditanggung, dan '
            'risiko Tinggi '
            'terkendali.'
        )),
        ("Fase 5 Stabilisasi dan Ekspansi", [
            'Analisis tren kerusakan untuk membantu perencanaan pemeliharaan '
            'dan anggaran.',
            (
                'Kurangi langkah kerja yang tidak perlu dan tingkatkan '
                'otomatisasi yang '
                'tidak menghilangkan kontrol manusia.'
            ),
            (
                'Lakukan evaluasi manfaat, biaya per laporan selesai, '
                'kepuasan, akses '
                'setara, dan kinerja antarunit.'
            ),
            (
                'Susun rencana tahun kedua berdasarkan bukti, termasuk '
                'keputusan '
                'kategori, wilayah, integrasi, dan anggaran.'
            ),
        ], (
            'Ekspansi tahun kedua hanya disetujui apabila manfaat lebih '
            'besar daripada '
            'biaya dan risiko residual dapat diterima.'
        )),
    ]
    for title, actions, gate in phase_details:
        add_heading(doc, title, 2)
        add_bullets(doc, actions)
        add_label_paragraph(doc, "Gerbang keputusan", gate)

    add_heading(doc, "Program Kerja")
    workstreams = [
        [
            "Tata kelola",
            'Charter, kewenangan, forum keputusan, risk register, laporan '
            'pimpinan',
            "Sponsor dan project manager"
        ],
        [
            "Proses layanan",
            "SOP, SLA, eskalasi, pembagian wilayah, quality review",
            "Product owner dan pemilik proses"
        ],
        [
            "Manusia dan perubahan",
            "Pelatihan, komunikasi, dukungan, evaluasi adopsi",
            "Change lead dan pimpinan unit"
        ],
        [
            "Produk dan teknologi",
            "Prioritas fitur, stabilitas, keamanan, integrasi, operasi",
            "Product owner dan technical lead"
        ],
        [
            "Data dan privasi",
            "Klasifikasi, akses, retention, kualitas, pelaporan publik",
            "Pemilik data dan hukum"
        ],
        [
            "Operasi dan dukungan",
            "Helpdesk, monitoring, incident response, backup, vendor",
            "Operations lead"
        ],
        [
            "Manfaat dan keuangan",
            "Baseline, KPI, biaya, evaluasi manfaat, anggaran lanjutan",
            "Sponsor, keuangan, product owner"
        ],
    ]
    add_table(
        doc,
        ["Program kerja", "Cakupan", "Penanggung jawab"],
        workstreams,
        [1.35, 4.25, 1.45],
        8.6
    )

    add_heading(doc, "Struktur Tim yang Disarankan")
    add_body(
        doc,
        (
            'Ukuran tim akhir bergantung pada cakupan pilot dan kemampuan '
            'internal. '
            'Komposisi minimum berikut digunakan untuk perencanaan beban '
            'kerja, bukan '
            'sebagai keputusan kepegawaian final.'
        )
    )
    add_table(doc, ["Peran", "Tanggung jawab utama", "Keterlibatan"], [
        [
            "Sponsor program",
            "Mandat, anggaran, penyelesaian hambatan lintas instansi",
            "Bulanan dan saat eskalasi"
        ],
        [
            "Product owner",
            "Prioritas manfaat, proses layanan, penerimaan hasil",
            "Penuh selama fase aktif"
        ],
        [
            "Project manager",
            "Jadwal, risiko, dependency, keputusan, pelaporan",
            "Penuh"
        ],
        [
            "Business process analyst",
            "SOP, baseline, kebutuhan pengguna, perbaikan alur",
            "Penuh pada fase 0-3"
        ],
        [
            "Tim pengembangan",
            "Produk, integrasi, perbaikan, dokumentasi teknis",
            "Penuh"
        ],
        [
            "QA dan security",
            "Test, UAT, kontrol keamanan, release evidence",
            "Penuh menjelang pilot dan rilis"
        ],
        [
            "Operations dan support",
            "Monitoring, helpdesk, insiden, pemulihan, vendor",
            "Mulai fase 1 dan berlanjut"
        ],
        [
            "Change dan training lead",
            "Materi, pelatihan, komunikasi, pengukuran adopsi",
            "Fase 1-4"
        ],
        [
            "Perwakilan perangkat daerah",
            "Validasi proses, kapasitas, pilot, eskalasi",
            "Paruh waktu terjadwal"
        ],
        [
            "Hukum dan pemilik data",
            "Dasar kebijakan, privasi, pengadaan, retention",
            "Pada keputusan terkait"
        ],
    ], [1.55, 4.35, 1.15], 8.5)

    add_heading(doc, "Kerangka Anggaran")
    add_body(
        doc,
        (
            'Anggaran perlu menghitung total biaya kepemilikan '
            'sekurang-kurangnya tiga '
            'tahun. Nilai rupiah ditetapkan setelah cakupan pilot, pilihan '
            'hosting, '
            'model dukungan, dan kebutuhan integrasi disepakati.'
        )
    )
    add_bullets(doc, [
        "Biaya pembangunan dan penyempurnaan produk.",
        'Hosting, penyimpanan foto, backup, monitoring, keamanan, dan '
        'konektivitas.',
        (
            'Lisensi atau layanan pihak ketiga seperti peta, notifikasi, dan '
            'alat '
            'keamanan bila digunakan.'
        ),
        'Pelatihan, komunikasi publik, dukungan pengguna, dan pendampingan '
        'unit.',
        'Operasi harian, pemeliharaan, penanganan insiden, audit, dan '
        'pengujian berkala.',
        'Cadangan untuk lonjakan penggunaan, pemulihan bencana, dan '
        'perubahan kebijakan.',
    ])

    doc.add_page_break()
    add_heading(doc, "Indikator Keberhasilan")
    metrics = [
        [
            "Adopsi masyarakat",
            "Persentase laporan pada cakupan pilot yang masuk melalui SIPFAS",
            "Baseline fase 0; target pilot disetujui sebelum fase 3"
        ],
        [
            "Adopsi internal",
            "Persentase tindakan yang dicatat di SIPFAS tanpa proses paralel",
            "Minimal 80 persen saat pilot publik"
        ],
        [
            "Kecepatan verifikasi",
            "Median waktu dari laporan masuk sampai keputusan verifikasi",
            "Target per kategori berdasarkan baseline"
        ],
        [
            "Ketepatan SLA",
            "Persentase laporan selesai dalam target",
            "Minimal 85 persen pada cakupan pilot"
        ],
        [
            "Mutu penyelesaian",
            "Persentase laporan selesai yang tidak dibuka kembali",
            "Minimal 90 persen"
        ],
        [
            "Kepuasan masyarakat",
            "Rating atau survei setelah penyelesaian",
            "Target ditetapkan setelah baseline pilot"
        ],
        [
            "Akses setara",
            "Penggunaan dan hambatan menurut wilayah serta kanal",
            "Tidak ada kelompok pilot tanpa kanal yang dapat digunakan"
        ],
        [
            "Biaya layanan",
            "Biaya operasi per laporan yang selesai dan terverifikasi",
            "Dilaporkan per kuartal"
        ],
        [
            "Keandalan layanan",
            "Ketersediaan layanan dan jumlah insiden kritis",
            "Minimal 99,5 persen setelah go live"
        ],
    ]
    add_table(
        doc,
        ["Indikator", "Cara ukur", "Target awal"],
        metrics,
        [1.45, 3.85, 1.75],
        8.3
    )

    add_heading(doc, "Rencana Sembilan Puluh Hari Pertama")
    plan_90 = [
        [
            "Hari 1-30",
            (
                'Tetapkan charter, owner, forum keputusan, cakupan pilot, '
                'baseline, '
                'daftar dependency, dan risk owner.'
            )
        ],
        [
            "Hari 31-60",
            (
                'Sahkan proses layanan, SLA awal, kategori pilot, kebutuhan '
                'personel, '
                'kebijakan data, rencana pelatihan, dan estimasi biaya.'
            )
        ],
        [
            "Hari 61-90",
            (
                'Selesaikan kesiapan operasi dan sistem, jalankan simulasi '
                'internal '
                'pertama, perbaiki gap kritis, dan putuskan kesiapan fase '
                'pilot internal.'
            )
        ],
    ]
    add_table(
        doc,
        ["Periode", "Hasil yang harus selesai"],
        plan_90,
        [1.15, 5.9],
        9
    )

    add_heading(doc, "Gerbang Keputusan")
    add_table(doc, ["Keputusan", "Kriteria minimum", "Pihak yang menyetujui"], [
        [
            "Mulai pilot internal",
            "Owner, SOP, skenario, data uji, dukungan, dan risiko utama siap",
            "Sponsor dan product owner"
        ],
        [
            "Mulai pilot publik",
            'UAT lulus, kebijakan data sah, kapasitas tersedia, kanal '
            'bantuan aktif',
            "Komite program"
        ],
        [
            "Perluas cakupan",
            'SLA, mutu, kepuasan, dan beban kerja stabil sekurang-kurangnya '
            'empat minggu',
            "Sponsor dan pimpinan unit"
        ],
        [
            "Hentikan sementara",
            (
                'Risiko keselamatan/privasi, backlog tidak terkendali, atau '
                'kemampuan '
                'pemulihan gagal'
            ),
            "Sponsor atau incident commander"
        ],
        [
            "Ekspansi tahun kedua",
            "Manfaat, biaya, risiko residual, dan anggaran lanjutan disetujui",
            "Pimpinan program dan keuangan"
        ],
    ], [1.35, 4.35, 1.35], 8.5)

    add_heading(doc, "Pelaporan Kemajuan")
    add_bullets(doc, [
        'Laporan mingguan untuk jadwal, hambatan, keputusan tertunda, dan '
        'risiko operasional.',
        (
            'Laporan bulanan kepada komite program untuk cakupan, anggaran, '
            'risiko '
            'Tinggi, manfaat, dan keputusan fase.'
        ),
        (
            'Laporan pilot dua mingguan untuk volume, backlog, SLA, mutu, '
            'kepuasan, '
            'adopsi, dan insiden.'
        ),
        (
            'Evaluasi kuartalan untuk biaya, manfaat, akses setara, vendor, '
            'serta '
            'kesiapan ekspansi.'
        ),
    ])

    add_heading(doc, "Keputusan Awal yang Harus Diambil")
    add_numbered(doc, [
        'Menetapkan sponsor program dan product owner paling lambat 15 '
        'Oktober 2026.',
        'Menentukan perangkat daerah, kategori fasilitas, dan wilayah untuk '
        'pilot awal.',
        'Menyetujui proses perencanaan biaya tiga tahun dan sumber anggaran '
        'fase pertama.',
        'Menetapkan pemilik kebijakan data, privasi, pengadaan, dan '
        'operasional layanan.',
        'Menyetujui indikator, baseline, dan kriteria lanjut atau tunda pada '
        'setiap fase.',
    ])

    path = OUTPUT / "Rencana_Pengembangan_Proyek_SIPFAS_2026_2027.docx"
    doc.save(path)
    return path


if __name__ == "__main__":
    outputs = [business_risk_document(), future_plan_document()]
    for output in outputs:
        print(output)
