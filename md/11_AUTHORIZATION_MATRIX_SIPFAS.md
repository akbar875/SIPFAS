# Authorization Matrix SIPFAS

## Prinsip
Role dan ownership harus diverifikasi di server. Hidden button bukan security control.

## Matrix

| Aksi | Masyarakat | Admin | Petugas | Supervisor |
|---|---|---|---|---|
| Registrasi publik | Ya | Tidak | Tidak | Tidak |
| Membuat laporan | Ya | Tidak | Tidak | Tidak |
| Melihat laporan milik sendiri | Ya | Sesuai scope | Tidak | Sesuai scope |
| Melihat laporan operasional | Tidak | Ya | Tugas sendiri | Ya |
| Verifikasi laporan awal | Tidak | Ya | Tidak | Opsional kebijakan |
| Menolak laporan | Tidak | Ya | Tidak | Opsional kebijakan |
| Menentukan instansi | Tidak | Ya | Tidak | Saat eskalasi |
| Menentukan prioritas | Tidak | Ya | Tidak | Ya |
| Assign petugas | Tidak | Ya | Tidak | Ya saat eskalasi |
| Mulai pemeriksaan | Tidak | Tidak | Ya | Tidak |
| Mulai perbaikan | Tidak | Tidak | Ya | Tidak |
| Upload hasil kerja | Tidak | Tidak | Ya | Tidak |
| Menetapkan selesai | Tidak | Tidak | Tidak | Ya melalui verifikasi |
| Reopen | Tidak | Tidak | Tidak | Ya |
| Follow-up | Pemilik | Tidak | Tidak | Tidak |
| Rating | Pemilik | Tidak | Tidak | Tidak |
| Export | Tidak | Ya | Tidak | Ya |

## Ownership Masyarakat
Akses report jika:
`report.citizen_id === session.user.id`

Jangan menerima citizenId dari client sebagai sumber ownership.

## Petugas
Akses jika assignment aktif menunjuk:
- officer_id miliknya
- atau tim dalam scope miliknya

## Admin scope
Admin dapat dibedakan:
- pusat
- dinas
- bidang

Scope disimpan sebagai data atau permission, bukan if hardcoded tersebar.

## Supervisor
Supervisor dapat:
- melihat report dalam scope
- override priority
- reassign
- verify result
- reopen

Override wajib diaudit.

## Policy function
Implementasikan:
- canReadReport
- canVerifyReport
- canAssignReport
- canWorkOnReport
- canVerifyResult
- canReopenReport
- canExportReport

## Tampering
Jangan percaya:
- role di request body
- userId di hidden input
- localStorage role
- query parameter admin=true

Role berasal dari server session.

## Test wajib
- Citizen A membuka report Citizen B
- Officer A membuka tugas Officer B
- Citizen memanggil API Admin
- Officer mencoba approve hasil
- Admin di luar scope membaca report
- Supervisor di luar scope melakukan reopen
