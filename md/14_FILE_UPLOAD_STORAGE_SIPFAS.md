# File Upload and Storage SIPFAS

## Scope
SIPFAS menerima foto laporan dan foto pekerjaan. Upload dianggap attack surface penting.

## Format
Default:
- JPG
- JPEG
- PNG
- WEBP

Jangan izinkan SVG pada flow laporan.

## Limit
Laporan awal:
- minimum 1 foto
- maksimum 5 foto
- maksimum 5 MB per file

Work result:
- before opsional
- progress opsional
- after minimum 1

## Validation
Periksa:
- extension allow-list
- MIME
- magic bytes
- image decode
- ukuran file
- jumlah file
- dimensi masuk akal

Jangan percaya Content-Type dari client.

## Filename
Generate key sendiri.

Contoh:
`reports/{reportId}/initial/{uuid}.webp`

Jangan gunakan filename user sebagai path.

## Processing
Jika tersedia:
1. decode
2. strip EXIF
3. re-encode
4. generate thumbnail
5. simpan

Batasi CPU dan memory.

## Storage
Development:
private local storage boleh.

Production:
private object storage.

Upload tidak boleh berada pada executable webroot.

## Access
Gunakan:
- authenticated proxy
- atau signed URL pendek

Jangan membuat bucket private menjadi public.

## Authorization
Sebelum memberikan file:
1. authenticate
2. resolve report
3. check permission
4. generate access

## Malware
Jika infrastructure mendukung:
- scan file
- quarantine
- publish reference setelah lolos

## Failure
Jika upload gagal:
- retry tersedia
- report final tidak boleh menyimpan referensi foto rusak
- orphan upload dibersihkan scheduled job

## Metadata
Simpan:
- storage key
- thumbnail key
- MIME
- size
- photo type
- uploader
- created_at

## Security test
Uji:
- executable rename jpg
- fake MIME
- SVG
- double extension
- oversized file
- corrupted image
- traversal filename
- empty file
