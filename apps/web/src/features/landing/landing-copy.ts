import {
  landingFeaturedCategories,
} from './featured-categories';

export type LandingLanguage = 'id' | 'en';

// Keep the existing landing tuple shape while sourcing its six entries from
// the
// centralized report category definitions.
export const publicCategories = landingFeaturedCategories.map(
  (option) =>
    [
      option.id,
      option.labelId,
      `categories/${option.image}`,
      option.labelEn,
    ] as const,
);

export const landingCopy = {
  id: {
    header: {
      tagline: 'Sistem Pengaduan Fasilitas Umum',
      howItWorks: 'Cara kerja',
      categories: 'Kategori laporan',
      guide: 'Panduan singkat',
      track: 'Cek laporan',
      report: 'Buat laporan',
      language: 'Bahasa',
    },
    hero: {
      eyebrow: 'LAYANAN PUBLIK KOTA DEPOK',
      titleLine1: 'Fasilitas umum baik,',
      titleLine2: 'kota terasa',
      accessibleTitle: 'Fasilitas umum baik, kota terasa lebih dekat.',
      phrases: [
        'lebih nyaman.',
        'lebih aman.',
        'lebih tertata.',
        'lebih terawat.',
        'lebih dekat.',
      ],
      description:
        'Laporkan kerusakan fasilitas umum dengan foto, lokasi, dan ' +
        'informasi yang jelas. Pantau perkembangan laporan menggunakan ' +
        'kode tracking.',
      note: 'Gratis, transparan, dan dapat dipantau dengan kode tracking.',
      locationTitle: 'Depok dalam pantauan',
      locationDescription: 'Lihat laporan yang sedang ditangani',
    },
    welcome: {
      eyebrow: 'UNTUK WARGA DEPOK',
      title: 'Mulai dari sekitar kita.',
      body:
        'Laporan yang jelas membantu petugas menemukan masalah, ' +
        'menentukan prioritas, dan memberi kabar sampai pekerjaan ' +
        'selesai.',
      action: 'Lihat progres laporan',
    },
    process: {
      eyebrow: 'CARA KERJA',
      title: 'Dari laporan menjadi perbaikan.',
      body:
        (
          "Empat langkah sederhana untuk membantu pemerintah menjaga " +
          "fasilitas umum."
        ),
      items: [
        [
          '01',
          'Isi laporan',
          'Pilih kategori, tambahkan foto, lokasi, dan keterangan singkat.',
        ],
        [
          '02',
          'Kirim laporan',
          'Periksa kembali data lalu kirim laporan tanpa membuat akun.',
        ],
        [
          '03',
          'Simpan kode tracking',
          'Sistem memberikan kode unik setelah laporan berhasil diterima.',
        ],
        [
          '04',
          'Pantau penanganan',
          'Gunakan kode tracking untuk melihat progres sampai selesai.',
        ],
      ],
    },
    categories: {
      eyebrow: 'YANG BISA DILAPORKAN',
      title: 'Fasilitas di sekitar kita.',
      action: 'Lihat semua kategori',
    },
    tracking: {
      eyebrow: 'TRANSPARANSI PENANGANAN',
      title: 'Pantau laporan seperti melacak paket.',
      body:
        'Setiap laporan mendapat kode tracking unik. Gunakan kode ' +
        'tersebut untuk melihat status, timeline, instansi yang ' +
        'menangani, dan hasil pekerjaan.',
      action: 'Cek laporan',
      status: 'Sedang ditangani',
      reportNumber: 'LP-2026-000125',
      steps: [
        ['Laporan diterima', '10 Sep 2026, 10.52'],
        [
          'Laporan diverifikasi',
          'Kategori dan lokasi telah diperiksa.',
        ],
        ['Sedang ditangani', 'Petugas sedang bekerja di lokasi.'],
        ['Selesai', 'Menunggu hasil penanganan.'],
      ],
    },
    printReport: {
      eyebrow: 'ARSIP & AKUNTABILITAS',
      title: 'Belum ditindaklanjuti? Cetak riwayat laporannya.',
      body:
        'Halaman progres dapat dicetak sebagai dokumentasi yang ' +
        'merangkum status, riwayat penanganan, instansi terkait, dan ' +
        'bukti foto. Simpan arsip ini ketika laporan diabaikan atau ' +
        'pembetulan belum dikerjakan.',
      action: 'Buka laporan untuk dicetak',
      documentLabel: 'RINGKASAN LAPORAN PUBLIK',
      documentStatus: 'Siap dicetak',
      items: [
        [
          '01',
          'Buka laporan',
          'Masukkan kode tracking untuk membuka detail laporan.',
        ],
        [
          '02',
          'Periksa riwayat',
          'Pastikan status, timeline, dan bukti penanganan sudah sesuai.',
        ],
        [
          '03',
          'Cetak ringkasan',
          'Gunakan tombol cetak pada detail laporan untuk menyimpan arsip.',
        ],
      ],
    },
    guide: {
      eyebrow: 'PANDUAN SINGKAT',
      title: 'Agar laporan lebih mudah ditindaklanjuti.',
      description:
        'Informasi yang jelas membantu proses verifikasi dan memudahkan ' +
        'petugas menemukan kondisi yang dilaporkan.',
      items: [
        {
          number: '01',
          key: 'photo',
          title: 'Gunakan foto yang jelas',
          description:
            'Ambil foto dari jarak yang cukup dan pastikan kerusakan ' +
            'terlihat jelas. Hindari foto terlalu gelap, buram, atau ' +
            'tertutup objek lain.',
          hint: 'Maksimal 5 foto, masing-masing hingga 5 MB.',
        },
        {
          number: '02',
          key: 'location',
          title: 'Tentukan titik lokasi dengan tepat',
          description:
            'Gunakan lokasi perangkat atau pilih titik langsung pada peta. ' +
            'Periksa kembali marker agar sesuai dengan lokasi fasilitas yang ' +
            'dilaporkan.',
          hint: 'Tambahkan alamat lengkap dan patokan yang mudah ditemukan.',
        },
        {
          number: '03',
          key: 'condition',
          title: 'Jelaskan kondisi secara spesifik',
          description:
            'Tuliskan kondisi yang terlihat, bagian yang rusak, serta ' +
            'dampaknya bagi pengguna fasilitas. Gunakan informasi yang ' +
            'singkat tetapi cukup untuk dipahami.',
          hint:
            (
              "Contoh: lubang sekitar 50 cm berada di lajur kiri dan " +
              "mengganggu kendaraan."
            ),
        },
        {
          number: '04',
          key: 'tracking',
          title: 'Pantau perkembangan laporan',
          description:
            'Setelah laporan dikirim, simpan kode tracking yang diberikan. ' +
            'Gunakan kode tersebut untuk melihat status, perkembangan ' +
            'penanganan, dan hasil akhir laporan.',
          hint:
            'Kode tracking bersifat pribadi. Simpan di tempat yang aman.',
        },
      ],
    },
    feedback: {
      eyebrow: 'PENILAIAN MASYARAKAT',
      title: 'Apa kata pelapor setelah fasilitas diperbaiki.',
      body:
        'Penilaian berasal dari laporan SIPFAS yang telah selesai ditangani.',
    },
    cta: {
      eyebrow: 'ADA YANG PERLU DIPERBAIKI?',
      title:
        (
          "Satu laporan yang jelas membantu pekerjaan sampai ke tempat " +
          "yang tepat."
        ),
      action: 'Mulai membuat laporan',
    },
    footer: {
      city: 'Kota Depok',
      body: 'Pelayanan publik yang terbuka dan dapat dipantau.',
      login: 'Login petugas',
      privacy: 'Privasi data',
      privacyAlert:
        'Kebijakan privasi tersedia melalui kanal layanan resmi SIPFAS.',
      copyright: '© 2026 Pemerintah Kota Depok',
    },
  },
  en: {
    header: {
      tagline: 'Public Facilities Reporting System',
      howItWorks: 'How it works',
      categories: 'Report categories',
      guide: 'Quick guide',
      track: 'Track report',
      report: 'Submit a report',
      language: 'Language',
    },
    hero: {
      eyebrow: 'PUBLIC SERVICES OF DEPOK CITY',
      titleLine1: 'Better public facilities',
      titleLine2: 'make the city feel',
      accessibleTitle:
        'Better public facilities make the city feel closer to everyone.',
      phrases: [
        'more comfortable.',
        'safer.',
        'better organized.',
        'better maintained.',
        'closer to everyone.',
      ],
      description:
        'Report damaged public facilities with clear photos, location ' +
        'details, and useful information. Track the handling progress ' +
        'using your tracking code.',
      note: 'Free, transparent, and trackable with a unique report code.',
      locationTitle: 'Depok under watch',
      locationDescription: 'See reports currently being handled',
    },
    welcome: {
      eyebrow: 'FOR DEPOK RESIDENTS',
      title: 'Start with what is around us.',
      body:
        'A clear report helps officers find the issue, set priorities, ' +
        'and keep you informed until the work is complete.',
      action: 'Track report progress',
    },
    process: {
      eyebrow: 'HOW IT WORKS',
      title: 'From a report to a repair.',
      body: 'Four simple steps to help the city maintain public facilities.',
      items: [
        [
          '01',
          'Write a report',
          'Choose a category, add photos, location, and a short description.',
        ],
        [
          '02',
          'Submit the report',
          'Review the details and submit without creating an account.',
        ],
        [
          '03',
          'Save the tracking code',
          'SIPFAS provides a unique code after the report is received.',
        ],
        [
          '04',
          'Track the handling',
          'Use the tracking code to follow progress until completion.',
        ],
      ],
    },
    categories: {
      eyebrow: 'WHAT YOU CAN REPORT',
      title: 'Facilities around us.',
      action: 'View all categories',
    },
    tracking: {
      eyebrow: 'HANDLING TRANSPARENCY',
      title: 'Track a report like a delivery.',
      body:
        'Every report receives a unique tracking code. Use it to see the ' +
        'status, timeline, handling agency, and work result.',
      action: 'Track report',
      status: 'In progress',
      reportNumber: 'LP-2026-000125',
      steps: [
        ['Report received', '10 Sep 2026, 10.52'],
        [
          'Report verified',
          'Category and location have been checked.',
        ],
        ['In progress', 'An officer is working at the location.'],
        ['Completed', 'Waiting for the handling result.'],
      ],
    },
    printReport: {
      eyebrow: 'RECORDS & ACCOUNTABILITY',
      title: 'Still unresolved? Print the report history.',
      body:
        'The progress page can be printed as a record of the status, ' +
        'handling history, responsible agency, and photo evidence. Keep ' +
        'this record when a report is overlooked or the repair has not ' +
        'been completed.',
      action: 'Open a report to print',
      documentLabel: 'PUBLIC REPORT SUMMARY',
      documentStatus: 'Ready to print',
      items: [
        [
          '01',
          'Open the report',
          'Enter the tracking code to access the report details.',
        ],
        [
          '02',
          'Review the history',
          (
            "Check that the status, timeline, and handling evidence are " +
            "accurate."
          ),
        ],
        [
          '03',
          'Print the summary',
          'Use the print button in the report details to save a record.',
        ],
      ],
    },
    guide: {
      eyebrow: 'QUICK GUIDE',
      title: 'Help your report get processed more effectively.',
      description:
        'Clear information helps verification and makes it easier for ' +
        'field officers to locate and understand the reported issue.',
      items: [
        {
          number: '01',
          key: 'photo',
          title: 'Use clear photos',
          description:
            'Take photos from a suitable distance and make sure the problem ' +
            'is clearly visible. Avoid images that are too dark, blurry, or ' +
            'blocked by other objects.',
          hint: 'Up to 5 photos, with a maximum size of 5 MB each.',
        },
        {
          number: '02',
          key: 'location',
          title: 'Choose the location accurately',
          description:
            'Use your device location or select the point directly on the ' +
            'map. Check the marker again to make sure it matches the ' +
            'reported facility.',
          hint: 'Add a complete address and a useful landmark.',
        },
        {
          number: '03',
          key: 'condition',
          title: 'Describe the condition specifically',
          description:
            'Explain what is visible, which part is damaged, and how it ' +
            'affects people using the facility. Keep the description concise ' +
            'but informative.',
          hint:
            'Example: a pothole about 50 cm wide is located in the left lane ' +
            'and disrupts vehicles.',
        },
        {
          number: '04',
          key: 'tracking',
          title: 'Track the report progress',
          description:
            'After submitting the report, keep the tracking code provided by ' +
            'SIPFAS. Use it to review the status, handling progress, and ' +
            'final result.',
          hint: 'The tracking code is private. Keep it in a safe place.',
        },
      ],
    },
    feedback: {
      eyebrow: 'PUBLIC FEEDBACK',
      title: 'What reporters say after the repair is completed.',
      body:
        (
          "Feedback comes from SIPFAS reports that have completed the " +
          "handling process."
        ),
    },
    cta: {
      eyebrow: 'SOMETHING NEEDS ATTENTION?',
      title: 'One clear report helps the work reach the right place.',
      action: 'Start a report',
    },
    footer: {
      city: 'Depok City',
      body: 'Open and trackable public service.',
      login: 'Officer login',
      privacy: 'Data privacy',
      privacyAlert:
        (
          "The SIPFAS privacy policy is available through the official " +
          "service channel."
        ),
      copyright: '© 2026 Depok City Government',
    },
  },
} as const;
