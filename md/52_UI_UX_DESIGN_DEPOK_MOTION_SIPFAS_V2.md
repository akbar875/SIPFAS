# 52. UI/UX Design Specification SIPFAS
## Inspired by Portal Resmi Pemerintah Kota Depok + Motion for React

## 1. Tujuan Dokumen

Dokumen ini menjadi acuan visual dan implementasi frontend SIPFAS.

Desain mengambil inspirasi dari pola portal resmi Pemerintah Kota Depok, terutama:

- kesan resmi pemerintahan
- navigasi informasi yang jelas
- pembagian layanan publik dalam section
- struktur informasi berlapis
- adanya informasi pemerintahan, layanan, agenda, informasi publik, dan footer institusi
- hierarki konten yang mudah dipindai

SIPFAS tidak menyalin tampilan Portal Pemerintah Kota Depok secara identik.

Desain harus diterjemahkan menjadi tampilan yang:

- lebih modern
- lebih dinamis
- tidak terasa kaku
- tetap formal
- mudah digunakan masyarakat umum
- mobile-first untuk pelapor
- cepat
- accessible
- tidak terasa seperti template AI
- menggunakan Motion untuk animasi seperlunya

Fokus utama SIPFAS tetap:

1. Buat Laporan.
2. Cek Laporan.
3. Melihat progres laporan.
4. Memberikan akses kerja yang efisien untuk Admin, Petugas, dan Supervisor.

---

# 1A. Mandatory UI/UX Pro Max Skill

Untuk seluruh pekerjaan yang mengubah tampilan, layout, hierarchy, typography, warna, spacing, interaction, motion, responsive behavior, accessibility, form, navigation, dashboard, table, modal, chart, atau komponen frontend SIPFAS, Codex wajib menggunakan skill:

```text
ui-ux-pro-max
```

Skill ini berfungsi sebagai design-intelligence layer sebelum implementasi visual.

Untuk Codex CLI, struktur skill yang direkomendasikan:

```text
.agents/
└── skills/
    └── ui-ux-pro-max/
        ├── SKILL.md
        └── scripts/
            └── search.py
```

Jika skill belum tersedia pada repository/workspace Codex, UI implementation belum boleh dianggap siap. Skill harus disiapkan terlebih dahulu oleh developer sesuai dokumentasi resminya.

UI UX Pro Max digunakan untuk:

- menghasilkan arah design system
- mengevaluasi style yang sesuai konteks civic/public service
- memilih palette
- mengevaluasi typography
- mengevaluasi layout dan spacing
- mengevaluasi accessibility
- mengevaluasi mobile UX
- mengevaluasi animation
- mengevaluasi form dan navigation
- menemukan anti-pattern
- melakukan pre-delivery review
- menghindari desain generik yang terlihat seperti AI slop

Urutan prioritas keputusan:

```text
FR / NFR / Security
→ Business Flow SIPFAS
→ Public Reporting Requirement
→ Design Specification SIPFAS
→ UI UX Pro Max
→ Existing Design Tokens / Codebase
→ Implementasi
```

Jika rekomendasi skill bertentangan dengan security, privacy, accessibility, atau business rule, requirement SIPFAS memiliki prioritas.

## Workflow Codex

Sebelum membuat halaman:

1. Baca requirement halaman.
2. Identifikasi aktor dan primary task.
3. Identifikasi data sensitif.
4. Gunakan UI UX Pro Max.
5. Generate/review design system.
6. Pilih layout berdasarkan fungsi, bukan template.
7. Catat anti-pattern.
8. Implementasikan.
9. Review ulang hasil dengan UI UX Pro Max.
10. Perbaiki sebelum dianggap selesai.

Jika developer perlu memasang skill untuk Codex CLI:

```bash
npm install -g ui-ux-pro-max-cli
uipro init --ai codex
```

Codex sendiri tidak boleh menginstal tool global tanpa izin developer.

Contoh design-system search setelah skill tersedia:

```bash
python3 .agents/skills/ui-ux-pro-max/scripts/search.py \
  "government public service civic complaint reporting tracking portal professional modern trustworthy accessible" \
  --design-system \
  --persist \
  -p "SIPFAS"
```

Contoh report form:

```bash
python3 .agents/skills/ui-ux-pro-max/scripts/search.py \
  "government public complaint multi step form mobile accessible error prevention" \
  --design-system \
  -p "SIPFAS" \
  --page "report-form"
```

Contoh dashboard:

```bash
python3 .agents/skills/ui-ux-pro-max/scripts/search.py \
  "government case management dashboard SLA monitoring data dense clean operational" \
  --design-system \
  -p "SIPFAS" \
  --page "admin-dashboard"
```

Jangan menyalin raw output skill secara mentah. Hasil harus disintesis sesuai SIPFAS.

---

# 1B. Anti AI-Slop Design Rules

SIPFAS tidak boleh terlihat seperti landing page AI generik.

Hindari sebagai default:

- repeated card grid pada setiap section
- generic bento layout tanpa alasan
- gradient di semua elemen
- glassmorphism untuk data operasional
- giant rounded cards di seluruh halaman
- floating blobs abstrak
- fake metrics
- generic AI copy
- excessive center alignment
- excessive pill badges
- random decorative icons
- animation yang terus bergerak tanpa interaksi

Gunakan variasi komposisi berdasarkan fungsi:

```text
Hero
→ Split layout

Quick Action
→ Two dominant actions

Cara Kerja
→ Process / Timeline

Kategori
→ Functional Grid

Tracking
→ Large Interactive Preview

FAQ
→ Accordion

Government Information
→ Editorial Institutional Block
```

Desain dinamis bukan berarti banyak animasi. Dinamis berarti ada rhythm, hierarchy, whitespace, adaptive layout, dan interaction feedback yang tepat.

SIPFAS harus memiliki signature visual sendiri:

```text
Tracking Route Motif
```

Motif ini mengambil inspirasi dari perjalanan laporan, timeline, map route, location pin, dan status progression. Gunakan secara halus pada hero, Cara Kerja, success page, dan tracking page.

---

# 1C. UI/UX Review Gate

Setiap halaman wajib melewati empat review.

## Product Fit

- tujuan halaman jelas
- action utama langsung terlihat
- konten sesuai kebutuhan role
- tidak ada informasi tanpa fungsi

## Visual Hierarchy

- heading hierarchy jelas
- spacing konsisten tetapi tidak monoton
- alignment tepat
- visual weight sesuai prioritas
- CTA primer dan sekunder jelas

## Interaction and Accessibility

- keyboard navigation
- visible focus
- touch target
- loading state
- disabled state
- error state
- empty state
- reduced motion
- contrast

## AI-Slop Audit

Tanyakan:

- apakah terlalu banyak card?
- apakah semua section terasa sama?
- apakah terlalu banyak center alignment?
- apakah terlalu banyak pill?
- apakah palette terlalu generik?
- apakah Motion tidak punya tujuan?
- apakah copy terdengar seperti template AI?
- apakah dashboard hanya kumpulan KPI card?

Jika iya, revisi.

---

# 1D. Locked Technology Stack

## Frontend

```text
React.js
Next.js
TypeScript
Tailwind CSS
Motion
```

Next.js digunakan sebagai framework frontend utama dan React sebagai component architecture.

Gunakan App Router jika project dimulai dari nol dan tidak ada constraint repository lain.

Frontend bertanggung jawab untuk:

- landing page
- public reporting flow
- tracking page
- admin interface
- officer interface
- supervisor interface
- form interaction
- responsive UI
- accessibility
- animation

Business rule kritis tidak boleh hanya berada di frontend.

## Backend

```text
Node.js
NestJS
TypeScript
```

NestJS dipilih karena cocok dengan requirement modular dan OOP SIPFAS:

- module boundary
- dependency injection
- controller/service separation
- guard dan RBAC
- validation
- testing
- maintainability

Backend merupakan service terpisah dari Next.js.

```text
Next.js Web
    ↓ HTTPS / REST
Node.js + NestJS API
    ↓
Application Service
    ↓
Domain
    ↓
Repository Interface
    ↓
PostgreSQL
```

Next.js tidak menjadi tempat utama business logic backend.

## API

Gunakan:

```text
REST API
JSON
/api/v1
```

GraphQL tidak diperlukan untuk MVP.

## Database

```text
PostgreSQL
```

## ORM

```text
Prisma ORM
```

Prisma hanya berada pada infrastructure/repository layer. Domain/application tidak boleh bergantung langsung pada Prisma model.

## Form dan Validation

Frontend:

```text
React Hook Form
Zod
```

Backend tetap melakukan validation server-side. Shared schema dapat digunakan jika boundary security tetap jelas.

## UI Components

```text
Tailwind CSS
shadcn/ui optional/selective
```

shadcn/ui bukan design system final. Component harus disesuaikan dengan identitas SIPFAS dan hasil UI UX Pro Max.

## Animation

```text
Motion
```

Install:

```bash
npm install motion
```

React import:

```tsx
import { motion } from "motion/react"
```

## Internal Authentication

Admin, Petugas, dan Supervisor menggunakan authentication yang aman.

Direkomendasikan:

- HttpOnly cookie
- Secure production cookie
- session/access token rotation sesuai architecture
- server-side authorization

Jangan menyimpan privileged token di localStorage.

Masyarakat tetap tidak login dan menggunakan Tracking Ticket.

## File Storage

Development:

```text
private local development storage
```

Production:

```text
S3-compatible private object storage
```

## Map

Recommended:

```text
Leaflet
OpenStreetMap-compatible provider
```

Map provider harus berada di adapter/infrastructure layer.

## Testing

Frontend:

```text
Vitest
React Testing Library
Playwright
```

Backend:

```text
Jest
NestJS Testing utilities
Supertest
```

## Package Manager

Recommended:

```text
pnpm
```

## Repository Structure

```text
sipfas/
├── apps/
│   ├── web/
│   │   └── Next.js + React + TypeScript
│   │
│   └── api/
│       └── Node.js + NestJS + TypeScript
│
├── packages/
│   ├── ui/
│   ├── shared-types/
│   ├── config/
│   └── eslint-config/
│
├── docs/
├── .agents/
│   └── skills/
│       └── ui-ux-pro-max/
│
├── package.json
└── pnpm-workspace.yaml
```

Turborepo boleh digunakan jika membantu orchestration, tetapi bukan kewajiban.

## Dependency Direction

Frontend:

```text
Page
→ Feature
→ Component
→ API Client
```

Backend:

```text
Controller
→ Application Service
→ Domain
→ Repository Interface
→ Prisma Repository
```

## Framework Responsibility Boundary

Next.js boleh menangani:

- rendering
- routing
- frontend data fetching
- SEO public pages
- React composition
- interaction

Node.js + NestJS menjadi sumber kebenaran untuk:

- authentication internal
- authorization
- RBAC
- tracking credential
- report state machine
- SLA
- assignment
- verification
- audit
- notification
- file authorization
- export

---

# 1E. UI UX Pro Max Stack Context

Saat meminta rekomendasi UI UX Pro Max, selalu sertakan stack:

```text
React
Next.js
Tailwind CSS
Motion
```

Contoh konteks:

```text
SIPFAS government public service portal.
Stack: React, Next.js, Tailwind CSS, Motion.
Style: trustworthy, civic, modern, accessible, responsive.
Avoid generic SaaS AI design, excessive cards, gradients, glassmorphism, and decorative clutter.
```

Untuk dashboard internal:

```text
Government case-management operations dashboard.
Stack: React, Next.js, Tailwind CSS.
Dense but readable.
Strong hierarchy.
SLA and verification workflow.
Avoid generic analytics dashboard.
```

---

# 1F. Pre-Implementation Checklist

Sebelum Codex menulis JSX/CSS:

- [ ] Requirement dibaca.
- [ ] Role diketahui.
- [ ] Primary task diketahui.
- [ ] Data sensitif diketahui.
- [ ] Tech stack dipahami.
- [ ] UI UX Pro Max digunakan.
- [ ] Design-system recommendation direview.
- [ ] Anti-pattern dicatat.
- [ ] Responsive behavior direncanakan.
- [ ] Motion purpose ditentukan.
- [ ] Accessibility diperiksa.
- [ ] Signature visual SIPFAS dipertahankan.

Setelah implementasi:

- [ ] UI direview ulang dengan UI UX Pro Max.
- [ ] Tidak terlihat seperti generic AI template.
- [ ] Mobile bukan sekadar desktop diperkecil.
- [ ] Form flow jelas.
- [ ] Tracking flow jelas.
- [ ] Motion tidak berlebihan.
- [ ] Reduced motion bekerja.
- [ ] Keyboard navigation bekerja.
- [ ] Contrast sesuai.
- [ ] Loading, empty, dan error state tersedia.
- [ ] Visual tetap terasa sebagai portal pemerintah.

---

# 2. Referensi Desain

## 2.1 Portal Resmi Pemerintah Kota Depok

Referensi:

https://www.depok.go.id/

Hal yang diambil sebagai inspirasi:

- tone resmi pemerintahan
- utility/header information
- navigasi layanan
- pembagian section yang jelas
- card layanan
- informasi publik
- area agenda/informasi
- footer institusi
- struktur halaman yang kaya informasi tetapi tetap terorganisasi

Hal yang tidak perlu ditiru secara mentah:

- susunan section persis
- ukuran setiap elemen
- copywriting
- seluruh icon
- warna identitas persis
- visual aset resmi Depok
- komponen legacy yang terlalu padat

---

## 2.2 Motion

Library:

https://motion.dev/

Install:

```bash
npm install motion
```

Import React:

```tsx
import { motion } from "motion/react"
```

Fitur Motion yang boleh digunakan:

- `motion`
- `AnimatePresence`
- `layout`
- `whileHover`
- `whileTap`
- `whileInView`
- `useScroll`
- `useTransform`
- `useReducedMotion`
- variants
- stagger
- spring transitions

Motion digunakan sebagai enhancement.

Website harus tetap usable ketika user memilih reduced motion.

---

# 3. Design Direction

## 3.1 Karakter Visual

Keyword:

```text
Official
Civic
Clean
Modern
Accessible
Trustworthy
Responsive
Human
Dynamic
```

Desain tidak boleh terlihat seperti:

- landing page startup SaaS generik
- dashboard AI template
- website dengan gradient berlebihan
- glassmorphism di semua bagian
- animasi bergerak terus-menerus
- card yang terlalu banyak
- layout tanpa hierarchy

---

# 4. Konsep Visual Utama

SIPFAS menggunakan konsep:

```text
Modern Government Service Portal
```

Karakter:

- header resmi
- navigation clean
- hero besar tetapi tidak berlebihan
- bentuk card dengan radius moderat
- background netral
- warna aksen pemerintahan
- section dengan visual separation yang jelas
- data/status mudah dikenali
- animasi lembut

Visual harus memberikan kesan:

```text
"Ini layanan pemerintah yang resmi, tetapi mudah digunakan."
```

---

# 5. Information Architecture Public Website

Struktur halaman publik:

```text
Utility Bar
↓
Main Navbar
↓
Hero
↓
Quick Action
↓
Cara Kerja
↓
Kategori Pengaduan
↓
Status / Transparansi Layanan
↓
Peta atau Informasi Area Laporan
↓
FAQ
↓
Informasi Kontak
↓
Footer Pemerintah
```

Tidak semua section harus terlihat sekaligus di viewport awal.

---

# 6. Utility Bar

Referensi konsep:

Portal pemerintah biasanya memiliki area informasi kecil di atas navbar utama.

SIPFAS dapat menggunakan utility bar.

Desktop:

```text
Pemerintah Kota [Nama Kota]
Sistem Pengaduan Fasilitas Umum
                              Bantuan | Kontak
```

Mobile:

Utility bar dapat dipersingkat.

Contoh:

```text
Portal Layanan Pemerintah
```

Style:

- tinggi 32 sampai 36 px
- background primary-dark
- teks kecil
- kontras tinggi
- tidak banyak action

Animasi:

Tidak perlu Motion.

---

# 7. Main Navbar

## Desktop

Struktur:

```text
[Logo Pemerintah] SIPFAS

Beranda
Cara Kerja
Kategori
FAQ

[Buat Laporan]
[Cek Laporan]
```

CTA `Buat Laporan` menjadi primary.

`Cek Laporan` menjadi secondary/outline.

Navbar:

- sticky
- clean
- tidak terlalu tinggi
- shadow hanya setelah scroll jika diperlukan

---

## Mobile

Struktur:

```text
[Logo] SIPFAS          [Menu]
```

Menu drawer:

```text
Beranda
Cara Kerja
Kategori
FAQ

Buat Laporan
Cek Laporan
```

Gunakan `AnimatePresence` untuk drawer.

Contoh:

```tsx
<AnimatePresence>
  {open && (
    <motion.nav
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.18 }}
    >
      ...
    </motion.nav>
  )}
</AnimatePresence>
```

Jangan menggunakan slide yang terlalu jauh.

---

# 8. Sticky Navbar Motion

Navbar dapat berubah sedikit saat scroll.

Initial:

```text
transparent / surface
height 80
```

Scrolled:

```text
solid surface
height 68
soft shadow
```

Gunakan CSS untuk styling.

Motion hanya jika transisi layout benar-benar diperlukan.

---

# 9. Hero Section

Hero adalah bagian utama public landing page.

Tujuan:

Masyarakat langsung memahami:

- SIPFAS itu apa
- apa yang bisa dilakukan
- bagaimana mulai melapor
- bagaimana mengecek laporan

---

## 9.1 Layout Desktop

Grid:

```text
Left 55%
Right 45%
```

Left:

```text
Label
Judul
Deskripsi
CTA
Trust info
```

Right:

Visual illustrative UI.

Contoh:

```text
┌────────────────────────────┐
│ LAPORAN FASILITAS UMUM     │
│                            │
│ Jalan Berlubang            │
│ Jl. Margonda Raya          │
│                            │
│ ● Sedang Ditangani         │
│                            │
│ [Lihat Progress]           │
└────────────────────────────┘
```

Visual bukan screenshot Depok.

Buat visual khusus SIPFAS.

---

# 10. Hero Copy

Badge:

```text
Layanan Pengaduan Fasilitas Umum
```

Heading:

```text
Laporkan Fasilitas Umum
yang Perlu Ditangani
```

Deskripsi:

```text
Sampaikan kerusakan fasilitas umum dengan foto dan lokasi. Simpan kode tracking untuk memantau proses penanganannya.
```

CTA:

```text
[Buat Laporan]
[Cek Laporan]
```

Supporting copy:

```text
Tidak perlu membuat akun.
```

---

# 11. Hero Animation

Gunakan entrance animation halus.

Container:

```tsx
const heroContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08
    }
  }
}
```

Item:

```tsx
const heroItem = {
  hidden: {
    opacity: 0,
    y: 18
  },
  visible: {
    opacity: 1,
    y: 0
  }
}
```

Transition:

```tsx
transition={{
  duration: 0.45,
  ease: [0.22, 1, 0.36, 1]
}}
```

Jangan:

```text
y: 100
duration: 2
```

Animasi harus cepat.

---

# 12. Hero Illustration Motion

Visual report card dapat memiliki floating movement sangat ringan.

Contoh:

```tsx
<motion.div
  animate={{
    y: [0, -6, 0]
  }}
  transition={{
    duration: 5,
    repeat: Infinity,
    ease: "easeInOut"
  }}
/>
```

Gunakan hanya pada satu elemen dekoratif.

Disable jika reduced motion aktif.

---

# 13. Hero Background

Jangan full gradient neon.

Gunakan kombinasi:

```text
neutral background
+
soft government accent shape
+
subtle dot/grid texture
```

Contoh:

- putih / off-white
- biru/hijau government accent
- soft radial highlight

Pattern opacity rendah.

---

# 14. Quick Action Section

Setelah Hero.

Dua action besar:

```text
┌─────────────────────────────┐
│ Buat Laporan                │
│ Laporkan fasilitas rusak    │
│                         →   │
└─────────────────────────────┘

┌─────────────────────────────┐
│ Cek Laporan                 │
│ Pantau dengan kode tracking │
│                         →   │
└─────────────────────────────┘
```

Buat dua card besar, bukan sepuluh card kecil.

---

# 15. Quick Action Hover

Desktop:

```tsx
<motion.article
  whileHover={{
    y: -4
  }}
  transition={{
    type: "spring",
    stiffness: 350,
    damping: 26
  }}
/>
```

Button/icon arrow dapat bergeser:

```tsx
whileHover={{ x: 4 }}
```

Mobile:

Jangan bergantung pada hover.

Gunakan `whileTap`.

---

# 16. Cara Kerja

Section title:

```text
Cara Menggunakan SIPFAS
```

Flow:

```text
01
Isi Data Diri

02
Buat Laporan

03
Simpan Kode Tracking

04
Pantau Penanganan
```

Deskripsi:

### 01 Isi Data Diri

Masukkan nama, nomor telepon/WhatsApp aktif, dan email.

### 02 Buat Laporan

Tambahkan kategori, foto, lokasi, dan deskripsi.

### 03 Simpan Kode Tracking

Setelah laporan dikirim, sistem memberikan kode tracking.

### 04 Pantau Penanganan

Masukkan kode tracking untuk melihat progres laporan.

---

# 17. Cara Kerja Layout

Desktop:

4 step horizontal.

Tablet:

2 x 2.

Mobile:

vertical timeline.

---

# 18. Cara Kerja Animation

Gunakan `whileInView`.

```tsx
<motion.div
  initial={{ opacity: 0, y: 20 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{
    once: true,
    amount: 0.3
  }}
/>
```

Untuk item:

stagger 0.06 sampai 0.1 detik.

Jangan semua element muncul bersamaan dengan efek berlebihan.

---

# 19. Kategori Pengaduan

Section:

```text
Fasilitas yang Dapat Dilaporkan
```

Grid category:

- Jalan
- Drainase
- Trotoar
- Jembatan
- Lampu Jalan
- Rambu
- Halte
- Taman
- Tempat Sampah
- Lainnya

---

# 20. Category Card

Visual:

```text
┌────────────────────┐
│ [Icon]             │
│ Jalan              │
│                    │
│ Lubang, retak,     │
│ jalan amblas       │
└────────────────────┘
```

Tidak perlu menggunakan gambar besar setiap kategori.

Gunakan icon sederhana.

---

# 21. Category Interaction

Hover:

- border sedikit berubah
- card naik 2 sampai 3 px
- icon scale 1.03

Tidak boleh:

- rotate besar
- bounce terus
- neon shadow

---

# 22. Transparansi / Tracking Highlight

Buat section khusus untuk memperjelas fungsi tracking.

Layout:

```text
Left: preview tracking timeline
Right: explanation
```

Copy:

```text
Pantau Laporan Seperti Melacak Paket

Setiap laporan mendapatkan kode tracking unik. Gunakan kode tersebut untuk melihat status, timeline, instansi yang menangani, dan hasil pekerjaan.
```

CTA:

```text
[Cek Laporan]
```

---

# 23. Tracking Preview UI

Contoh:

```text
LP-2026-000125

Jalan Berlubang

● Laporan Diterima
│
● Laporan Diverifikasi
│
● Diteruskan ke Dinas PUPR
│
● Petugas Ditugaskan
│
○ Sedang Ditangani
│
○ Selesai
```

Active state harus jelas.

---

# 24. Tracking Timeline Motion

Saat status berubah atau page masuk:

```tsx
<motion.div layout>
```

Timeline item baru:

```tsx
initial={{ opacity: 0, x: -12 }}
animate={{ opacity: 1, x: 0 }}
```

Gunakan `AnimatePresence` jika item muncul/hilang.

---

# 25. Statistics Section

Opsional jika data real tersedia.

Contoh:

```text
1.248
Laporan Diterima

918
Selesai Ditangani

86%
Selesai Sesuai Target

4,6/5
Penilaian Masyarakat
```

Jangan menggunakan dummy statistik di production.

Jika data belum ada:

hapus section.

---

# 26. Animated Counter

Counter boleh dianimasikan hanya jika data valid.

Jangan membuat angka palsu.

Gunakan Motion value jika perlu.

Reduced motion:

langsung tampilkan angka final.

---

# 27. Peta Laporan

Jika ada data publik yang memang diizinkan.

Section:

```text
Sebaran Laporan Fasilitas
```

Tampilkan:

- map
- jumlah laporan
- kategori
- status aggregate

Jangan tampilkan:

- nama pelapor
- nomor telepon
- email
- tracking ticket

---

# 28. Map Container Design

Gunakan card besar:

```text
border radius 20
border 1px
overflow hidden
```

Desktop:

height 480 px.

Mobile:

height 360 px.

---

# 29. FAQ

Gunakan accordion.

Pertanyaan:

- Apakah harus membuat akun?
- Data apa yang perlu diisi?
- Bagaimana cara mendapatkan kode tracking?
- Apa yang dilakukan jika kode tracking hilang?
- Berapa lama laporan ditangani?
- Bagaimana jika laporan belum selesai?
- Apakah data pribadi saya ditampilkan ke publik?

---

# 30. FAQ Motion

Gunakan:

```tsx
<AnimatePresence initial={false}>
```

Answer:

```tsx
<motion.div
  initial={{ height: 0, opacity: 0 }}
  animate={{ height: "auto", opacity: 1 }}
  exit={{ height: 0, opacity: 0 }}
/>
```

Pastikan keyboard accessible.

Gunakan button untuk trigger.

---

# 31. Government Information Section

Supaya tetap memiliki nuansa portal pemerintah resmi, tampilkan blok institusi yang jelas.

Contoh:

```text
SIPFAS
Sistem Pengaduan Fasilitas Umum

Dikelola oleh:
Pemerintah Kota [Nama Kota]

Instansi Terkait:
Dinas PUPR
Dinas Perhubungan
Dinas Lingkungan Hidup
BPBD
```

Jangan membuat logo instansi palsu.

---

# 32. Footer

Footer terdiri dari 3 sampai 4 column.

Column 1:

```text
Logo
SIPFAS
Sistem Pengaduan Fasilitas Umum
```

Column 2:

```text
Layanan
Buat Laporan
Cek Laporan
Cara Kerja
FAQ
```

Column 3:

```text
Informasi
Kebijakan Privasi
Syarat Penggunaan
Aksesibilitas
```

Column 4:

```text
Kontak Pemerintah
Alamat
Telepon
Email
```

Bottom:

```text
© Pemerintah Kota [Nama Kota]
```

---

# 33. Floating Help

Boleh memiliki floating help button kecil.

Bukan chatbot AI default.

Action:

```text
Butuh Bantuan?
```

Saat dibuka:

- FAQ cepat
- nomor layanan resmi
- email layanan

Gunakan `AnimatePresence`.

---

# 34. Report Form Design

Form public adalah bagian paling penting.

Harus lebih sederhana daripada landing page.

Layout:

Desktop:

```text
Header
Stepper
Main Form
Side Summary
```

Mobile:

```text
Header
Compact Stepper
Form
Sticky Next Button
```

---

# 35. Report Stepper

Flow:

```text
1 Data Diri
2 Kategori
3 Foto
4 Lokasi
5 Deskripsi
6 Review
```

State:

- completed
- active
- upcoming

---

# 36. Stepper Desktop

Horizontal.

```text
[✓ Data Diri] ─ [2 Kategori] ─ [3 Foto] ─ ...
```

---

# 37. Stepper Mobile

Jangan memaksa semua step text dalam satu baris.

Gunakan:

```text
Langkah 2 dari 6
Kategori
━━━━━━━━━━░░░░
```

---

# 38. Step Transition Motion

Saat next/back:

```tsx
<AnimatePresence mode="wait">
  <motion.div
    key={step}
    initial={{
      opacity: 0,
      x: direction > 0 ? 20 : -20
    }}
    animate={{
      opacity: 1,
      x: 0
    }}
    exit={{
      opacity: 0,
      x: direction > 0 ? -20 : 20
    }}
    transition={{
      duration: 0.2
    }}
  >
    ...
  </motion.div>
</AnimatePresence>
```

Jangan menggunakan jarak 100+ px.

---

# 39. Data Diri Page

Title:

```text
Data Diri Pelapor
```

Subtitle:

```text
Data ini digunakan Admin untuk menghubungi Anda jika diperlukan klarifikasi laporan.
```

Fields:

- Nama Lengkap
- Nomor Telepon Aktif / WhatsApp
- Email Aktif
- Checkbox persetujuan data

---

# 40. Form Field Style

Height:

44 sampai 48 px.

Border:

1 px default.

Radius:

10 sampai 12 px.

Focus:

- border primary
- focus ring
- tidak hanya ganti warna

Label di atas input.

Helper di bawah.

---

# 41. Data Privacy Notice

Tambahkan info box:

```text
Data kontak tidak ditampilkan kepada publik dan hanya digunakan untuk proses verifikasi serta penanganan laporan.
```

Gunakan icon Shield/Lock sederhana.

---

# 42. Category Form Page

Card selection.

Selected state:

- border primary
- subtle surface tint
- check indicator

Gunakan `layout` untuk indicator selection jika cocok.

---

# 43. Photo Upload Page

Area:

```text
┌───────────────────────────────┐
│            +                  │
│ Tambahkan Foto Kondisi        │
│ JPG, PNG, WEBP maks. 5 MB     │
│                               │
│ [Ambil Foto] [Pilih Galeri]   │
└───────────────────────────────┘
```

Preview grid.

---

# 44. Photo Preview Motion

Saat image ditambahkan:

```tsx
<motion.div
  layout
  initial={{ opacity: 0, scale: 0.96 }}
  animate={{ opacity: 1, scale: 1 }}
  exit={{ opacity: 0, scale: 0.96 }}
/>
```

Gunakan `AnimatePresence`.

---

# 45. Upload Progress

Tampilkan progress yang jelas.

```text
Mengunggah 2 dari 3 foto
████████████░░░ 78%
```

Jangan gunakan spinner saja untuk upload lama.

---

# 46. Location Page

Layout:

```text
[Gunakan Lokasi Saya]

┌────────────────────┐
│                    │
│        MAP         │
│                    │
└────────────────────┘

Alamat
[...................]

Patokan
[...................]
```

Marker bisa digeser.

---

# 47. Map Motion

Jangan menganimasikan map container terus.

Boleh animate:

- selected location card
- confirmation sheet
- marker detail panel

---

# 48. Description Page

Textarea besar.

Label:

```text
Deskripsi Kerusakan
```

Helper:

```text
Jelaskan kondisi fasilitas dan patokan agar petugas lebih mudah melakukan pemeriksaan.
```

Counter:

```text
120 / 500
```

---

# 49. Review Page

Section:

### Data Pelapor

Nama.

Nomor kontak masked sebagian jika perlu.

Email masked sebagian.

### Detail Laporan

Kategori.

Foto.

Lokasi.

Deskripsi.

Action:

```text
Ubah
```

per section.

---

# 50. Review Motion

Jika user menekan Ubah lalu kembali, gunakan layout transition ringan.

Jangan scroll user secara membingungkan.

---

# 51. Submit Button

Primary:

```text
Kirim Laporan
```

Loading:

```text
Mengirim Laporan...
```

Disable setelah click.

Gunakan:

```tsx
whileTap={{ scale: 0.98 }}
```

---

# 52. Success Page

Harus terasa penting.

Top:

success icon.

Title:

```text
Laporan Berhasil Dikirim
```

Subtitle:

```text
Simpan kode tracking berikut untuk memantau perkembangan laporan.
```

---

# 53. Tracking Ticket Card

Visual utama:

```text
┌───────────────────────────────────┐
│ KODE TRACKING                     │
│                                   │
│ SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z│
│                                   │
│ [Salin Kode]                      │
└───────────────────────────────────┘
```

Report Number terpisah:

```text
Nomor Laporan
LP-2026-000125
```

---

# 54. Success Animation

Gunakan animasi kecil.

Success icon:

```tsx
<motion.div
  initial={{ scale: 0.8, opacity: 0 }}
  animate={{ scale: 1, opacity: 1 }}
  transition={{
    type: "spring",
    stiffness: 350,
    damping: 22
  }}
/>
```

Tidak perlu confetti untuk portal pemerintah.

---

# 55. Copy Ticket Interaction

Setelah klik:

```text
Kode berhasil disalin
```

Gunakan toast.

Motion:

```tsx
initial={{ opacity: 0, y: 8 }}
animate={{ opacity: 1, y: 0 }}
exit={{ opacity: 0, y: 8 }}
```

---

# 56. Cek Laporan Page

Layout sederhana.

Title:

```text
Cek Status Laporan
```

Subtitle:

```text
Masukkan kode tracking yang Anda dapatkan setelah mengirim laporan.
```

Input.

Button:

```text
Cek Status
```

---

# 57. Tracking Input Card

Desktop max width:

560 sampai 640 px.

Center page.

Tambahkan contoh format tetapi jangan memasukkan ticket nyata.

---

# 58. Tracking Result Header

Setelah valid:

```text
← Cek Laporan Lain

LP-2026-000125
Jalan Berlubang

[SEDANG DITANGANI]
```

Metadata:

- dilaporkan
- instansi
- target
- terakhir diperbarui

---

# 59. Status Hero

Buat status card besar.

Contoh:

```text
Sedang Ditangani

Petugas sedang melakukan penanganan terhadap laporan ini.

Terakhir diperbarui:
11 September 2026, 09:20
```

---

# 60. Status Color Rule

Gunakan semantic tokens.

```text
Pending      = neutral / amber
Verified     = blue
Scheduled    = indigo
In Progress  = orange/blue
Review       = purple
Completed    = green
Rejected     = red
Overdue      = red/orange
```

Warna bukan satu-satunya indikator.

Tetap tampilkan icon + label.

---

# 61. Timeline Detail

Setiap item:

```text
● 11 Sep 2026, 09:20
  Sedang Ditangani

  Petugas sedang melakukan penanganan di lokasi.
```

Tidak menampilkan nama petugas jika tidak diperlukan.

---

# 62. Timeline Animation

Hanya entrance.

```tsx
initial={{ opacity: 0, y: 10 }}
whileInView={{ opacity: 1, y: 0 }}
```

`viewport.once = true`.

---

# 63. Result Documentation

Setelah selesai:

Before / After.

Desktop:

2 columns.

Mobile:

stack.

Label:

```text
Kondisi Awal
Hasil Penanganan
```

Bukan slider kompleks jika tidak diperlukan.

---

# 64. Confirmation Panel

Setelah selesai:

```text
Apakah masalah sudah terselesaikan?

[Sudah Selesai]
[Belum Selesai]
```

Gunakan dialog confirmation.

---

# 65. Admin Login

Admin, Petugas, Supervisor tetap memiliki login.

Public navbar tidak perlu menonjolkan login internal.

Link:

```text
Login Petugas
```

dapat berada di footer atau route khusus.

---

# 66. Internal Portal Visual

Admin/Petugas/Supervisor harus memiliki design system sama dengan public SIPFAS.

Namun layout lebih operasional.

Desktop:

```text
Sidebar
Topbar
Content
```

---

# 67. Sidebar

Items Admin:

- Dashboard
- Laporan Masuk
- Semua Laporan
- Peta Laporan
- Penugasan
- Laporan Terlambat
- Master Data
- Rekap
- Notifikasi

Active:

- background subtle
- icon
- label
- accent border jika perlu

---

# 68. Sidebar Motion

Collapse desktop:

```tsx
<motion.aside
  animate={{
    width: collapsed ? 80 : 260
  }}
/>
```

Gunakan `layout`.

Duration sekitar 0.2 sampai 0.25.

---

# 69. Dashboard Admin

Top:

```text
Dashboard
Ringkasan laporan fasilitas umum
```

Primary summary:

- Menunggu Verifikasi
- Sedang Ditangani
- Terlambat
- Menunggu Verifikasi Hasil

Secondary:

- total bulan ini
- selesai
- ditolak
- dialihkan

---

# 70. Dashboard Rule

Card yang membutuhkan tindakan ditempatkan paling atas.

Contoh:

```text
Menunggu Verifikasi  18
Terlambat             7
Verifikasi Hasil      5
```

Admin tidak perlu melihat 15 KPI sekaligus.

---

# 71. Table Laporan

Columns:

- Nomor
- Kategori
- Pelapor
- Lokasi
- Status
- Prioritas
- Waktu
- Action

Responsive:

desktop table.

Mobile internal:

card/list.

---

# 72. Table Row Interaction

Hover menggunakan CSS.

Tidak perlu Motion untuk setiap row pada table besar karena dapat menambah overhead.

Motion boleh untuk filter panel dan page transition.

---

# 73. Filter Drawer

Mobile/tablet:

gunakan drawer.

`AnimatePresence`.

Desktop:

filter inline/sidebar.

---

# 74. Detail Admin

Layout:

```text
Header Report

Left 2/3
- report
- photo
- location
- timeline

Right 1/3
- verification
- assignment
- SLA
- reporter contact
```

---

# 75. Reporter Contact Card

Admin-only.

```text
Data Pelapor

Nama
Akbar ...

WhatsApp / Telepon
08xx xxxx xxxx

Email
name@example.com

[Hubungi]
```

Jangan menampilkan card ini kepada Petugas secara default.

---

# 76. Admin Contact Actions

Action:

```text
Salin Nomor
Salin Email
```

Optional:

```text
Buka WhatsApp
```

Jika membuat deep-link WhatsApp:

- hanya dilakukan setelah Admin action
- bukan notification otomatis
- jangan menyertakan data sensitif berlebihan ke URL/message

---

# 77. Priority UI

Priority:

```text
Darurat
Tinggi
Sedang
Rendah
```

Jangan menggunakan warna saja.

Gunakan icon/label.

---

# 78. SLA UI

Card:

```text
Target Penyelesaian

12 Sep 2026
14:00 WIB

Sisa Waktu
18 jam
```

Overdue:

```text
Terlambat 6 jam
```

---

# 79. Petugas Dashboard

Mobile-first.

Top:

```text
Tugas Hari Ini
```

Quick filter:

- Baru
- Berjalan
- Prioritas Tinggi
- Terlambat

---

# 80. Petugas Task Card

```text
LP-2026-000125

Jalan Berlubang
Jl. Margonda

[TINGGI]

Target:
Hari ini, 16:00

[Lihat Tugas]
```

---

# 81. Petugas Task Detail

CTA sticky mobile:

```text
Mulai Pemeriksaan
```

Then:

```text
Mulai Penanganan
```

Then:

```text
Kirim Hasil
```

State machine menentukan CTA.

---

# 82. Supervisor Dashboard

Fokus:

- Darurat
- Overdue
- Eskalasi
- Menunggu Verifikasi Hasil
- Dibuka Kembali

Tidak perlu mengikuti persis dashboard Admin.

---

# 83. Supervisor Verification UI

Compare:

```text
Kondisi Awal | Hasil Penanganan
```

Actions:

```text
[Setujui Hasil]
[Minta Perbaikan]
```

Minta Perbaikan menggunakan modal reason.

---

# 84. Modal Animation

Gunakan:

```tsx
<AnimatePresence>
  {open && (
    <>
      <motion.div
        className="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
      >
        ...
      </motion.div>
    </>
  )}
</AnimatePresence>
```

---

# 85. Toast Animation

Toast tidak boleh muncul terlalu lama.

Success:

3 sampai 4 detik.

Critical error:

dapat tetap sampai user dismiss.

---

# 86. Route Transition

Jangan membuat page transition berat untuk setiap route.

Jika digunakan:

```text
opacity 0 → 1
y 6 → 0
150-200 ms
```

Hanya content area.

Navbar tidak perlu remount.

---

# 87. Scroll Progress

Tidak diperlukan untuk normal pages.

Boleh digunakan pada long public landing page sebagai subtle top progress line, tetapi bukan requirement.

---

# 88. Motion Performance Rules

Gunakan transform dan opacity untuk animasi utama.

Prefer:

- x
- y
- scale
- opacity

Hindari terlalu sering menganimasikan:

- width pada banyak item
- height besar terus-menerus
- box-shadow kompleks
- blur besar
- background filter

Layout animation digunakan seperlunya.

---

# 89. Reduced Motion

Wajib memperhatikan user preference.

Contoh:

```tsx
import { useReducedMotion } from "motion/react"

function Hero() {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={
        reduceMotion
          ? false
          : { opacity: 0, y: 16 }
      }
      animate={{
        opacity: 1,
        y: 0
      }}
    />
  )
}
```

Jika reduced motion:

- hilangkan floating animation
- hilangkan parallax
- minimalkan slide
- gunakan opacity atau no animation

---

# 90. Motion Design Tokens

Buat motion configuration terpusat.

```ts
export const motionTokens = {
  duration: {
    fast: 0.14,
    normal: 0.22,
    slow: 0.4
  },

  ease: {
    standard: [0.22, 1, 0.36, 1]
  }
}
```

---

# 91. Shared Motion Variants

File:

```text
src/lib/motion/variants.ts
```

Contoh:

```ts
export const fadeUp = {
  hidden: {
    opacity: 0,
    y: 16
  },

  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: [0.22, 1, 0.36, 1]
    }
  }
}
```

---

# 92. Stagger Variant

```ts
export const staggerContainer = {
  hidden: {},

  visible: {
    transition: {
      staggerChildren: 0.07
    }
  }
}
```

Gunakan untuk:

- hero
- cara kerja
- category cards

Jangan gunakan pada table ratusan baris.

---

# 93. Button Motion Component

Shared component.

```tsx
import { motion } from "motion/react"

export function MotionButton(props) {
  return (
    <motion.button
      whileHover={{
        y: -1
      }}
      whileTap={{
        scale: 0.98
      }}
      transition={{
        duration: 0.15
      }}
      {...props}
    />
  )
}
```

Pastikan disabled state tidak dianimasikan.

---

# 94. Accessibility

Target:

WCAG 2.2 AA.

Wajib:

- semantic HTML
- keyboard navigation
- visible focus
- labels
- aria only when needed
- sufficient contrast
- non-color status indicators
- reduced motion

---

# 95. Color System

Jangan mengunci warna hanya berdasarkan screenshot referensi.

Gunakan token.

Example direction:

```css
:root {
  --color-primary-50: ...;
  --color-primary-100: ...;
  --color-primary-500: ...;
  --color-primary-600: ...;
  --color-primary-700: ...;

  --color-neutral-0: ...;
  --color-neutral-50: ...;
  --color-neutral-100: ...;
  --color-neutral-700: ...;
  --color-neutral-900: ...;

  --color-success: ...;
  --color-warning: ...;
  --color-danger: ...;
  --color-info: ...;
}
```

Final primary color mengikuti identitas pemerintah/SIPFAS yang disetujui.

---

# 96. Visual Recommendation

Arah yang disarankan:

Primary:

government green atau civic blue.

Secondary:

warna aksen yang lebih muda.

Background:

off-white.

Surface:

white.

Text:

near-black.

Border:

neutral light.

Jangan gunakan pure black untuk semua text.

---

# 97. Border Radius

Government portal modern:

```text
Small  8 px
Medium 12 px
Large  16 px
XL     20-24 px
```

Jangan membuat semua card radius 32+.

---

# 98. Shadow

Gunakan shadow halus.

Default:

```text
0 1px 3px rgba(...)
```

Elevated:

```text
0 10px 30px rgba(... low opacity)
```

Jangan black shadow keras.

---

# 99. Container

Max width:

```text
1200-1280 px
```

Public page:

horizontal padding:

- mobile 16
- tablet 24
- desktop 32

---

# 100. Section Spacing

Desktop:

80 sampai 112 px.

Mobile:

56 sampai 72 px.

Jangan section terlalu rapat.

---

# 101. Typography

Gunakan sans-serif modern dan mudah dibaca.

Contoh:

- Inter
- Plus Jakarta Sans
- Geist
- system sans

Gunakan maksimal 1 family utama.

---

# 102. Type Scale

Desktop:

```text
Display  52-64
H1       44-52
H2       32-40
H3       24-28
Body     16
Small    14
Caption  12
```

Mobile:

```text
H1 36-42
H2 28-32
H3 22-24
Body 16
```

Jangan menggunakan body text 12 px.

---

# 103. Icon

Gunakan icon library konsisten.

Contoh:

Lucide.

Icon:

- Report
- Search
- MapPin
- Camera
- Clock
- Check
- AlertTriangle
- Building
- Phone
- Mail

Jangan campur berbagai gaya icon.

---

# 104. Illustration

Visual dapat menggunakan:

- simple city line illustration
- civic infrastructure
- road
- lamp
- park
- map abstraction

Jangan menggunakan illustration AI-style yang terlalu kartun jika tidak sesuai identitas pemerintah.

---

# 105. Responsive Breakpoints

Contoh:

```text
sm  640
md  768
lg  1024
xl  1280
```

Gunakan berdasarkan kebutuhan layout.

Jangan mendesain hanya untuk device tertentu.

---

# 106. Mobile Navigation

Sticky bottom CTA tidak perlu pada landing page.

Pada form:

boleh:

```text
[Kembali]                [Lanjut]
```

sticky bottom.

Pastikan tidak menutup keyboard/input.

---

# 107. Mobile Hero

Urutan:

```text
Badge
Heading
Description
CTA
Visual
```

CTA full width atau 2 button stack.

---

# 108. Mobile Category

Grid 2 columns.

Jika label panjang:

1 column/card horizontal.

Jangan mengecilkan text terlalu kecil.

---

# 109. Form Autosave

Boleh menyimpan draft sementara di client.

Tetapi:

- jangan menyimpan raw tracking ticket
- jangan menyimpan data pribadi lebih lama dari diperlukan
- clear setelah submit

---

# 110. Skeleton Loading

Gunakan skeleton:

- dashboard
- tracking timeline
- report list

Motion shimmer tidak wajib.

Jika shimmer:

ringan.

---

# 111. Empty State

Contoh Admin:

```text
Belum ada laporan yang menunggu verifikasi.
```

Petugas:

```text
Tidak ada tugas baru saat ini.
```

Jangan gunakan ilustrasi besar jika tidak perlu.

---

# 112. Error State

Public:

```text
Layanan sedang mengalami kendala.
Silakan coba beberapa saat lagi.
```

Tracking invalid:

```text
Kode tracking tidak ditemukan atau tidak valid.
```

Tidak expose technical error.

---

# 113. 404

Desain tetap mengikuti SIPFAS.

Copy:

```text
Halaman tidak ditemukan.
```

CTA:

```text
Kembali ke Beranda
```

---

# 114. Dark Mode

Tidak wajib untuk MVP.

Portal layanan publik lebih baik memprioritaskan:

- light mode
- high contrast
- readability

Jika dark mode dibuat:

semua token harus diuji.

---

# 115. Public Home Wireframe

```text
┌──────────────────────────────────────────────┐
│ Utility Bar                                  │
├──────────────────────────────────────────────┤
│ Logo SIPFAS     Nav        Buat | Cek        │
├──────────────────────────────────────────────┤
│                                              │
│ Laporkan Fasilitas      [Tracking Preview]   │
│ Umum yang Perlu                              │
│ Ditangani                                     │
│                                              │
│ [Buat Laporan] [Cek Laporan]                 │
│                                              │
├──────────────────────────────────────────────┤
│ QUICK ACTION                                 │
│ [Buat Laporan]      [Cek Laporan]            │
├──────────────────────────────────────────────┤
│ CARA KERJA                                   │
│ 01       02       03       04                │
├──────────────────────────────────────────────┤
│ KATEGORI                                     │
│ [ ] [ ] [ ] [ ]                              │
│ [ ] [ ] [ ] [ ]                              │
├──────────────────────────────────────────────┤
│ TRACKING TRANSPARENCY                        │
│ [Timeline Preview] [Explanation]             │
├──────────────────────────────────────────────┤
│ MAP / PUBLIC INFO                            │
├──────────────────────────────────────────────┤
│ FAQ                                          │
├──────────────────────────────────────────────┤
│ GOVERNMENT INFO                              │
├──────────────────────────────────────────────┤
│ FOOTER                                       │
└──────────────────────────────────────────────┘
```

---

# 116. Report Form Wireframe

```text
┌─────────────────────────────────────────┐
│ Logo SIPFAS                             │
├─────────────────────────────────────────┤
│ Langkah 1 dari 6                        │
│ Data Diri Pelapor                       │
│ ━━━━━░░░░░░░░                           │
│                                         │
│ Nama Lengkap                            │
│ [.....................................] │
│                                         │
│ Nomor Telepon / WhatsApp                │
│ [.....................................] │
│                                         │
│ Email                                   │
│ [.....................................] │
│                                         │
│ [ ] Persetujuan penggunaan data         │
│                                         │
│                  [Lanjut ke Kategori]   │
└─────────────────────────────────────────┘
```

---

# 117. Tracking Wireframe

```text
┌─────────────────────────────────────────┐
│ SIPFAS                                  │
├─────────────────────────────────────────┤
│ Cek Status Laporan                      │
│                                         │
│ Masukkan kode tracking                  │
│ [SPF-_______________________________]   │
│                                         │
│ [Cek Status]                            │
└─────────────────────────────────────────┘
```

Result:

```text
┌─────────────────────────────────────────┐
│ LP-2026-000125                          │
│ Jalan Berlubang                         │
│                                         │
│ [SEDANG DITANGANI]                      │
├─────────────────────────────────────────┤
│ Timeline                                │
│                                         │
│ ● Laporan diterima                      │
│ │                                       │
│ ● Diverifikasi                          │
│ │                                       │
│ ● Petugas ditugaskan                    │
│ │                                       │
│ ● Sedang ditangani                      │
│                                         │
├─────────────────────────────────────────┤
│ Detail Laporan                          │
├─────────────────────────────────────────┤
│ Dokumentasi Hasil                       │
└─────────────────────────────────────────┘
```

---

# 118. Motion Usage Matrix

| Komponen | Motion | Jenis |
|---|---|---|
| Hero text | Ya | Fade + small Y |
| Hero card | Ya | Entrance + subtle float |
| Navbar menu mobile | Ya | AnimatePresence |
| Quick action | Ya | Hover/tap |
| Cara Kerja | Ya | whileInView + stagger |
| Category card | Ya | Hover/tap |
| FAQ | Ya | AnimatePresence |
| Form step | Ya | Step transition |
| Photo preview | Ya | Layout + presence |
| Map | Minimal | Panel only |
| Tracking timeline | Ya | Entrance/layout |
| Modal | Ya | Presence |
| Toast | Ya | Presence |
| Large table rows | Tidak | CSS only |
| Footer | Tidak wajib | Static |
| Input focus | Tidak perlu | CSS |
| Loading spinner | CSS | Simple |

---

# 119. Motion Restrictions

Jangan gunakan:

- parallax kuat
- infinite marquee
- animated cursor
- magnetic button
- large page rotation
- text scrambling
- typewriter hero
- particles terus-menerus
- background moving gradient
- excessive spring

Alasan:

SIPFAS adalah layanan publik.

Animasi harus membantu hierarchy dan feedback.

---

# 120. Motion Package Strategy

Install:

```bash
npm install motion
```

Import hanya fitur yang diperlukan.

```tsx
import {
  motion,
  AnimatePresence,
  useReducedMotion
} from "motion/react"
```

Jika bundle mulai besar, evaluasi LazyMotion sesuai dokumentasi Motion.

---

# 121. Motion Component Rule

Tidak semua div menjadi `motion.div`.

Gunakan Motion jika:

- enter/exit
- gesture
- layout change
- scroll reveal

Jika hanya:

- background hover
- text color
- border color

gunakan CSS transition.

---

# 122. Example Reveal Component

```tsx
"use client"

import {
  motion,
  useReducedMotion
} from "motion/react"

type RevealProps = {
  children: React.ReactNode
}

export function Reveal({
  children
}: RevealProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={
        reduceMotion
          ? false
          : {
              opacity: 0,
              y: 16
            }
      }
      whileInView={{
        opacity: 1,
        y: 0
      }}
      viewport={{
        once: true,
        amount: 0.25
      }}
      transition={{
        duration: 0.35
      }}
    >
      {children}
    </motion.div>
  )
}
```

---

# 123. Example Animated CTA

```tsx
"use client"

import { motion } from "motion/react"

export function ReportCTA() {
  return (
    <motion.a
      href="/lapor"
      whileHover={{
        y: -2
      }}
      whileTap={{
        scale: 0.98
      }}
      transition={{
        type: "spring",
        stiffness: 400,
        damping: 28
      }}
    >
      Buat Laporan
    </motion.a>
  )
}
```

---

# 124. Example Step Animation

```tsx
"use client"

import {
  AnimatePresence,
  motion
} from "motion/react"

export function FormStep({
  step,
  direction,
  children
}) {
  return (
    <AnimatePresence mode="wait">
      <motion.section
        key={step}
        initial={{
          opacity: 0,
          x: direction > 0 ? 18 : -18
        }}
        animate={{
          opacity: 1,
          x: 0
        }}
        exit={{
          opacity: 0,
          x: direction > 0 ? -18 : 18
        }}
        transition={{
          duration: 0.18
        }}
      >
        {children}
      </motion.section>
    </AnimatePresence>
  )
}
```

---

# 125. Example Timeline Item

```tsx
<motion.li
  layout
  initial={{
    opacity: 0,
    y: 8
  }}
  animate={{
    opacity: 1,
    y: 0
  }}
  transition={{
    duration: 0.2
  }}
>
  ...
</motion.li>
```

---

# 126. Performance Budget

Target public landing:

- lazy load map
- lazy load images
- avoid autoplay video
- avoid large Lottie
- optimize government logo/image
- minimize client components

Motion should not make entire page client-rendered.

Use client components only where animation/interactivity is needed.

---

# 127. Next.js Component Boundary Recommendation

Server components:

- static government info
- FAQ data
- category data
- footer
- public copy

Client components:

- animated hero
- menu mobile
- FAQ accordion
- report stepper
- upload
- map interaction
- tracking interaction

---

# 128. Animation and Security

Motion tidak boleh memengaruhi authorization.

Contoh:

Button Admin boleh di-hide menggunakan animation.

Tetapi backend tetap memeriksa role.

UI state bukan security control.

---

# 129. Animation and Form Integrity

Saat form step keluar dengan `AnimatePresence`:

jangan kehilangan state.

State disimpan di:

- parent form state
- form library
- controlled state

Bukan di component step yang hilang.

---

# 130. Animation and Accessibility

Focus setelah step berubah:

pindahkan focus ke heading step.

Contoh:

```text
Langkah 3 dari 6
Foto Kondisi
```

Screen reader harus mendapat konteks perubahan.

---

# 131. Responsive Design Acceptance Criteria

### AC-DESIGN-001

Landing page terlihat resmi dan konsisten dengan portal layanan pemerintah.

### AC-DESIGN-002

Landing page tidak menyalin Portal Depok secara pixel-perfect.

### AC-DESIGN-003

CTA Buat Laporan dan Cek Laporan terlihat jelas pada viewport pertama.

### AC-DESIGN-004

Mobile navigation dapat digunakan tanpa hover.

### AC-DESIGN-005

Form laporan dapat digunakan pada layar minimum 320 px.

### AC-DESIGN-006

Admin dashboard usable pada tablet.

### AC-DESIGN-007

Status tidak hanya dibedakan berdasarkan warna.

### AC-DESIGN-008

Motion tidak menghalangi interaksi.

### AC-DESIGN-009

Reduced motion preference dihormati.

### AC-DESIGN-010

Public page tidak menampilkan PII pelapor.

---

# 132. Motion Acceptance Criteria

### AC-MOTION-001

Motion package diimport dari:

```text
motion/react
```

### AC-MOTION-002

Animasi utama menggunakan transform dan opacity.

### AC-MOTION-003

Animasi infinite hanya digunakan maksimal pada elemen dekoratif yang benar-benar diperlukan.

### AC-MOTION-004

Form step menggunakan transition maksimum sekitar 200-250 ms.

### AC-MOTION-005

Scroll reveal hanya berjalan sekali secara default.

### AC-MOTION-006

Table besar tidak menganimasikan setiap row.

### AC-MOTION-007

`useReducedMotion` digunakan untuk efek yang memiliki gerakan berarti.

### AC-MOTION-008

Animasi tidak mengubah business state.

---

# 133. Design Do

Lakukan:

- government-grade visual
- whitespace
- hierarchy jelas
- CTA jelas
- content-driven layout
- animation kecil
- icon konsisten
- copy sederhana
- status mudah dibaca
- responsive
- accessible

---

# 134. Design Don't

Jangan:

- duplicate layout Depok secara literal
- gradient berlebihan
- glass card di semua tempat
- animated text terus
- 3D transform
- scroll hijacking
- horizontal scroll landing page
- autoplay background video
- fake statistics
- emoji berlebihan
- AI-looking illustration
- giant dashboard card collection
- excessive border radius

---

# 135. Recommended Public Homepage Final Structure

```text
1. Government Utility Bar
2. Main Navbar
3. Hero SIPFAS
4. Quick Actions
5. Cara Kerja
6. Kategori Fasilitas
7. Tracking Transparency
8. Public Statistics optional
9. Map optional
10. FAQ
11. Government Information
12. Footer
```

---

# 136. Recommended Report Flow Final Structure

```text
Buat Laporan
↓
Data Diri
↓
Kategori
↓
Foto
↓
Lokasi
↓
Deskripsi
↓
Review
↓
Submit
↓
Success
↓
Tracking Ticket
```

---

# 137. Recommended Tracking Flow Final Structure

```text
Landing Page
↓
Cek Laporan
↓
Tracking Ticket Input
↓
Verify
↓
Status Overview
↓
Timeline
↓
Report Detail
↓
Work Documentation
↓
Follow-Up / Confirmation / Rating
```

---

# 138. Recommended Internal Portal Structure

```text
Admin / Officer / Supervisor Login
↓
Role Dashboard
↓
Operational Navigation
↓
Report / Task Lists
↓
Detail
↓
Role Action
↓
Timeline / Audit
```

---

# 139. Implementation Priority

## P0

- design tokens
- navbar
- landing hero
- Buat Laporan CTA
- Cek Laporan CTA
- report form
- tracking page
- responsive
- reduced motion
- internal login

## P1

- category animation
- FAQ
- quick action
- tracking timeline animation
- internal dashboard
- filter drawer
- modal animation

## P2

- public map
- public statistics
- advanced scroll effects
- richer illustration

---

# 140. Suggested Folder Structure

```text
src/
├── app/
│   ├── (public)/
│   │   ├── page.tsx
│   │   ├── lapor/
│   │   └── cek-laporan/
│   │
│   ├── admin/
│   ├── officer/
│   └── supervisor/
│
├── components/
│   ├── layout/
│   ├── public/
│   ├── report/
│   ├── tracking/
│   ├── dashboard/
│   ├── forms/
│   └── ui/
│
├── lib/
│   ├── motion/
│   │   ├── variants.ts
│   │   └── transitions.ts
│   └── design/
│       └── tokens.ts
│
└── styles/
    └── globals.css
```

---

# 141. Codex Implementation Notes

Codex harus:

1. Membaca FR, NFR, Security, Public Reporting, OOP Architecture, dan dokumen ini sebelum membuat UI.
2. Menggunakan React.js + Next.js + TypeScript untuk frontend.
3. Menggunakan Node.js + NestJS + TypeScript untuk backend.
4. Menggunakan PostgreSQL + Prisma pada persistence layer.
5. Memuat dan menggunakan skill `ui-ux-pro-max` untuk pekerjaan UI/UX.
6. Menjalankan design-system analysis sebelum membuat layout utama.
7. Menjalankan UI/UX review setelah implementasi.
8. Tidak menyalin source code Portal Depok.
9. Tidak mengambil aset/logo dari Portal Depok tanpa izin.
10. Menggunakan Portal Depok hanya sebagai inspirasi struktur portal pemerintah.
11. Memprioritaskan Buat Laporan dan Cek Laporan.
12. Menghindari repeated-card layout, generic bento, gradient berlebihan, glassmorphism default, giant rounded cards, dan dekorasi AI generik.
13. Membuat komposisi section berdasarkan fungsi konten.
14. Menggunakan Motion dengan hemat.
15. Menggunakan CSS transition untuk interaction sederhana.
16. Menghormati reduced motion.
17. Menjaga form state ketika animated step berubah.
18. Tidak membuat copy placeholder bergaya AI.
19. Tidak menggunakan dummy statistics pada production.
20. Menjaga UI publik bebas PII.
21. Menjaga design system shared antara public dan internal portal.
22. Mempertahankan Tracking Route Motif sebagai signature visual SIPFAS.
23. Menempatkan business rule pada Node.js backend, bukan pada React component.
24. Menganggap halaman belum selesai jika hasil masih terlihat seperti template AI generik.
25. Menjalankan lint, typecheck, test, accessibility review, responsive review, dan UI/UX review sebelum menyelesaikan pekerjaan.

---

# 142. Sources

Visual/information architecture inspiration:

- Portal Resmi Pemerintah Kota Depok
  https://www.depok.go.id/

Animation implementation reference:

- Motion
  https://motion.dev/

- Motion for React documentation
  https://motion.dev/docs/react

Pada saat dokumen ini dibuat, dokumentasi Motion menggunakan package `motion` dan import React dari `motion/react`.

---

# 143. Final Design Statement

SIPFAS harus terlihat seperti evolusi portal layanan pemerintah yang lebih fokus dan mudah digunakan.

Portal publik mempertahankan kesan formal serta kepercayaan dari website pemerintahan, tetapi mengurangi kepadatan informasi dan menempatkan dua layanan utama sebagai fokus:

```text
Buat Laporan
Cek Laporan
```

Motion digunakan untuk memberikan respons visual, transisi, hierarchy, dan rasa aplikasi modern tanpa mengurangi keseriusan layanan publik.

Target akhirnya:

```text
Resmi seperti portal pemerintah.
Sederhana seperti layanan digital modern.
Dinamis tanpa terasa ramai.
Cepat dan mudah digunakan masyarakat.
```
