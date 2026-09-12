# Accessibility and Responsive SIPFAS

## Target
Flow kritis menargetkan WCAG 2.2 AA.

## Prioritas Mobile
Masyarakat:
- login
- buat laporan
- upload foto
- lokasi
- laporan saya
- detail
- konfirmasi

Petugas:
- dashboard tugas
- detail tugas
- map
- upload hasil

## Prioritas Desktop
Admin dan Supervisor:
- table
- dashboard
- map
- verification
- analytics
- export

## Form
Setiap input memiliki label.

Required state tidak hanya memakai warna.

Error harus:
- dekat field
- terbaca screen reader
- menjelaskan perbaikan

## Keyboard
Semua fungsi desktop penting dapat digunakan keyboard.

Modal:
- focus trap
- Escape jika aman
- focus kembali ke trigger setelah ditutup

## Color
Kontras memenuhi target AA.

Status memakai:
- text
- icon
- color

## Touch Target
Target minimum:
44 x 44 px.

## Image
Foto dokumentasi harus memiliki alt/label yang menjelaskan konteks seperti:
`Foto kondisi sebelum perbaikan`.

## Map
Map tidak boleh menjadi satu-satunya cara memahami lokasi.

Tampilkan:
- alamat
- koordinat ringkas jika dibutuhkan
- patokan

## Zoom
UI harus tetap dapat dipakai pada zoom 200%.

## Responsive Layout
Mobile:
single column.

Tablet:
dua kolom jika informasi cocok.

Desktop:
sidebar + content.

## Table Mobile
Gunakan:
- controlled horizontal scroll
- atau card representation

Jangan mengecilkan font berlebihan agar table muat.

## Test
- keyboard only
- screen reader smoke test
- 200% zoom
- contrast checker
- mobile viewport
- landscape phone
