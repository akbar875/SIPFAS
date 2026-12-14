from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import math
import textwrap

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "apps" / "web" / "public" / "assets"
OUTPUT = ASSETS / "tutorial-membuat-laporan.webm"
POSTER = ASSETS / "tutorial-membuat-laporan-poster.jpg"
WIDTH, HEIGHT, FPS = 1280, 720, 24

NAVY = "#0d365c"
NAVY_DEEP = "#082947"
YELLOW = "#f8bd19"
CREAM = "#fff8e1"
INK = "#10253a"
MUTED = "#667788"
LINE = "#dce4e8"
BG = "#f6f7f3"
WHITE = "#ffffff"
GREEN = "#2f7d59"


# Load a tutorial font with the requested size and weight.
def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    name = "seguisb.ttf" if bold else "segoeui.ttf"
    return ImageFont.truetype(str(Path("C:/Windows/Fonts") / name), size)


# Draw a rounded rectangle with the requested fill and outline.
def rounded(
    draw: ImageDraw.ImageDraw,
    box,
    radius=18,
    fill=WHITE,
    outline=None,
    width=1
):
    draw.rounded_rectangle(
        box,
        radius=radius,
        fill=fill,
        outline=outline,
        width=width
    )


# Resize and position an image within the supplied bounds.
def fit_image(path: Path, box: tuple[int, int, int, int]) -> Image.Image:
    target_w, target_h = box[2] - box[0], box[3] - box[1]
    image = Image.open(path).convert("RGB")
    scale = max(target_w / image.width, target_h / image.height)
    size = (round(image.width * scale), round(image.height * scale))
    image = image.resize(size, Image.Resampling.LANCZOS)
    left = (image.width - target_w) // 2
    top = (image.height - target_h) // 2
    return image.crop((left, top, left + target_w, top + target_h))


# Draw text in lines that fit the available width.
def wrap(
    draw: ImageDraw.ImageDraw,
    text: str,
    xy,
    max_width: int,
    text_font,
    fill,
    spacing=7
):
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if draw.textbbox((0, 0), candidate, font=text_font)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    draw.multiline_text(
        xy,
        "\n".join(lines),
        font=text_font,
        fill=fill,
        spacing=spacing
    )
    return len(lines)


# Create the shared tutorial frame with the active reporting step.
def app_shell(step: int, title: str, eyebrow: str = "BUAT LAPORAN") -> tuple[
    Image.Image,
    ImageDraw.ImageDraw
]:
    image = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, WIDTH, 78), fill=WHITE)
    logo = Image.open(ASSETS / "sipfas-logo.png").convert("RGBA")
    logo.thumbnail((150, 48), Image.Resampling.LANCZOS)
    image.paste(logo, (46, 15), logo)
    draw.text(
        (WIDTH - 202, 27),
        f"Langkah {step} dari 6",
        font=font(17, True),
        fill=NAVY
    )
    draw.line((0, 77, WIDTH, 77), fill=LINE, width=1)
    draw.text((76, 118), eyebrow, font=font(15, True), fill="#52748d")
    draw.text((76, 149), title, font=font(38, True), fill=INK)
    draw.text(
        (76, 202),
        "Lengkapi informasi agar laporan dapat ditindaklanjuti dengan cepat.",
        font=font(17),
        fill=MUTED
    )

    start_x, gap = 76, 14
    bar_w = (WIDTH - 152 - gap * 5) // 6
    for i in range(6):
        color = YELLOW if i < step else "#d7dfe4"
        rounded(
            draw,
            (
                start_x + i * (bar_w + gap),
                247,
                start_x + i * (bar_w + gap) + bar_w,
                254
            ),
            4,
            color
        )
    return image, draw


# Draw a labeled example form field for the tutorial.
def input_box(draw, y: int, label: str, value: str, width=550, x=76):
    draw.text((x, y), label, font=font(16, True), fill=INK)
    rounded(draw, (x, y + 29, x + width, y + 83), 12, WHITE, LINE, 2)
    draw.text((x + 17, y + 45), value, font=font(16), fill="#536575")


# Draw a tutorial button using the selected emphasis.
def button(draw, box, label: str, primary=True):
    rounded(draw, box, 12, NAVY if primary else WHITE, NAVY, 2)
    text_font = font(17, True)
    bounds = draw.textbbox((0, 0), label, font=text_font)
    x = (box[0] + box[2] - (bounds[2] - bounds[0])) // 2
    y = (box[1] + box[3] - (bounds[3] - bounds[1])) // 2 - 2
    draw.text((x, y), label, font=text_font, fill=WHITE if primary else NAVY)


# Draw a cursor and click pulse over the tutorial image.
def cursor_overlay(
    image: Image.Image,
    x: int,
    y: int,
    pulse: float
) -> Image.Image:
    layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    radius = int(18 + 13 * pulse)
    draw.ellipse(
        (x - radius, y - radius, x + radius, y + radius),
        outline=(248, 189, 25, int(150 * (1 - pulse))),
        width=5
    )
    points = [
        (x, y),
        (x + 2, y + 27),
        (x + 9, y + 20),
        (x + 18, y + 34),
        (x + 25, y + 30),
        (x + 16, y + 17),
        (x + 27, y + 16)
    ]
    draw.polygon(points, fill=WHITE, outline=NAVY)
    return Image.alpha_composite(image.convert("RGBA"), layer).convert("RGB")


# Draw a caption showing the step number and tutorial instructions.
def caption_bar(
    image: Image.Image,
    number: str,
    title: str,
    body: str
) -> Image.Image:
    layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    rounded(draw, (43, 567, 1237, 687), 22, (8, 41, 71, 242))
    rounded(draw, (68, 592, 125, 649), 16, YELLOW)
    draw.text((84, 605), number, font=font(20, True), fill=NAVY_DEEP)
    draw.text((151, 587), title, font=font(24, True), fill=WHITE)
    wrap(draw, body, (151, 624), 1020, font(16), "#d8e4ec", spacing=4)
    return Image.alpha_composite(image.convert("RGBA"), layer).convert("RGB")


# Create the opening tutorial frame that introduces SIPFAS.
def scene_intro() -> Image.Image:
    image = Image.new("RGB", (WIDTH, HEIGHT), NAVY_DEEP)
    hero = fit_image(ASSETS / "balai-kota.jpg", (0, 0, WIDTH, HEIGHT))
    hero = ImageEnhance.Brightness(hero).enhance(0.42)
    image.paste(hero)
    overlay = Image.new("RGBA", image.size, (4, 28, 50, 86))
    image = Image.alpha_composite(image.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(image)
    logo = Image.open(ASSETS / "sipfas-logo.png").convert("RGBA")
    logo.thumbnail((210, 72), Image.Resampling.LANCZOS)
    rounded(draw, (60, 48, 302, 134), 20, (255, 255, 255, 238))
    image.paste(logo, (76, 57), logo)
    draw.text((64, 223), "TUTORIAL SIPFAS", font=font(18, True), fill="#fff0b0")
    draw.multiline_text(
        (60, 262),
        "Cara membuat\nlaporan fasilitas umum",
        font=font(54, True),
        fill=WHITE,
        spacing=3
    )
    draw.text(
        (64, 410),
        "Ikuti enam langkah mudah. Tidak perlu membuat akun.",
        font=font(22),
        fill="#d7e4ec"
    )
    button(draw, (64, 475, 300, 535), "Mulai tutorial")
    draw.text(
        (64, 615),
        "Durasi ± 1 menit  •  Bahasa Indonesia",
        font=font(16),
        fill="#d7e4ec"
    )
    return image


# Show where residents start a new report.
def scene_start() -> Image.Image:
    image = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(image)
    rounded(draw, (29, 23, 1251, 98), 34, WHITE, LINE, 1)
    logo = Image.open(ASSETS / "sipfas-logo.png").convert("RGBA")
    logo.thumbnail((150, 52), Image.Resampling.LANCZOS)
    image.paste(logo, (55, 34), logo)
    nav = ["Cara kerja", "Kategori laporan", "Panduan singkat", "Cek laporan"]
    x = 530
    for item in nav:
        draw.text(
            (x, 51),
            item,
            font=font(15, item == "Cek laporan"),
            fill=NAVY
        )
        x += draw.textbbox((0, 0), item, font=font(15))[2] + 31
    button(draw, (1035, 39, 1199, 84), "Buat laporan")
    hero = fit_image(ASSETS / "balai-kota.jpg", (54, 116, 1226, 550))
    hero = ImageEnhance.Brightness(hero).enhance(0.52)
    image.paste(hero, (54, 116))
    draw.text((91, 170), "LAYANAN WARGA DEPOK", font=font(15, True), fill=CREAM)
    draw.multiline_text(
        (88, 208),
        "Fasilitas umum baik,\nkota terasa lebih dekat.",
        font=font(43, True),
        fill=WHITE,
        spacing=2
    )
    draw.text(
        (91, 332),
        "Laporkan kerusakan dengan foto, lokasi, dan informasi yang jelas.",
        font=font(18),
        fill=WHITE
    )
    button(draw, (91, 385, 273, 442), "Buat laporan")
    return caption_bar(
        image,
        "01",
        "Mulai dari landing page",
        "Pilih tombol “Buat laporan” pada navigasi atau bagian utama halaman."
    )


# Show how to fill the reporter information step.
def scene_identity() -> Image.Image:
    image, draw = app_shell(1, "Data diri")
    input_box(draw, 286, "Nama lengkap", "Rina Pratiwi")
    input_box(draw, 387, "Nomor telepon / WhatsApp", "08•• •••• ••21")
    input_box(draw, 488, "Email", "rina•••@email.id")
    rounded(draw, (674, 302, 1204, 474), 18, "#eef4f6")
    draw.text((705, 330), "Privasi data Anda", font=font(20, True), fill=NAVY)
    wrap(
        draw,
        (
            'Kontak hanya digunakan untuk komunikasi terkait laporan dan tidak '
            'ditampilkan kepada publik.'
        ),
        (705, 371),
        447,
        font(17),
        MUTED
    )
    draw.rectangle((690, 500, 712, 522), fill=WHITE, outline=NAVY, width=2)
    draw.line((695, 511, 702, 518), fill=GREEN, width=3)
    draw.line((702, 518, 716, 501), fill=GREEN, width=3)
    draw.text(
        (728, 499),
        "Saya menyetujui penggunaan data kontak.",
        font=font(16),
        fill=INK
    )
    return caption_bar(
        image,
        "02",
        "Isi data diri",
        'Masukkan nama, nomor yang aktif, email, lalu beri persetujuan '
        'penggunaan data.'
    )


# Show how to choose a facility category for the report.
def scene_category() -> Image.Image:
    image, draw = app_shell(2, "Kategori laporan")
    items = [
        ("Jalan rusak", "category-road-damage.png"),
        ("Jalan berlubang", "category-pothole.png"),
        ("Drainase", "category-drainage-blocked.png"),
        ("Lampu jalan", "category-streetlight-damaged.png"),
        ("Trotoar", "category-sidewalk-damaged.png"),
        ("Fasilitas taman", "category-city-park-damaged.png"),
    ]
    for i, (label, file_name) in enumerate(items):
        col, row = i % 3, i // 3
        x, y = 76 + col * 384, 286 + row * 128
        selected = i == 1
        rounded(
            draw,
            (x, y, x + 352, y + 108),
            16,
            "#fff8dc" if selected else WHITE,
            YELLOW if selected else LINE,
            4 if selected else 1
        )
        thumb = fit_image(
            ASSETS / "categories" / file_name,
            (x + 10, y + 10, x + 106, y + 98)
        )
        image.paste(thumb, (x + 10, y + 10))
        draw.text((x + 124, y + 38), label, font=font(18, True), fill=INK)
        if selected:
            draw.ellipse((x + 314, y + 12, x + 338, y + 36), fill=YELLOW)
            draw.text((x + 320, y + 12), "✓", font=font(16, True), fill=NAVY)
    return caption_bar(
        image,
        "03",
        "Pilih kategori yang sesuai",
        (
            'Pilih kategori yang paling menggambarkan fasilitas rusak agar '
            'laporan '
            'diarahkan dengan tepat.'
        )
    )


# Show how residents attach a photo to the report.
def scene_photo() -> Image.Image:
    image, draw = app_shell(3, "Foto")
    rounded(draw, (76, 288, 682, 538), 18, WHITE, LINE, 2)
    draw.rounded_rectangle(
        (103, 315, 655, 435),
        radius=14,
        fill="#eef4f6",
        outline="#aac0ce",
        width=2
    )
    draw.text((353, 338), "＋", font=font(42), fill=NAVY)
    draw.text((258, 392), "Tambahkan 1–5 foto", font=font(21, True), fill=INK)
    draw.text(
        (222, 456),
        "JPG, PNG, atau WebP • maksimal 5 MB",
        font=font(16),
        fill=MUTED
    )
    photo = fit_image(
        ASSETS / "categories" / "category-pothole.png",
        (730, 288, 1188, 538)
    )
    image.paste(photo, (730, 288))
    draw.rounded_rectangle(
        (730, 288, 1188, 538),
        radius=18,
        outline=YELLOW,
        width=5
    )
    rounded(draw, (755, 308, 815, 345), 10, YELLOW)
    draw.text((774, 314), "1", font=font(17, True), fill=NAVY)
    return caption_bar(
        image,
        "04",
        "Tambahkan foto yang jelas",
        'Pastikan kerusakan terlihat, tidak gelap atau buram. Foto pertama '
        'menjadi bukti utama.'
    )


# Show how residents set the report location on the map.
def scene_location() -> Image.Image:
    image, draw = app_shell(4, "Lokasi")
    rounded(draw, (76, 286, 759, 542), 18, "#dfe9e6", LINE, 1)
    for x in range(110, 760, 105):
        draw.line((x, 286, x - 45, 542), fill="#c6d3cf", width=3)
    for y in range(325, 543, 64):
        draw.line((76, y, 759, y + 25), fill="#c6d3cf", width=3)
    draw.line((97, 500, 714, 314), fill="#ffffff", width=19)
    draw.line((97, 500, 714, 314), fill="#b4c5c0", width=3)
    draw.ellipse((393, 377, 435, 419), fill=YELLOW, outline=NAVY, width=4)
    draw.ellipse((408, 392, 420, 404), fill=NAVY)
    rounded(draw, (805, 286, 1204, 542), 18, WHITE, LINE, 2)
    draw.text((834, 318), "Alamat lengkap", font=font(16, True), fill=INK)
    rounded(draw, (834, 353, 1176, 409), 11, BG, LINE, 1)
    draw.text(
        (850, 370),
        "Jl. Margonda Raya, Depok",
        font=font(15),
        fill="#536575"
    )
    draw.text((834, 434), "Patokan lokasi", font=font(16, True), fill=INK)
    rounded(draw, (834, 468, 1176, 522), 11, BG, LINE, 1)
    draw.text(
        (850, 484),
        "Dekat halte depan kampus",
        font=font(15),
        fill="#536575"
    )
    return caption_bar(
        image,
        "05",
        "Tentukan titik lokasi",
        (
            'Geser marker ke lokasi fasilitas, lalu periksa alamat dan '
            'tambahkan patokan '
            'yang mudah ditemukan.'
        )
    )


# Show how residents enter a description of the issue.
def scene_description() -> Image.Image:
    image, draw = app_shell(5, "Deskripsi")
    draw.text((76, 293), "Detail lokasi", font=font(16, True), fill=INK)
    rounded(draw, (76, 326, 1204, 381), 12, WHITE, LINE, 2)
    draw.text(
        (94, 343),
        "Lubang berada di lajur kiri, sekitar 20 meter setelah halte.",
        font=font(16),
        fill="#536575"
    )
    draw.text(
        (76, 409),
        "Kondisi yang dilaporkan",
        font=font(16, True),
        fill=INK
    )
    rounded(draw, (76, 442, 1204, 542), 12, WHITE, YELLOW, 3)
    wrap(
        draw,
        (
            'Terdapat lubang sedalam kurang lebih 15 cm dengan diameter '
            'sekitar 50 cm. '
            'Kondisi membahayakan pengendara, terutama saat hujan.'
        ),
        (94, 462),
        1070,
        font(17),
        INK
    )
    draw.text((1122, 516), "137/500", font=font(13), fill=MUTED)
    return caption_bar(
        image,
        "06",
        "Jelaskan kondisi secara spesifik",
        (
            'Sebutkan kerusakan, ukurannya bila diketahui, posisi, dan '
            'dampaknya bagi '
            'pengguna fasilitas.'
        )
    )


# Show the report review screen before submission.
def scene_review() -> Image.Image:
    image, draw = app_shell(6, "Review laporan")
    sections = [
        ("Pelapor", "Rina Pratiwi  •  08•• •••• ••21"),
        ("Kategori", "Jalan berlubang"),
        ("Lokasi", "Jl. Margonda Raya — dekat halte depan kampus"),
        (
            "Deskripsi",
            "Lubang ±50 cm di lajur kiri dan membahayakan pengendara."
        ),
    ]
    for i, (label, value) in enumerate(sections):
        y = 284 + i * 66
        rounded(draw, (76, y, 1204, y + 54), 12, WHITE, LINE, 1)
        draw.text((94, y + 16), label, font=font(15, True), fill=NAVY)
        draw.text((252, y + 16), value, font=font(15), fill=INK)
    button(draw, (970, 540, 1204, 594), "Kirim laporan")
    return caption_bar(
        image,
        "07",
        "Periksa sebelum mengirim",
        'Pastikan data, foto, lokasi, dan deskripsi sudah benar. Lalu pilih '
        '“Kirim laporan”.'
    )


# Show the receipt and tracking information after submission.
def scene_success() -> Image.Image:
    image = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(image)
    rounded(draw, (154, 70, 1126, 649), 28, WHITE, LINE, 1)
    draw.ellipse((574, 103, 706, 235), fill="#e5f3eb")
    draw.text((615, 129), "✓", font=font(54, True), fill=GREEN)
    draw.text(
        (449, 262),
        "Laporan berhasil dikirim",
        font=font(34, True),
        fill=INK
    )
    draw.text(
        (377, 314),
        "Simpan kode tracking untuk memantau proses penanganan.",
        font=font(18),
        fill=MUTED
    )
    rounded(draw, (340, 363, 940, 486), 18, NAVY_DEEP)
    draw.text((378, 387), "KODE TRACKING", font=font(14, True), fill="#b8cad7")
    draw.text((378, 423), "SPF-••••-••••", font=font(31, True), fill=WHITE)
    button(draw, (746, 401, 908, 459), "Salin kode", primary=False)
    draw.text(
        (365, 526),
        "Kode bersifat pribadi. Simpan di tempat yang aman.",
        font=font(16, True),
        fill=NAVY
    )
    draw.text(
        (455, 584),
        "Gunakan menu “Cek laporan” untuk melihat progres.",
        font=font(16),
        fill=MUTED
    )
    return image


@dataclass(frozen=True)
class Scene:
    image: Image.Image
    seconds: float
    cursor: tuple[int, int] | None = None


# Blend two tutorial frames to create a transition.
def blend(a: Image.Image, b: Image.Image, amount: float) -> Image.Image:
    return Image.blend(a, b, max(0.0, min(1.0, amount)))


# Render the tutorial scenes and assemble them into the output video.
def main() -> None:
    scenes = [
        Scene(scene_intro(), 5.0),
        Scene(scene_start(), 6.0, (1115, 61)),
        Scene(scene_identity(), 7.0, (696, 511)),
        Scene(scene_category(), 6.5, (574, 340)),
        Scene(scene_photo(), 6.5, (379, 370)),
        Scene(scene_location(), 7.0, (414, 398)),
        Scene(scene_description(), 7.0, (544, 485)),
        Scene(scene_review(), 6.5, (1094, 568)),
        Scene(scene_success(), 7.0, (824, 430)),
    ]

    fourcc = cv2.VideoWriter_fourcc(*"VP80")
    writer = cv2.VideoWriter(str(OUTPUT), fourcc, FPS, (WIDTH, HEIGHT))
    if not writer.isOpened():
        raise RuntimeError("OpenCV could not open the WebM video writer")

    transition_frames = int(0.45 * FPS)
    previous: Image.Image | None = None
    for scene_index, scene in enumerate(scenes):
        total = int(scene.seconds * FPS)
        for frame_index in range(total):
            progress = frame_index / max(1, total - 1)
            frame = scene.image
            if scene.cursor and 0.2 < progress < 0.82:
                pulse = (math.sin(progress * math.pi * 5) + 1) / 2
                frame = cursor_overlay(frame, *scene.cursor, pulse)
            if previous is not None and frame_index < transition_frames:
                frame = blend(previous, frame, frame_index / transition_frames)
            writer.write(cv2.cvtColor(np.asarray(frame), cv2.COLOR_RGB2BGR))
        previous = scene.image
    writer.release()
    scenes[0].image.save(POSTER, quality=91, optimize=True)
    print(f"Created {OUTPUT} ({OUTPUT.stat().st_size / 1024 / 1024:.1f} MB)")
    print(f"Created {POSTER}")


if __name__ == "__main__":
    main()
