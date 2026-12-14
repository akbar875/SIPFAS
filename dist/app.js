const REPORTS_STORAGE_KEY = 'sipfas-demo-reports-v1';
const NOTIFICATIONS_STORAGE_KEY = 'sipfas-demo-notifications-v1';
const TRACKING_CREDENTIALS_KEY = 'sipfas-demo-tracking-credentials-v2';
const TRACKING_SESSION_KEY = 'sipfas-demo-tracking-session-v2';
const TRACKING_ATTEMPTS_KEY = 'sipfas-demo-tracking-attempts-v1';
const AUDIT_LOG_STORAGE_KEY = 'sipfas-demo-audit-v1';
const actorIds = Object.freeze({
  admin: 'admin-ayu',
  officer: 'officer-dimas',
  supervisor: 'supervisor-bima',
});

const API_ERROR_CATALOG = Object.freeze({
  AUTH_REQUIRED: {
    status: 401,
    message: 'Silakan masuk untuk melanjutkan.',
  },
  ACCESS_FORBIDDEN: {
    status: 403,
    message: 'Anda tidak memiliki akses untuk tindakan ini.',
  },
  REPORT_NOT_FOUND: { status: 404, message: 'Laporan tidak ditemukan.' },
  REPORT_INVALID_STATE: {
    status: 409,
    message: 'Status laporan sudah berubah. Muat ulang halaman.',
  },
  REPORT_PHOTO_REQUIRED: {
    status: 422,
    message: 'Tambahkan minimal satu foto pendukung.',
  },
  REPORTER_CONTACT_INVALID: {
    status: 422,
    message:
      (
        "Nama lengkap, nomor yang bisa dihubungi, dan email wajib diisi " +
        "dengan benar."
      ),
  },
  REPORT_DESCRIPTION_INVALID: {
    status: 422,
    message: 'Deskripsi harus berisi 10–500 karakter.',
  },
  REPORT_CATEGORY_INVALID: {
    status: 422,
    message: 'Pilih kategori laporan yang aktif.',
  },
  LOCATION_INVALID: {
    status: 422,
    message: 'Koordinat lokasi tidak valid.',
  },
  FOLLOW_UP_COOLDOWN: {
    status: 429,
    message: 'Tindak lanjut berikutnya belum tersedia.',
  },
  VALIDATION_ERROR: {
    status: 422,
    message: 'Periksa kembali data yang diisi.',
  },
});

const reportStepLabels = [
  'Data diri',
  'Kategori',
  'Foto',
  'Lokasi',
  'Deskripsi',
  'Preview',
];
const followUpReasons = [
  'Belum ditangani',
  'Kerusakan memburuk',
  'Berbahaya',
  'Mengganggu lalu lintas',
  'Mengakibatkan banjir',
  'Lainnya',
];
const activeOfficers = ['Dimas Saputra', 'Siti Rahma', 'Agus Salim'];

const slaBaseline = {
  Darurat: { responseHours: 4, completionHours: null },
  Tinggi: { responseHours: 24, completionHours: 72 },
  Sedang: { responseHours: 72, completionHours: 168 },
  Rendah: { responseHours: 120, completionHours: 336 },
};

const categoryRouting = {
  'Jalan berlubang': ['Dinas PUPR', 'Tim Pemeliharaan Jalan'],
  'Jalan retak': ['Dinas PUPR', 'Tim Pemeliharaan Jalan'],
  'Jalan amblas': ['Dinas PUPR', 'Tim Pemeliharaan Jalan'],
  'Trotoar rusak': ['Dinas PUPR', 'Tim Pemeliharaan Jalan'],
  'Jembatan rusak': ['Dinas PUPR', 'Tim Pemeliharaan Jalan'],
  'Drainase tersumbat': ['Dinas PUPR', 'Tim Drainase'],
  'Drainase rusak': ['Dinas PUPR', 'Tim Drainase'],
  Genangan: ['Dinas PUPR', 'Tim Drainase'],
  'Lampu jalan rusak': ['Dinas Perhubungan', 'Tim Penerangan Jalan'],
  'Rambu rusak': ['Dinas Perhubungan', 'Tim Perlengkapan Jalan'],
  'Halte rusak': ['Dinas Perhubungan', 'Tim Perlengkapan Jalan'],
  'Taman rusak': ['Dinas Lingkungan Hidup', 'Tim Ruang Terbuka Hijau'],
  'Bangku taman rusak': [
    'Dinas Lingkungan Hidup',
    'Tim Ruang Terbuka Hijau',
  ],
  'Tempat sampah umum rusak': [
    'Dinas Lingkungan Hidup',
    'Tim Kebersihan',
  ],
  'Fasilitas lainnya': ['Dinas PUPR', 'Tim Penanganan Umum'],
};

const escalationGraceHours = { level2: 24, level3: 72 };
const REPORT_PAGE_SIZE = 8;

const performanceSnapshot = {
  initialLoadMs: 0,
  lastRenderMs: 0,
  lastRenderedRows: 0,
  lastRenderedAt: null,
};

const vulnerabilityFindings = [
  {
    id: 'VULN-2026-001',
    title: 'Ownership check pada detail laporan',
    source: 'Security regression test',
    severity: 'High',
    status: 'VERIFIED_FIXED',
    owner: 'Tim Backend',
    target: '10 Sep 2026',
  },
  {
    id: 'VULN-2026-002',
    title: 'Security header belum lengkap di staging',
    source: 'DAST',
    severity: 'Medium',
    status: 'IN_REMEDIATION',
    owner: 'Tim Platform',
    target: '20 Sep 2026',
  },
  {
    id: 'VULN-2026-003',
    title: 'Dependency minor perlu pembaruan',
    source: 'Dependency scan',
    severity: 'Low',
    status: 'TRIAGED',
    owner: 'Tim Backend',
    target: '30 Sep 2026',
  },
];

const incidentPlaybook = [
  {
    severity: 'SEV-1',
    title: 'Kebocoran data atau kompromi admin',
    steps: [
      'Jangan hapus log',
      'Cabut sesi terdampak',
      'Rotate secret terkait',
      'Preserve evidence',
    ],
  },
  {
    severity: 'SEV-2',
    title: 'Fungsi utama atau storage bermasalah',
    steps: [
      'Catat waktu kejadian',
      'Batasi akses bila perlu',
      'Identifikasi scope',
      'Siapkan recovery point',
    ],
  },
  {
    severity: 'SEV-3',
    title: 'Bug terbatas atau penurunan layanan',
    steps: [
      'Catat gejala',
      'Tentukan dampak',
      'Patch dan regression test',
      'Monitor setelah deploy',
    ],
  },
];

const releaseMilestones = [
  ['M0', 'Foundation', 'Build, test dasar, auth, migration'],
  ['M1', 'Citizen Reporting', 'Submit laporan sampai nomor laporan'],
  ['M2', 'Admin Operations', 'Verifikasi, routing, SLA, assignment'],
  ['M3', 'Officer', 'Pemeriksaan, pengerjaan, hasil pekerjaan'],
  ['M4', 'Supervisor', 'Verifikasi hasil dan eskalasi'],
  ['M5', 'Citizen Closure', 'Konfirmasi, unresolved, rating'],
  ['M6', 'Operational Features', 'Map, search, rekap, export, metrics'],
  ['M7', 'Hardening', 'Security test, backup, observability, E2E'],
  ['M8', 'Release Candidate', 'UAT pass, blocker 0, rollback ready'],
];

const roleConfig = {
  citizen: {
    label: 'Masyarakat',
    name: 'Raka Pratama',
    initials: 'RP',
    nav: [
      {
        section: 'Menu utama',
        items: [
          ['dashboard', 'Beranda', '⌂'],
          ['start-report', 'Buat laporan', '＋'],
          ['reports', 'Laporan saya', '▤'],
          ['map', 'Peta laporan', '⌖'],
        ],
      },
      {
        section: 'Akun',
        items: [
          ['notifications', 'Notifikasi', '♧', '2'],
          ['profile', 'Profil', '○'],
        ],
      },
    ],
  },
  admin: {
    label: 'Admin Pemerintah',
    name: 'Ayu Lestari',
    initials: 'AL',
    nav: [
      {
        section: 'Operasional',
        items: [
          ['dashboard', 'Dashboard', '⌂'],
          ['reports', 'Laporan masuk', '▤', '6'],
          ['map', 'Peta laporan', '⌖'],
          ['assignments', 'Penugasan', '↗'],
          ['overdue', 'Laporan terlambat', '!', '3'],
        ],
      },
      {
        section: 'Administrasi',
        items: [
          ['master', 'Master data', '▦'],
          ['recap', 'Rekap laporan', '▥'],
          ['security', 'Keamanan & rilis', '✓'],
          ['audit', 'Audit aktivitas', '◌'],
          ['notifications', 'Notifikasi', '♧'],
        ],
      },
    ],
  },
  officer: {
    label: 'Petugas Lapangan',
    name: 'Dimas Saputra',
    initials: 'DS',
    nav: [
      {
        section: 'Pekerjaan',
        items: [
          ['dashboard', 'Dashboard', '⌂'],
          ['assignments', 'Tugas saya', '▤', '2'],
          ['map', 'Peta tugas', '⌖'],
          ['history', 'Riwayat tugas', '◷'],
        ],
      },
      {
        section: 'Akun',
        items: [
          ['notifications', 'Notifikasi', '♧', '1'],
          ['profile', 'Profil', '○'],
        ],
      },
    ],
  },
  supervisor: {
    label: 'Supervisor',
    name: 'Bima Hartono',
    initials: 'BH',
    nav: [
      {
        section: 'Pengawasan',
        items: [
          ['dashboard', 'Dashboard', '⌂'],
          ['reports', 'Semua laporan', '▤'],
          ['highPriority', 'Prioritas tinggi', '↑', '4'],
          ['overdue', 'Terlambat', '!', '3'],
          ['escalations', 'Perlu eskalasi', '↗', '2'],
          ['verification', 'Verifikasi hasil', '✓', '2'],
        ],
      },
      {
        section: 'Evaluasi',
        items: [
          ['performance', 'Kinerja petugas', '◒'],
          ['recap', 'Rekap laporan', '▥'],
          ['security', 'Keamanan & rilis', '✓'],
          ['audit', 'Audit aktivitas', '◌'],
          ['notifications', 'Notifikasi', '♧'],
        ],
      },
    ],
  },
};

const categoryLabels = [
  'Jalan berlubang',
  'Jalan retak',
  'Jalan amblas',
  'Drainase tersumbat',
  'Drainase rusak',
  'Genangan',
  'Trotoar rusak',
  'Jembatan rusak',
  'Lampu jalan rusak',
  'Rambu rusak',
  'Halte rusak',
  'Taman rusak',
  'Bangku taman rusak',
  'Tempat sampah umum rusak',
  'Fasilitas lainnya',
];

const seededReports = [
  {
    id: 'LP-2026-000184',
    category: 'Drainase tersumbat',
    description:
      (
        "Saluran air tertutup sampah dan tanah. Saat hujan, air meluber ke " +
        "sisi jalan."
      ),
    address: 'Jl. Margonda Raya, Beji',
    latitude: -6.3742,
    longitude: 106.8324,
    priority: 'Tinggi',
    status: 'Menunggu Verifikasi',
    trackingTicket: 'SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z',
    citizenName: 'Raka Pratama',
    citizenPhone: '0812-0000-2041',
    citizenEmail: 'raka.pratama@example.com',
    createdAt: '2026-09-10T08:42:00+07:00',
    updatedAt: '2026-09-10T08:42:00+07:00',
    photoCount: 2,
    assignedTo: null,
    agency: null,
    timeline: [
      {
        title: 'Laporan dibuat',
        note: 'Laporan diterima oleh sistem.',
        at: '2026-09-10T08:42:00+07:00',
      },
    ],
  },
  {
    id: 'LP-2026-000179',
    category: 'Lampu jalan rusak',
    description:
      (
        "Lampu penerangan tidak menyala selama tiga malam terakhir di " +
        "depan halte."
      ),
    address: 'Jl. Ir. H. Juanda, Depok',
    latitude: -6.4021,
    longitude: 106.8187,
    priority: 'Sedang',
    status: 'Sedang Ditangani',
    trackingTicket: 'SPF-A9D2K-4M7QX-8R3TP-6V5CW-H2N8L',
    citizenName: 'Raka Pratama',
    citizenPhone: '0812-0000-2041',
    citizenEmail: 'raka.pratama@example.com',
    createdAt: '2026-09-08T15:18:00+07:00',
    updatedAt: '2026-09-10T10:15:00+07:00',
    photoCount: 1,
    assignedTo: 'Dimas Saputra',
    assignedTeam: 'Tim Penerangan Jalan',
    agency: 'Dinas Perhubungan',
    timeline: [
      {
        title: 'Laporan dibuat',
        note: 'Laporan diterima oleh sistem.',
        at: '2026-09-08T15:18:00+07:00',
      },
      {
        title: 'Laporan diverifikasi',
        note: 'Kategori dan lokasi telah diperiksa Admin.',
        at: '2026-09-08T16:05:00+07:00',
      },
      {
        title: 'Petugas ditugaskan',
        note: 'Dimas Saputra · Tim Penerangan Jalan',
        at: '2026-09-09T08:25:00+07:00',
      },
      {
        title: 'Pekerjaan dimulai',
        note: 'Petugas sedang menangani laporan.',
        at: '2026-09-10T10:15:00+07:00',
      },
    ],
  },
  {
    id: 'LP-2026-000162',
    category: 'Trotoar rusak',
    description:
      (
        "Paving trotoar terangkat dan menyulitkan pengguna kursi roda di " +
        "sekitar taman."
      ),
    address: 'Jl. Kartini, Pancoran Mas',
    latitude: -6.3934,
    longitude: 106.7942,
    priority: 'Rendah',
    status: 'Selesai',
    trackingTicket: 'SPF-6P4ZD-J8K2M-W7Q5X-N3T9R-B8V2C',
    citizenName: 'Raka Pratama',
    citizenPhone: '0812-0000-2041',
    citizenEmail: 'raka.pratama@example.com',
    createdAt: '2026-08-26T11:04:00+07:00',
    updatedAt: '2026-09-06T14:32:00+07:00',
    completedAt: '2026-09-06T14:32:00+07:00',
    photoCount: 3,
    assignedTo: 'Dimas Saputra',
    assignedTeam: 'Tim Pemeliharaan Jalan',
    agency: 'Dinas PUPR',
    citizenConfirmation: null,
    timeline: [
      {
        title: 'Laporan dibuat',
        note: 'Laporan diterima oleh sistem.',
        at: '2026-08-26T11:04:00+07:00',
      },
      {
        title: 'Laporan diverifikasi',
        note: 'Kategori dan lokasi telah diperiksa Admin.',
        at: '2026-08-26T13:11:00+07:00',
      },
      {
        title: 'Pekerjaan selesai',
        note: 'Hasil pekerjaan disetujui Supervisor.',
        at: '2026-09-06T14:32:00+07:00',
      },
    ],
  },
  {
    id: 'LP-2026-000171',
    category: 'Jalan berlubang',
    description:
      (
        "Lubang cukup dalam berada di lajur kiri dan berisiko untuk " +
        "pengendara motor."
      ),
    address: 'Jl. Nusantara, Sukmajaya',
    latitude: -6.3834,
    longitude: 106.846,
    priority: 'Darurat',
    status: 'Menunggu Verifikasi Hasil',
    trackingTicket: 'SPF-R5K8D-2M9QX-V4T7N-C6P3H-J8W2L',
    citizenName: 'Raka Pratama',
    citizenPhone: '0812-0000-2041',
    citizenEmail: 'raka.pratama@example.com',
    createdAt: '2026-09-02T09:27:00+07:00',
    updatedAt: '2026-09-11T09:05:00+07:00',
    photoCount: 4,
    assignedTo: 'Dimas Saputra',
    assignedTeam: 'Tim Pemeliharaan Jalan',
    agency: 'Dinas PUPR',
    timeline: [
      {
        title: 'Laporan dibuat',
        note: 'Laporan diterima oleh sistem.',
        at: '2026-09-02T09:27:00+07:00',
      },
      {
        title: 'Petugas ditugaskan',
        note: 'Dimas Saputra · Tim Pemeliharaan Jalan',
        at: '2026-09-03T07:50:00+07:00',
      },
      {
        title: 'Hasil pekerjaan dikirim',
        note: 'Menunggu pemeriksaan Supervisor.',
        at: '2026-09-11T09:05:00+07:00',
      },
    ],
  },
];

// Ticket demo hanya dipakai untuk seed lokal. Credential yang disimpan
// browser tetap berupa
// hash.
const seededTrackingTickets = Object.freeze(
  Object.fromEntries(
    seededReports.map((report) => [report.id, report.trackingTicket]),
  ),
);

const seededNotifications = [
  {
    id: 1,
    title: 'Hasil pekerjaan menunggu verifikasi',
    message: 'LP-2026-000171 sudah dikirim petugas dan perlu diperiksa.',
    at: '2026-09-11T09:07:00+07:00',
    unread: true,
  },
  {
    id: 2,
    title: 'Pembaruan laporan',
    message: 'LP-2026-000179 sedang ditangani oleh petugas lapangan.',
    at: '2026-09-10T10:18:00+07:00',
    unread: true,
  },
  {
    id: 3,
    title: 'Laporan selesai',
    message: 'LP-2026-000162 telah selesai. Silakan konfirmasi hasilnya.',
    at: '2026-09-06T14:34:00+07:00',
    unread: false,
  },
];

const state = {
  loggedIn: false,
  role: 'admin',
  actorId: actorIds.admin,
  page: 'dashboard',
  filter: 'all',
  searchTerm: '',
  reportPage: 1,
  reports: hydrateReportTickets(
    readStorage(REPORTS_STORAGE_KEY, seededReports),
  ),
  notifications: readStorage(
    NOTIFICATIONS_STORAGE_KEY,
    seededNotifications,
  ),
  auditLogs: readStorage(AUDIT_LOG_STORAGE_KEY, []),
  pendingAction: null,
  draftPhotos: [],
  workPhotos: { before: [], progress: [], after: [] },
  confirmationPhotos: [],
  publicTrackingReportId: null,
  trackingSession: readStorage(
    TRACKING_SESSION_KEY,
    null,
    sessionStorage,
  ),
  reportStep: 1,
  reportIdempotencyKey: null,
  modalReturnFocus: null,
};

const statusClassMap = {
  'Menunggu Verifikasi': 'status-waiting',
  Terverifikasi: 'status-progress',
  'Dialihkan ke Instansi': 'status-neutral',
  Dijadwalkan: 'status-progress',
  'Pemeriksaan Lapangan': 'status-progress',
  'Sedang Ditangani': 'status-progress',
  'Menunggu Verifikasi Hasil': 'status-waiting',
  Selesai: 'status-done',
  Ditolak: 'status-danger',
  Ditunda: 'status-neutral',
  'Terlambat Ditangani': 'status-danger',
  'Perlu Eskalasi': 'status-danger',
  'Perlu Perbaikan': 'status-warning',
  'Menunggu Evaluasi': 'status-warning',
  'Dibuka Kembali': 'status-progress',
};

const transitionRules = {
  public: {
    'Menunggu Informasi': ['Menunggu Verifikasi'],
    Selesai: ['Menunggu Evaluasi'],
  },
  citizen: {
    'Menunggu Informasi': ['Menunggu Verifikasi'],
    Selesai: ['Menunggu Evaluasi'],
  },
  admin: {
    'Menunggu Verifikasi': [
      'Terverifikasi',
      'Menunggu Informasi',
      'Ditolak',
    ],
    'Menunggu Informasi': ['Menunggu Verifikasi'],
    Terverifikasi: ['Dialihkan ke Instansi'],
    'Dialihkan ke Instansi': ['Dijadwalkan'],
  },
  officer: {
    Dijadwalkan: ['Pemeriksaan Lapangan'],
    'Dibuka Kembali': ['Pemeriksaan Lapangan', 'Sedang Ditangani'],
    'Perlu Perbaikan': ['Sedang Ditangani'],
    'Pemeriksaan Lapangan': ['Sedang Ditangani'],
    'Sedang Ditangani': ['Menunggu Verifikasi Hasil'],
  },
  supervisor: {
    'Menunggu Verifikasi Hasil': ['Selesai', 'Perlu Perbaikan'],
    'Menunggu Evaluasi': ['Selesai', 'Dibuka Kembali'],
  },
};

document.addEventListener('DOMContentLoaded', init);

/** Connects the browser demo to its DOM events and renders the initial view. */
function init() {
  void ensureTrackingCredentials();
  refreshOverdueFlags();
  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleSubmit);
  document.addEventListener('change', handleChange);
  document.addEventListener('input', handleInput);
  document.addEventListener('keydown', (event) => {
    const modalLayer = document.getElementById('modalLayer');
    if (!modalLayer || modalLayer.classList.contains('hidden')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key === 'Tab') trapModalFocus(event, modalLayer);
  });
  document
    .getElementById('roleSelect')
    .addEventListener('change', (event) => {
      state.role = event.target.value;
      state.actorId = actorIds[state.role];
      state.page = 'dashboard';
      state.filter = 'all';
      state.searchTerm = '';
      state.reportPage = 1;
      renderApp();
      showToast(
        `Tampilan ${roleConfig[state.role].label.toLowerCase()} aktif.`,
      );
    });
  const navigation = performance.getEntriesByType?.('navigation')?.[0];
  performanceSnapshot.initialLoadMs = navigation?.domContentLoadedEventEnd
    ? Math.round(navigation.domContentLoadedEventEnd)
    : 0;
  setupLandingMotion();
}

/** Prepares landing motion. */
function setupLandingMotion() {
  const targets = [
    ...document.querySelectorAll(
      (
        "#landingView .hero-copy, #landingView .hero-visual, #landingView " +
        ".welcome-strip, "
      ) +
        ('#landingView .process-card, #landingView .category-item, ' +
          '#landingView .tracking-highlight, ') +
        (
          "#landingView .faq-list details, #landingView .public-cta, " +
          "#landingView .site-footer"
        ),
    ),
  ];
  if (!targets.length) return;

  document.documentElement.classList.add('motion-ready');
  targets.forEach((target, index) => {
    target.classList.add('motion-reveal');
    target.style.setProperty(
      '--motion-delay',
      `${Math.min(index * 55, 440)}ms`,
    );
  });

  const reduceMotion = window.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  if (reduceMotion || !('IntersectionObserver' in window)) {
    targets.forEach((target) => target.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, activeObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        activeObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -36px' },
  );

  targets.forEach((target) => observer.observe(target));
}

/** Handles click interactions in app.js. */
function handleClick(event) {
  const control = event.target.closest('[data-action]');
  if (!control) return;

  const action = control.dataset.action;
  if (action === 'go-home') return showLanding();
  if (action === 'open-internal-login') return openInternalLogin('login');
  if (action === 'open-forgot-password') return openForgotPasswordModal();
  if (action === 'open-privacy') return openPrivacyNoticeModal();
  if (action === 'start-report') return startReportFlow();
  if (action === 'open-lookup') return openLookup();
  if (action === 'toggle-public-menu') return togglePublicMenu(control);
  if (action === 'toggle-sidebar')
    return document.getElementById('sidebar').classList.toggle('open');
  if (action === 'logout') return logout();
  if (action === 'navigate') return navigate(control.dataset.page);
  if (action === 'filter-reports') {
    state.filter = control.dataset.filter;
    state.reportPage = 1;
    renderApp();
    return;
  }
  if (action === 'report-page') {
    state.reportPage = Number(control.dataset.page) || 1;
    renderReportTable();
    return;
  }
  if (action === 'report-next') return moveReportStep(1);
  if (action === 'report-back') return moveReportStep(-1);
  if (action === 'report-edit-step')
    return moveReportToStep(Number(control.dataset.step));
  if (action === 'open-report')
    return openReportDetail(control.dataset.reportId);
  if (action === 'close-modal') return closeModal();
  if (action === 'mark-all-read') return markAllRead();
  if (action === 'mark-notification-read')
    return markNotificationRead(control.dataset.notificationId);
  if (action === 'verify-report')
    return openVerificationModal(control.dataset.reportId);
  if (action === 'route-report')
    return routeReport(control.dataset.reportId);
  if (action === 'assign-report')
    return openAssignmentModal(control.dataset.reportId);
  if (action === 'start-inspection')
    return transitionReport(
      control.dataset.reportId,
      'Pemeriksaan Lapangan',
    );
  if (action === 'start-work')
    return transitionReport(control.dataset.reportId, 'Sedang Ditangani');
  if (action === 'submit-result')
    return openWorkResultModal(control.dataset.reportId);
  if (action === 'approve-result' || action === 'request-revision')
    return openResultVerificationModal(control.dataset.reportId);
  if (action === 'confirm-done' || action === 'reopen-report')
    return openConfirmationModal(
      control.dataset.reportId,
      action === 'confirm-done',
    );
  if (action === 'evaluate-report')
    return openEvaluationModal(control.dataset.reportId);
  if (action === 'open-follow-up')
    return openFollowUpModal(control.dataset.reportId);
  if (action === 'provide-info')
    return openInfoRequestModal(control.dataset.reportId);
  if (action === 'submit-follow-up') return;
  if (action === 'open-rating')
    return openRatingModal(control.dataset.reportId);
  if (action === 'export-recap') return exportReportsCsv();
  if (action === 'copy-ticket') return copyTicket(control.dataset.ticket);
  if (action === 'remove-photo')
    return removePhoto(
      control.dataset.photoTarget,
      Number(control.dataset.photoIndex),
    );
  if (action === 'use-device-location') return useDeviceLocation();
  if (action === 'save-profile')
    return showToast('Perubahan profil tersimpan di perangkat ini.');
  if (action === 'map-marker')
    return openReportDetail(control.dataset.reportId);
  if (action === 'map-draft-marker') return;
  if (action === 'show-master-toast')
    return showToast(
      'Fitur ini menunggu koneksi ke layanan administrasi SIPFAS.',
    );
}

/** Handles submit interactions in app.js. */
function handleSubmit(event) {
  if (event.target.id === 'loginForm') {
    event.preventDefault();
    const form = new FormData(event.target);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    if (!email || password.length < 6)
      return showToast(
        'Email dan password wajib diisi. Password minimal 6 karakter.',
      );
    state.role = form.get('role') || 'admin';
    state.actorId = actorIds[state.role];
    state.loggedIn = true;
    const pendingAction = state.pendingAction;
    state.pendingAction = null;
    closeModal();
    showApp();
    showToast(
      `Selamat datang, ${roleConfig[state.role].name.split(' ')[0]}.`,
    );
    if (pendingAction === 'start-report') {
      showToast(
        'Pelaporan publik dapat dibuka dari halaman utama tanpa login.',
      );
    }
    return;
  }

  if (event.target.id === 'forgotPasswordForm') {
    event.preventDefault();
    closeModal();
    showToast(
      'Jika email terdaftar, instruksi reset password akan dikirim.',
    );
    return;
  }

  if (event.target.id === 'reportForm') {
    event.preventDefault();
    submitReport(event.target);
    return;
  }

  if (event.target.id === 'followUpForm') {
    event.preventDefault();
    submitFollowUp(event.target);
    return;
  }

  if (event.target.id === 'infoForm') {
    event.preventDefault();
    submitInfoRequest(event.target);
    return;
  }

  if (
    [
      'verificationForm',
      'assignmentForm',
      'workResultForm',
      'confirmationForm',
      'evaluationForm',
    ].includes(event.target.id)
  ) {
    event.preventDefault();
    if (event.target.id === 'verificationForm')
      return submitVerification(event.target);
    if (event.target.id === 'assignmentForm')
      return submitAssignment(event.target);
    if (event.target.id === 'workResultForm')
      return submitWorkResult(event.target);
    if (event.target.id === 'confirmationForm')
      return submitConfirmation(event.target);
    return submitEvaluation(event.target);
  }

  if (event.target.id === 'ratingForm') {
    event.preventDefault();
    submitRating(event.target);
  }
}

/** Handles change interactions in app.js. */
function handleChange(event) {
  const input = event.target;
  if (input.id === 'reportPhotos') {
    state.draftPhotos = [];
    readImageFiles(input.files, state.draftPhotos, () =>
      renderPhotoPreview('photoPreview'),
    );
    return;
  }
  const workType = {
    workBefore: 'before',
    workProgress: 'progress',
    workAfter: 'after',
  }[input.id];
  if (workType) {
    state.workPhotos[workType] = [];
    readImageFiles(input.files, state.workPhotos[workType], () =>
      renderWorkPhotoPreview(),
    );
    return;
  }
  if (input.id === 'confirmationEvidence') {
    state.confirmationPhotos = [];
    readImageFiles(input.files, state.confirmationPhotos, () =>
      renderPhotoPreview('confirmationPreview'),
    );
  }
}

/** Reads image files. */
function readImageFiles(fileList, target, onRead) {
  const files = [...fileList].slice(0, 5);
  if (fileList.length > 5)
    showToast('Maksimal 5 foto untuk satu bagian.');
  files.forEach(async (file) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast(`${file.name} bukan format gambar yang didukung.`);
      return;
    }
    if (!file.size) {
      showToast(`${file.name} kosong dan tidak dapat digunakan.`);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast(`${file.name} melebihi batas 5 MB.`);
      return;
    }
    let buffer;
    try {
      buffer = await file.arrayBuffer();
    } catch {
      showToast(`${file.name} gagal dibaca.`);
      return;
    }
    if (!hasValidImageSignature(file.type, new Uint8Array(buffer))) {
      showToast(`${file.name} tidak terbaca sebagai gambar yang valid.`);
      return;
    }
    const reader = new FileReader();
    // Keep the file name and data URL together for the photo preview.
    reader.onload = () => {
      target.push({ name: file.name, dataUrl: reader.result });
      onRead();
    };
    reader.readAsDataURL(file);
  });
}

/** Checks for valid image signature. */
function hasValidImageSignature(mimeType, bytes) {
  if (mimeType === 'image/jpeg')
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png')
    return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (mimeType === 'image/webp') {
    return (
      bytes.slice(0, 4).join(',') === '82,73,70,70' &&
      bytes.slice(8, 12).join(',') === '87,69,66,80'
    );
  }
  return false;
}

/** Handles input interactions in app.js. */
function handleInput(event) {
  if (event.target.id === 'reportDescription') {
    const counter = document.getElementById('descriptionCounter');
    if (counter) counter.textContent = `${event.target.value.length}/500`;
  }
  if (event.target.dataset.action !== 'search-reports') return;
  state.searchTerm = event.target.value;
  state.reportPage = 1;
  renderReportTable();
}

/** Starts report flow. */
function startReportFlow() {
  openReportModal();
}

/** Opens lookup. */
function openLookup() {
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header">\n' +
      '        <div><h2>Cek laporan</h2><p>Masukkan kode tracking yang ' +
      'Anda dapatkan setelah mengirim laporan.</p></div>\n' +
      '        <button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button>\n' +
      '      </div>\n' +
      '      <div class="modal-body">\n' +
      '        <form id="lookupForm">\n' +
      '          <div class="form-field"><label for="lookupTicket">' +
      'Kode tracking</label><input id="lookupTicket" ' +
      'name="trackingTicket" placeholder="Contoh: ' +
      'SPF-7J4K9-M2Q8X-P6T3W-H5R2N-C8V4Z" autocomplete="off" required ' +
      '/><span class="form-help">Kode ini bersifat rahasia. Jangan ' +
      'bagikan kepada orang lain.</span></div>\n' +
      '          <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Cek status</button></div>\n' +
      '        </form>\n' +
      '      </div>\n' +
      '    </div>\n' +
      '  ',
  );
  document
    .getElementById('lookupForm')
    .addEventListener('submit', async (event) => {
      event.preventDefault();
      const ticket = normalizeTrackingTicket(
        new FormData(event.target).get('trackingTicket'),
      );
      if (!consumeTrackingAttempt()) return;
      const reportId = await findReportByTrackingTicket(ticket);
      const report = state.reports.find((item) => item.id === reportId);
      if (!report)
        return showToast(
          'Kode tracking tidak ditemukan atau tidak valid.',
        );
      createTrackingSession(report.id);
      closeModal();
      openTrackingModal(report);
    });
}

/** Opens internal login. */
function openInternalLogin(mode = 'login') {
  openModal(
    '\n' +
      '    <div class="modal-card auth-modal">\n' +
      '      <div class="auth-side">\n' +
      '        <img class="brand-logo auth-logo" ' +
      'src="assets/sipfas-wordmark.png" alt="Logo SIPFAS" />\n' +
      '        <h2>Ruang kerja untuk tim pelayanan.</h2>\n' +
      '        <p>Portal internal untuk memproses laporan dan memantau ' +
      'pekerjaan lapangan.</p>\n' +
      '      </div>\n' +
      '      <div class="auth-main">\n' +
      '        <button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup" style="float:right">×</button>\n' +
      '        <h2>Login petugas</h2>\n' +
      '        <p>Gunakan akun internal untuk mengelola laporan ' +
      'SIPFAS.</p>\n' +
      '        <form id="loginForm">\n' +
      '          <div class="form-field"><label for="loginEmail">' +
      'Email</label><input id="loginEmail" name="email" type="email" ' +
      'placeholder="nama@email.com" required /></div>\n' +
      '          <div class="form-field" style="margin-top:14px">' +
      '<label for="loginPassword">Password</label><input ' +
      'id="loginPassword" name="password" type="password" ' +
      'placeholder="Masukkan password" required /></div>\n' +
      '          <span class="demo-label">Mode prototype lokal</span>\n' +
      '          <div class="form-field"><label for="loginRole">Masuk ' +
      'sebagai</label><select id="loginRole" name="role"><option ' +
      'value="admin">Admin Pemerintah</option><option value="officer">' +
      'Petugas Lapangan</option><option value="supervisor">' +
      'Supervisor</option></select></div>\n' +
      '          <div class="modal-footer"><button type="submit" ' +
      'class="button button-primary" style="width:100%">Masuk</button>' +
      '</div>\n' +
      '          <button type="button" class="text-button auth-link" ' +
      'data-action="open-forgot-password">Lupa password?</button>\n' +
      '        </form>\n' +
      '        <p style="margin:18px 0 0;text-align:center;' +
      'font-size:11px;color:#93a0aa">Prototype lokal — kredensial ' +
      'tidak dikirim ke server.</p>\n' +
      '      </div>\n' +
      '    </div>\n' +
      '  ',
  );
  document.getElementById('loginRole').value = state.role;
}

/** Opens forgot password modal. */
function openForgotPasswordModal() {
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>Lupa password</h2><p>' +
      'Masukkan email yang digunakan saat registrasi.</p></div><button ' +
      'class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><form id="forgotPasswordForm">\n' +
      '        <div class="form-field"><label for="forgotEmail">' +
      'Email</label><input id="forgotEmail" name="email" type="email" ' +
      'required /></div>\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Kirim instruksi</button></div>\n' +
      '      </form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Opens privacy notice modal. */
function openPrivacyNoticeModal() {
  openModal(
    '\n' +
      '    <div class="modal-card large">\n' +
      '      <div class="modal-header"><div><h2>Pemberitahuan ' +
      'privasi</h2><p>Ringkasan penggunaan data di SIPFAS.</p></div>' +
      '<button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body privacy-content">\n' +
      '        <div class="privacy-block"><h3>Data yang ' +
      'dikumpulkan</h3><p>Laporan publik membutuhkan nama lengkap, ' +
      'nomor yang bisa dihubungi, email, kategori, deskripsi, lokasi ' +
      'fasilitas, dan foto pendukung agar petugas dapat menghubungi ' +
      'Anda bila diperlukan.</p></div>\n' +
      '        <div class="privacy-block"><h3>Tujuan penggunaan</h3><p>' +
      'Data digunakan untuk menerima laporan, meneruskan pekerjaan ke ' +
      'instansi terkait, memberi pembaruan, dan mengevaluasi layanan. ' +
      'SIPFAS tidak melakukan pelacakan lokasi di latar belakang.</p>' +
      '</div>\n' +
      '        <div class="privacy-block"><h3>Akses dan ' +
      'penyimpanan</h3><p>Akses mengikuti peran kerja. Foto ' +
      'dokumentasi disimpan sebagai data privat. Audit dan aktivitas ' +
      'keamanan tidak boleh diubah oleh pengguna aplikasi biasa.</p>' +
      '</div>\n' +
      '        <div class="privacy-block"><h3>Penghapusan dan ' +
      'export</h3><p>Penghapusan akun tidak selalu menghapus laporan ' +
      'resmi. Data export harus dibatasi sesuai izin dan dicatat untuk ' +
      'keperluan audit.</p></div>\n' +
      '        <div class="info-banner"><span>i</span><div>Prototype ' +
      'lokal ini menyimpan data contoh di browser. Implementasi ' +
      'production wajib memindahkan autentikasi, database, storage, ' +
      'dan audit ke server.</div></div>\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-primary" data-action="close-modal">' +
      'Mengerti</button></div>\n' +
      '      </div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Opens report modal. */
function openReportModal() {
  state.draftPhotos = [];
  state.reportStep = 1;
  state.reportIdempotencyKey = createRequestId();
  openModal(
    '\n' +
      '    <div class="modal-card large">\n' +
      '      <div class="modal-header">\n' +
      '        <div><h2>Buat laporan baru</h2><p>Isi data diri ' +
      'terlebih dahulu agar petugas dapat menghubungi Anda bila ' +
      'diperlukan.</p></div>\n' +
      '        <button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button>\n' +
      '      </div>\n' +
      '      <div class="modal-body">\n' +
      '        <div id="reportFormError" class="info-banner hidden" ' +
      'role="alert"><span>!</span><div></div></div>\n' +
      '        <form id="reportForm" class="report-form">\n' +
      '          <div class="form-grid">\n' +
      '            <div class="form-field full"><label ' +
      'for="reportCitizenName">Nama lengkap <span aria-hidden="true">' +
      '*</span></label><input id="reportCitizenName" ' +
      'name="citizenName" type="text" maxlength="100" ' +
      'autocomplete="name" placeholder="Masukkan nama lengkap Anda" ' +
      'required /></div>\n' +
      '            <div class="form-field"><label ' +
      'for="reportCitizenPhone">Nomor yang bisa dihubungi <span ' +
      'aria-hidden="true">*</span></label><input ' +
      'id="reportCitizenPhone" name="citizenPhone" type="tel" ' +
      'maxlength="30" inputmode="tel" autocomplete="tel" ' +
      'placeholder="Contoh: 0812xxxxxxxx" required /></div>\n' +
      '            <div class="form-field"><label ' +
      'for="reportCitizenEmail">Email <span aria-hidden="true">*</span>' +
      '</label><input id="reportCitizenEmail" name="citizenEmail" ' +
      'type="email" maxlength="254" autocomplete="email" ' +
      'placeholder="nama@email.com" required /></div>\n' +
      '            <p class="form-section-note full">Data ini hanya ' +
      'digunakan untuk keperluan komunikasi terkait laporan dan tidak ' +
      'ditampilkan pada halaman tracking publik.</p>\n' +
      '            <div class="form-field"><label for="reportCategory">' +
      'Kategori <span aria-hidden="true">*</span></label><select ' +
      'id="reportCategory" name="category" required><option value="">' +
      'Pilih kategori</option>' +
      `${categoryLabels.map((label) => `<option>${label}</option>`).join('')}` +
      '</select></div>\n' +
      '            <div class="form-field"><label>Prioritas</label>' +
      '<span class="form-help">Ditentukan Admin setelah laporan ' +
      'diperiksa.</span></div>\n' +
      '            <div class="form-field full"><label ' +
      'for="reportDescription">Deskripsi masalah <span ' +
      'aria-hidden="true">*</span></label><textarea ' +
      'id="reportDescription" name="description" maxlength="500" ' +
      'placeholder="Ceritakan apa yang terjadi dan dampaknya bagi ' +
      'warga." required></textarea><span class="form-help"><span>' +
      'Minimal 10 karakter, maksimal 500 karakter.</span> <span ' +
      'id="descriptionCounter">0/500</span></span></div>\n' +
      '            <div class="form-field full"><label ' +
      'for="reportAddress">Alamat atau patokan lokasi <span ' +
      'class="optional-label">(opsional)</span></label><input ' +
      'id="reportAddress" name="address" maxlength="200" ' +
      'placeholder="Contoh: depan halte, dekat persimpangan..." />' +
      '</div>\n' +
      '            <div class="form-field full"><label ' +
      'for="reportPhotos">Foto pendukung <span aria-hidden="true">' +
      '*</span></label><div class="file-drop"><input id="reportPhotos" ' +
      'type="file" accept="image/jpeg,image/png,image/webp" ' +
      'capture="environment" multiple /><div><strong>Pilih foto dari ' +
      'perangkat</strong><span>JPG, PNG, atau WebP · maksimal 5 MB per ' +
      'foto · 1–5 foto</span></div></div><div id="photoPreview" ' +
      'class="photo-preview" aria-live="polite"></div></div>\n' +
      '            <div class="form-field full"><label>Lokasi laporan ' +
      '<span aria-hidden="true">*</span></label><div ' +
      'id="locationPicker" class="location-picker" role="application" ' +
      'aria-label="Pilih titik lokasi pada peta"><div class="map-road ' +
      'map-road-one"></div><div class="map-road map-road-two"></div>' +
      '<button type="button" class="map-marker" id="draftMarker" ' +
      'data-action="map-draft-marker" aria-label="Titik lokasi ' +
      'laporan"><span>•</span></button><span ' +
      'class="location-picker-note">Klik peta untuk memindahkan ' +
      'titik</span></div><button type="button" class="button ' +
      'button-outline button-small location-action" ' +
      'data-action="use-device-location">Gunakan lokasi saya</button>' +
      '</div>\n' +
      '            <div class="form-field"><label for="reportLatitude">' +
      'Latitude</label><input id="reportLatitude" name="latitude" ' +
      'value="-6.40210" inputmode="decimal" required /></div>\n' +
      '            <div class="form-field"><label ' +
      'for="reportLongitude">Longitude</label><input ' +
      'id="reportLongitude" name="longitude" value="106.81870" ' +
      'inputmode="decimal" required /></div>\n' +
      '          </div>\n' +
      '          <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Kirim laporan <span>↗</span></button></div>\n' +
      '        </form>\n' +
      '      </div>\n' +
      '    </div>\n' +
      '  ',
  );
  document
    .getElementById('locationPicker')
    .addEventListener('click', moveDraftMarker);
  initializeReportWizard();
}

/** Initializes report wizard. */
function initializeReportWizard() {
  const form = document.getElementById('reportForm');
  const grid = form?.querySelector('.form-grid');
  if (!form || !grid) return;
  form.noValidate = true;

  const fields = [...grid.children];
  const stepGroups = [[0, 1, 2, 3], [4, 5], [8], [9, 10, 11], [6, 7]];
  const stepper = document.createElement('ol');
  stepper.className = 'report-stepper';
  stepper.setAttribute('aria-label', 'Tahap pembuatan laporan');

  reportStepLabels.forEach((label, index) => {
    const item = document.createElement('li');
    item.dataset.stepIndicator = String(index + 1);
    item.innerHTML =
      '<span>' +
      (index + 1) +
      '</span><small>' +
      escapeHtml(label) +
      '</small>';
    stepper.appendChild(item);
  });

  form.insertBefore(stepper, grid);
  const steps = stepGroups.map((fieldIndexes, index) => {
    const section = document.createElement('section');
    section.className = 'report-step form-grid';
    section.dataset.stepPanel = String(index + 1);
    section.setAttribute('aria-hidden', 'true');
    fieldIndexes.forEach((fieldIndex) =>
      section.appendChild(fields[fieldIndex]),
    );
    return section;
  });

  const reviewStep = document.createElement('section');
  reviewStep.className = 'report-step';
  reviewStep.dataset.stepPanel = '6';
  reviewStep.setAttribute('aria-hidden', 'true');
  reviewStep.innerHTML =
    '<div class="review-summary" id="reportReview"></div><p ' +
    'class="form-section-note">Periksa kembali data sebelum laporan ' +
    'dikirim.</p>';
  steps.push(reviewStep);
  grid.replaceWith(...steps);

  const footer = form.querySelector('.modal-footer');
  const submitButton = footer?.querySelector('button[type="submit"]');
  if (!footer || !submitButton) return;

  submitButton.id = 'reportSubmitButton';
  submitButton.classList.add('hidden');

  const backButton = document.createElement('button');
  backButton.type = 'button';
  backButton.id = 'reportBackButton';
  backButton.className = 'button button-outline hidden';
  backButton.dataset.action = 'report-back';
  backButton.textContent = 'Kembali';

  const nextButton = document.createElement('button');
  nextButton.type = 'button';
  nextButton.id = 'reportNextButton';
  nextButton.className = 'button button-primary';
  nextButton.dataset.action = 'report-next';
  nextButton.textContent = 'Lanjut';

  footer.insertBefore(backButton, submitButton);
  footer.insertBefore(nextButton, submitButton);
  renderReportWizard();
}

/** Moves report step. */
function moveReportStep(direction) {
  const nextStep = state.reportStep + direction;
  if (nextStep < 1 || nextStep > reportStepLabels.length) return;
  if (direction > 0 && !showReportStepErrors(state.reportStep)) return;
  state.reportStep = nextStep;
  renderReportWizard();
}

/** Renders report wizard. */
function renderReportWizard() {
  const form = document.getElementById('reportForm');
  if (!form) return;
  const currentStep = state.reportStep;
  form.querySelectorAll('[data-step-panel]').forEach((panel) => {
    const isActive = Number(panel.dataset.stepPanel) === currentStep;
    panel.hidden = !isActive;
    panel.classList.toggle('is-active', isActive);
    panel.setAttribute('aria-hidden', String(!isActive));
  });
  form.querySelectorAll('[data-step-indicator]').forEach((indicator) => {
    const step = Number(indicator.dataset.stepIndicator);
    indicator.classList.toggle('active', step === currentStep);
    indicator.classList.toggle('complete', step < currentStep);
  });

  const backButton = document.getElementById('reportBackButton');
  const nextButton = document.getElementById('reportNextButton');
  const submitButton = document.getElementById('reportSubmitButton');
  if (!backButton || !nextButton || !submitButton) return;
  backButton.classList.toggle('hidden', currentStep === 1);
  nextButton.classList.toggle(
    'hidden',
    currentStep === reportStepLabels.length,
  );
  submitButton.classList.toggle(
    'hidden',
    currentStep !== reportStepLabels.length,
  );
  if (currentStep === reportStepLabels.length) {
    document.getElementById('reportReview').innerHTML =
      renderReportReview(form);
  }
}

/** Moves report to step. */
function moveReportToStep(step) {
  if (
    !Number.isInteger(step) ||
    step < 1 ||
    step > reportStepLabels.length
  )
    return;
  state.reportStep = step;
  renderReportWizard();
}

/** Shows report step errors. */
function showReportStepErrors(step) {
  const messages = reportStepErrors(step);
  const error = document.getElementById('reportFormError');
  if (!error) return messages.length === 0;
  error.classList.toggle('hidden', messages.length === 0);
  error.querySelector('div').textContent = messages.join(' ');
  return messages.length === 0;
}

/** Collects validation messages for the current reporting step. */
function reportStepErrors(step) {
  const form = document.getElementById('reportForm');
  if (!form) return ['Form laporan tidak tersedia.'];
  const formData = new FormData(form);
  const reporterError = validateReporterContact(formData);
  if (step === 1 && reporterError) return [reporterError];
  if (
    step === 2 &&
    !categoryLabels.includes(
      String(formData.get('category') || '').trim(),
    )
  ) {
    return ['Pilih kategori laporan.'];
  }
  if (
    step === 3 &&
    (state.draftPhotos.length < 1 || state.draftPhotos.length > 5)
  ) {
    return ['Tambahkan 1–5 foto pendukung yang valid.'];
  }
  if (step === 4) {
    const latitudeValue = String(formData.get('latitude') || '').trim();
    const longitudeValue = String(formData.get('longitude') || '').trim();
    const address = String(formData.get('address') || '').trim();
    const latitude = Number(latitudeValue);
    const longitude = Number(longitudeValue);
    if (
      !latitudeValue ||
      !longitudeValue ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      return ['Koordinat lokasi tidak valid.'];
    }
    if (address.length > 200)
      return ['Alamat atau patokan lokasi maksimal 200 karakter.'];
  }
  if (step === 5) {
    const description = String(formData.get('description') || '').trim();
    if (description.length < 10 || description.length > 500)
      return ['Deskripsi harus berisi 10–500 karakter.'];
  }
  return [];
}

/** Validates reporter contact. */
function validateReporterContact(formData) {
  const name = String(formData.get('citizenName') || '').trim();
  const phone = String(formData.get('citizenPhone') || '').trim();
  const email = String(formData.get('citizenEmail') || '').trim();
  const digitCount = phone.replace(/\D/g, '').length;
  if (name.length < 3 || name.length > 100)
    return 'Nama lengkap harus berisi 3–100 karakter.';
  if (digitCount < 8 || digitCount > 15 || !/^[0-9+()\s-]+$/.test(phone))
    return 'Nomor yang bisa dihubungi tidak valid.';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return 'Masukkan alamat email yang valid.';
  return null;
}

/** Renders report review. */
function renderReportReview(form) {
  const formData = new FormData(form);
  const citizenName = String(formData.get('citizenName') || '').trim();
  const citizenPhone = String(formData.get('citizenPhone') || '').trim();
  const citizenEmail = String(formData.get('citizenEmail') || '').trim();
  const category = String(formData.get('category') || 'Belum dipilih');
  const description = String(formData.get('description') || '').trim();
  const address =
    String(formData.get('address') || '').trim() || 'Belum ditambahkan';
  const latitude = Number(formData.get('latitude'));
  const longitude = Number(formData.get('longitude'));
  return [
    '<div class="review-item"><span>Data diri</span><strong>' +
      escapeHtml(citizenName) +
      '</strong><small>' +
      escapeHtml(citizenPhone) +
      ' · ' +
      escapeHtml(citizenEmail) +
      ('</small><button type="button" class="action-link" ' +
        'data-action="report-edit-step" data-step="1">Ubah</button></div>'),
    '<div class="review-item"><span>Kategori</span><strong>' +
      escapeHtml(category) +
      ('</strong><button type="button" class="action-link" ' +
        'data-action="report-edit-step" data-step="2">Ubah</button></div>'),
    '<div class="review-item"><span>Foto pendukung</span><strong>' +
      state.draftPhotos.length +
      (' foto valid</strong><button type="button" class="action-link" ' +
        'data-action="report-edit-step" data-step="3">Ubah</button></div>'),
    '<div class="review-item"><span>Lokasi</span><strong>' +
      (Number.isFinite(latitude) ? latitude.toFixed(5) : '-') +
      ', ' +
      (Number.isFinite(longitude) ? longitude.toFixed(5) : '-') +
      '</strong><small>' +
      escapeHtml(address) +
      ('</small><button type="button" class="action-link" ' +
        'data-action="report-edit-step" data-step="4">Ubah</button></div>'),
    '<div class="review-item"><span>Deskripsi</span><strong>' +
      escapeHtml(description) +
      ('</strong><button type="button" class="action-link" ' +
        'data-action="report-edit-step" data-step="5">Ubah</button></div>'),
  ].join('');
}

/** Moves draft marker. */
function moveDraftMarker(event) {
  if (event.target.closest('button')) return;
  const picker = event.currentTarget;
  const rect = picker.getBoundingClientRect();
  const x = Math.min(
    96,
    Math.max(4, ((event.clientX - rect.left) / rect.width) * 100),
  );
  const y = Math.min(
    86,
    Math.max(14, ((event.clientY - rect.top) / rect.height) * 100),
  );
  const latitude = (-6.45 + (y / 100) * 0.11).toFixed(5);
  const longitude = (106.77 + (x / 100) * 0.12).toFixed(5);
  setDraftLocation(latitude, longitude, x, y);
}

/** Sets draft location. */
function setDraftLocation(latitude, longitude, x, y) {
  const latitudeInput = document.getElementById('reportLatitude');
  const longitudeInput = document.getElementById('reportLongitude');
  const marker = document.getElementById('draftMarker');
  if (!latitudeInput || !longitudeInput || !marker) return;
  latitudeInput.value = Number(latitude).toFixed(5);
  longitudeInput.value = Number(longitude).toFixed(5);
  if (Number.isFinite(x) && Number.isFinite(y)) {
    marker.style.left = `${Math.min(96, Math.max(4, x))}%`;
    marker.style.top = `${Math.min(86, Math.max(14, y))}%`;
  }
}

/** Manages device location. */
function useDeviceLocation() {
  if (!navigator.geolocation) {
    showToast(
      'Lokasi perangkat tidak tersedia. Pilih titik secara manual pada peta.',
    );
    return;
  }
  showToast('Meminta izin lokasi perangkat…');
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const x = ((coords.longitude - 106.77) / 0.12) * 100;
      const y = ((coords.latitude + 6.45) / 0.11) * 100;
      setDraftLocation(coords.latitude, coords.longitude, x, y);
      showToast(
        (
          "Lokasi perangkat berhasil digunakan. Anda masih dapat menggeser " +
          "marker."
        ),
      );
    },
    () =>
      showToast(
        'Lokasi tidak dapat diperoleh. Pilih titik manual pada peta.',
      ),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
  );
}

/** Creates API error. */
function createApiError(code, fields = {}) {
  const definition =
    API_ERROR_CATALOG[code] || API_ERROR_CATALOG.VALIDATION_ERROR;
  const safeFields = Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]) => typeof value === 'string',
    ),
  );
  return {
    error: {
      code,
      message: definition.message,
      requestId: createRequestId(),
      ...(Object.keys(safeFields).length ? { fields: safeFields } : {}),
    },
  };
}

/** Validates report submission. */
function validateReportSubmission(form) {
  const formData = new FormData(form);
  const reporterError = validateReporterContact(formData);
  const category = String(formData.get('category') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const address = String(formData.get('address') || '').trim();
  const latitude = Number(formData.get('latitude'));
  const longitude = Number(formData.get('longitude'));

  if (reporterError)
    return createApiError('REPORTER_CONTACT_INVALID', {
      contact: reporterError,
    });
  if (!categoryLabels.includes(category))
    return createApiError('REPORT_CATEGORY_INVALID', {
      category: 'Pilih kategori laporan.',
    });
  if (state.draftPhotos.length < 1 || state.draftPhotos.length > 5)
    return createApiError('REPORT_PHOTO_REQUIRED', {
      photos: 'Tambahkan 1–5 foto yang valid.',
    });
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return createApiError('LOCATION_INVALID', {
      location: 'Periksa latitude dan longitude laporan.',
    });
  }
  if (address.length > 200)
    return createApiError('VALIDATION_ERROR', {
      address: 'Alamat atau patokan maksimal 200 karakter.',
    });
  if (description.length < 10 || description.length > 500)
    return createApiError('REPORT_DESCRIPTION_INVALID', {
      description: 'Deskripsi harus berisi 10–500 karakter.',
    });
  return null;
}

/** Submits report. */
async function submitReport(form) {
  // Guard ini mencegah klik berulang di prototype; API production tetap harus
  // idempotent.
  if (form.dataset.submitting === 'true') return;
  form.dataset.submitting = 'true';
  const formData = new FormData(form);
  const citizenName = String(formData.get('citizenName') || '').trim();
  const citizenPhone = String(formData.get('citizenPhone') || '').trim();
  const citizenEmail = String(formData.get('citizenEmail') || '').trim();
  const category = String(formData.get('category') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const address = String(formData.get('address') || '').trim();
  const latitude = Number(formData.get('latitude'));
  const longitude = Number(formData.get('longitude'));
  const error = document.getElementById('reportFormError');
  const validationError = validateReportSubmission(form);
  if (validationError) {
    form.dataset.submitting = 'false';
    if (error) {
      error.classList.remove('hidden');
      error.querySelector('div').textContent =
        validationError.error.message;
    }
    showToast(validationError.error.message);
    return;
  }

  const idempotencyKey = state.reportIdempotencyKey || createRequestId();
  if (
    state.reports.some((item) => item.idempotencyKey === idempotencyKey)
  ) {
    form.dataset.submitting = 'false';
    showToast('Laporan ini sudah dikirim.');
    return;
  }

  const now = new Date().toISOString();
  const trackingTicket = generateTrackingTicket();
  const trackingHash = await deriveTrackingHash(trackingTicket);
  const report = {
    id: nextReportId(),
    reporterType: 'PUBLIC_WITH_CONTACT',
    citizenId: null,
    citizenName,
    citizenPhone,
    citizenEmail,
    idempotencyKey,
    category,
    description,
    address,
    latitude,
    longitude,
    priority: null,
    status: 'Menunggu Verifikasi',
    createdAt: now,
    updatedAt: now,
    photoCount: state.draftPhotos.length,
    assignedTo: null,
    agency: null,
    timeline: [
      {
        title: 'Laporan dibuat',
        note: 'Laporan diterima oleh sistem.',
        at: now,
      },
    ],
  };
  state.reports.unshift(report);
  auditEvent('REPORT_CREATED', 'REPORT', report.id, null, {
    category: report.category,
    status: report.status,
    photoCount: report.photoCount,
    hasLocation:
      Number.isFinite(report.latitude) &&
      Number.isFinite(report.longitude),
  });
  saveTrackingCredential(report.id, trackingHash);
  persistReports();
  closeModal();
  openReportSuccess(report, trackingTicket);
}

/** Opens report success. */
function openReportSuccess(report, trackingTicket) {
  state.publicTrackingReportId = report.id;
  openModal(
    '\n' +
      '    <div class="modal-card success-card">\n' +
      '      <div class="modal-header">\n' +
      '        <div><p class="eyebrow" style="margin-bottom:7px">' +
      'Laporan Anda</p><h2>Laporan berhasil dikirim</h2><p>Simpan kode ' +
      'tracking ini untuk memantau perkembangan laporan.</p></div>\n' +
      '        <button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button>\n' +
      '      </div>\n' +
      '      <div class="modal-body">\n' +
      '        <div class="success-mark">✓</div>\n' +
      '        <div class="ticket-card"><span>Kode tracking</span>' +
      '<strong id="createdTicket">' +
      `${escapeHtml(trackingTicket)}` +
      '</strong><button class="button button-outline button-small" ' +
      'data-action="copy-ticket" data-ticket="' +
      `${escapeHtml(trackingTicket)}` +
      '">Salin kode</button></div>\n' +
      '        <div class="success-report-summary"><div><span>Nomor ' +
      'laporan</span><strong>' +
      `${escapeHtml(report.id)}` +
      '</strong></div><div><span>Status awal</span><strong>' +
      `${statusChip(report.status)}` +
      '</strong></div><div><span>Dikirim pada</span><strong>' +
      `${formatDateTime(report.createdAt)}` +
      '</strong></div></div>\n' +
      '        <div class="info-banner"><span>!</span><div>Simpan kode ' +
      'tracking ini dan jangan membagikannya kepada orang lain. Kode ' +
      'ini digunakan untuk melihat perkembangan laporan Anda.</div>' +
      '</div>\n' +
      '        <div class="modal-footer"><button class="button ' +
      'button-outline" data-action="close-modal">Kembali</button>' +
      '<button class="button button-primary" data-action="open-lookup">' +
      'Cek laporan</button></div>\n' +
      '      </div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Opens tracking modal. */
function openTrackingModal(report) {
  state.publicTrackingReportId = report.id;
  const publicAccess = hasActiveTrackingSession(report);
  const publicActions = [];
  if (publicAccess && report.status === 'Menunggu Informasi')
    publicActions.push(
      '<button class="button button-primary" ' +
        'data-action="provide-info" data-report-id="' +
        `${escapeHtml(report.id)}` +
        '">Lengkapi informasi</button>',
    );
  if (
    publicAccess &&
    report.status === 'Selesai' &&
    report.citizenConfirmation !== 'Selesai'
  ) {
    publicActions.push(
      '<button class="button button-primary" ' +
        'data-action="confirm-done" data-report-id="' +
        `${escapeHtml(report.id)}` +
        '">Masalah sudah selesai</button>',
    );
    publicActions.push(
      '<button class="button button-warning" ' +
        'data-action="reopen-report" data-report-id="' +
        `${escapeHtml(report.id)}` +
        '">Masalah belum selesai</button>',
    );
  }
  if (publicAccess && !['Selesai', 'Ditolak'].includes(report.status)) {
    publicActions.push(
      '<button class="button button-outline" ' +
        'data-action="open-follow-up" data-report-id="' +
        `${escapeHtml(report.id)}` +
        '">Ajukan tindak lanjut</button>',
    );
  }
  if (
    publicAccess &&
    report.citizenConfirmation === 'Selesai' &&
    !report.rating
  ) {
    publicActions.push(
      '<button class="button button-outline" data-action="open-rating" ' +
        'data-report-id="' +
        `${escapeHtml(report.id)}` +
        '">Beri rating</button>',
    );
  }
  openModal(
    '\n' +
      '    <div class="modal-card large">\n' +
      '      <div class="modal-header">\n' +
      '        <div><p class="eyebrow" style="margin-bottom:7px">' +
      'Tracking laporan</p><h2>' +
      `${escapeHtml(report.id)}` +
      '</h2><div class="detail-header-meta">' +
      `${statusChip(report.status)}` +
      ' ' +
      `${priorityChip(report.priority)}` +
      '</div></div>\n' +
      '        <button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button>\n' +
      '      </div>\n' +
      '      <div class="detail-section"><div class="detail-grid"><div ' +
      'class="detail-item"><span>Kategori</span><strong>' +
      `${escapeHtml(report.category)}` +
      '</strong></div><div class="detail-item"><span>Dilaporkan</span>' +
      '<strong>' +
      `${formatDate(report.createdAt)}` +
      '</strong></div><div class="detail-item"><span>Lokasi ' +
      'fasilitas</span><strong>' +
      `${escapeHtml(report.address)}` +
      '</strong></div><div class="detail-item"><span>Instansi</span>' +
      '<strong>' +
      `${escapeHtml(report.agency || 'Sedang diarahkan')}` +
      '</strong></div><div class="detail-item"><span>Foto ' +
      'laporan</span><strong>' +
      `${report.photoCount}` +
      ' foto</strong></div><div class="detail-item"><span>Pembaruan ' +
      'terakhir</span><strong>' +
      `${formatDateTime(report.updatedAt)}` +
      '</strong></div></div></div>\n' +
      '      <div class="detail-section"><h3>Deskripsi laporan</h3><p ' +
      'class="detail-description">' +
      `${escapeHtml(report.description)}` +
      '</p></div>\n' +
      '      <div class="detail-section"><h3>Timeline penanganan</h3>' +
      '<div class="timeline">' +
      `${report.timeline.map(timelineItem).join('')}` +
      '</div></div>\n' +
      '      ' +
      `${
        publicActions.length
          ? `<div class="detail-actions">${publicActions.join('')}</div>`
          : ''
      }` +
      '\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Opens info request modal. */
function openInfoRequestModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    report.status !== 'Menunggu Informasi'
  )
    return showToast('Tidak ada informasi tambahan yang diminta.');
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>Lengkapi informasi</h2>' +
      '<p>Tambahkan keterangan agar laporan dapat diperiksa ' +
      'kembali.</p></div><button class="modal-close" ' +
      'data-action="close-modal" aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><div class="info-banner"><span>' +
      '!</span><div>' +
        `${escapeHtml(
          report.verificationReason || 'Admin meminta informasi tambahan.',
        )}` +
      '</div></div><form id="infoForm"><input type="hidden" ' +
      'name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" /><div class="form-field"><label for="infoDescription">' +
      'Keterangan tambahan</label><textarea id="infoDescription" ' +
      'name="description" minlength="10" maxlength="500" required ' +
      'placeholder="Tambahkan detail yang diminta Admin."></textarea>' +
      '</div><div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Kirim informasi</button></div></form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Submits info request. */
function submitInfoRequest(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const description = String(formData.get('description') || '').trim();
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    report.status !== 'Menunggu Informasi' ||
    description.length < 10 ||
    description.length > 500
  )
    return showToast('Keterangan tambahan harus berisi 10–500 karakter.');
  report.description = description;
  transitionReport(
    report.id,
    'Menunggu Verifikasi',
    'Informasi tambahan dari masyarakat diterima.',
  );
}

/** Opens confirmation modal. */
function openConfirmationModal(reportId, isFinished) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    report.status !== 'Selesai'
  ) {
    showToast(
      'Konfirmasi hanya tersedia untuk laporan yang sudah selesai.',
    );
    return;
  }
  state.confirmationPhotos = [];
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>' +
      `${isFinished ? 'Konfirmasi hasil' : 'Laporkan masalah belum selesai'}` +
      '</h2><p>' +
      `${
        isFinished
          ? 'Pastikan hasil pekerjaan sudah sesuai.'
          : 'Berikan alasan agar Supervisor dapat ' + 'meninjau ulang.'
      }` +
      '</p></div><button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><form id="confirmationForm">\n' +
      '        <input type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" />\n' +
      '        <input type="hidden" name="resolved" value="' +
      `${isFinished ? 'true' : 'false'}` +
      '" />\n' +
      '        ' +
      `${
        isFinished
          ? '<div class="info-banner"><span>✓</span><div>Konfirmasi ' +
            'ini menutup tindak lanjut masyarakat untuk laporan ' +
            'tersebut.</div></div>'
          : '<div class="form-field"><label ' +
            'for="confirmationReason">Alasan <span ' +
            'aria-hidden="true">*</span></label>' +
            '<textarea id="confirmationReason" ' +
            'name="reason" minlength="10" ' +
            'maxlength="500" required ' +
            'placeholder="Jelaskan bagian yang masih ' +
            'belum selesai."></textarea></div><div ' +
            'class="form-field" style="margin-top:14p' +
            'x"><label for="confirmationEvidence">' +
            'Foto tambahan (opsional)</label><div ' +
            'class="file-drop"><input ' +
            'id="confirmationEvidence" type="file" ' +
            'accept="image/jpeg,image/png,' +
            'image/webp" multiple /><div><strong>' +
            'Pilih foto kondisi terbaru</strong>' +
            '<span>JPG, PNG, atau WebP · maksimal 5 ' +
            'MB per foto</span></div></div><div ' +
            'id="confirmationPreview" ' +
            'class="photo-preview"></div></div>'
      }` +
      '\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      `${isFinished ? 'button-primary' : 'button-warning'}` +
      '">' +
      `${isFinished ? 'Konfirmasi selesai' : 'Kirim evaluasi'}` +
      '</button></div>\n' +
      '      </form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Submits confirmation. */
function submitConfirmation(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const resolved = formData.get('resolved') === 'true';
  const reason = String(formData.get('reason') || '').trim();
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    report.status !== 'Selesai' ||
    report.citizenConfirmation ||
    !['true', 'false'].includes(String(formData.get('resolved')))
  )
    return showToast('Konfirmasi tidak tersedia untuk laporan ini.');
  if (!resolved && (reason.length < 10 || reason.length > 500))
    return showToast('Alasan harus berisi 10–500 karakter.');

  report.citizenConfirmation = resolved ? 'Selesai' : 'Belum Selesai';
  report.confirmationReason = resolved ? null : reason;
  report.confirmationEvidenceCount = state.confirmationPhotos.length;
  report.updatedAt = new Date().toISOString();
  report.timeline.push({
    title: resolved
      ? 'Hasil dikonfirmasi masyarakat'
      : 'Masyarakat meminta evaluasi ulang',
    note: resolved
      ? 'Masyarakat menyatakan masalah sudah selesai.'
      : reason,
    at: report.updatedAt,
  });
  auditEvent('CITIZEN_CONFIRMATION', 'REPORT', report.id, null, {
    resolved,
    evidenceCount: report.confirmationEvidenceCount,
  });
  addNotification(
    'Konfirmasi masyarakat diterima',
    `${
      report.id
    } ${
      resolved ? 'dikonfirmasi selesai.' : 'memerlukan evaluasi ulang.'
    }`,
    `report:${report.id}:confirmation:${resolved ? 'resolved' : 'unresolved'}`,
  );
  if (!resolved) {
    transitionReport(report.id, 'Menunggu Evaluasi', reason);
    return;
  }
  persistReports();
  if (state.publicTrackingReportId === report.id)
    openTrackingModal(report);
  else {
    closeModal();
    renderApp();
  }
  showToast(
    resolved
      ? 'Terima kasih, hasil telah dikonfirmasi.'
      : 'Laporan dikirim ke antrean evaluasi.',
  );
}

/** Opens evaluation modal. */
function openEvaluationModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    state.role !== 'supervisor' ||
    report.status !== 'Menunggu Evaluasi'
  ) {
    showToast('Laporan belum masuk antrean evaluasi.');
    return;
  }
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>Evaluasi konfirmasi ' +
      'masyarakat</h2><p>' +
      `${escapeHtml(report.id)}` +
      ' dilaporkan belum selesai.</p></div><button class="modal-close" ' +
      'data-action="close-modal" aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><div class="info-banner"><span>' +
      '!</span><div>' +
      `${escapeHtml(
        report.confirmationReason ||
          'Masyarakat meminta laporan ditinjau ' + 'ulang.',
      )}` +
      '</div></div><form id="evaluationForm">\n' +
      '        <input type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" />\n' +
      '        <div class="form-field"><label for="evaluationDecision">' +
      'Keputusan</label><select id="evaluationDecision" ' +
      'name="decision" required><option value="">Pilih ' +
      'keputusan</option><option value="keep">Pertahankan ' +
      'selesai</option><option value="reopen">Buka kembali</option>' +
      '</select></div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="evaluationReason">Alasan keputusan</label><textarea ' +
      'id="evaluationReason" name="reason" minlength="10" ' +
      'maxlength="500" required placeholder="Catat dasar keputusan ' +
      'Supervisor."></textarea></div>\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Simpan evaluasi</button></div>\n' +
      '      </form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Submits evaluation. */
function submitEvaluation(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const decision = String(formData.get('decision') || '');
  const reason = String(formData.get('reason') || '').trim();
  if (
    !report ||
    state.role !== 'supervisor' ||
    !canViewReport(report) ||
    report.status !== 'Menunggu Evaluasi' ||
    !['keep', 'reopen'].includes(decision) ||
    reason.length < 10 ||
    reason.length > 500
  )
    return showToast('Pilih keputusan dan isi alasan 10–500 karakter.');
  report.evaluationReason = reason;
  transitionReport(
    report.id,
    decision === 'reopen' ? 'Dibuka Kembali' : 'Selesai',
    reason,
  );
}

/** Opens verification modal. */
function openVerificationModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    state.role !== 'admin' ||
    report.status !== 'Menunggu Verifikasi'
  ) {
    showToast('Laporan tidak tersedia untuk verifikasi Admin.');
    return;
  }
  openModal(
    '\n' +
      '    <div class="modal-card large">\n' +
      '      <div class="modal-header"><div><h2>Verifikasi laporan</h2>' +
      '<p>Periksa informasi sebelum laporan diarahkan ke instansi.</p>' +
      '</div><button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><div class="detail-section ' +
      'compact-detail"><div class="detail-grid"><div ' +
      'class="detail-item"><span>Nomor</span><strong>' +
      `${escapeHtml(report.id)}` +
      '</strong></div><div class="detail-item"><span>Kategori</span>' +
      '<strong>' +
      `${escapeHtml(report.category)}` +
      '</strong></div><div class="detail-item"><span>Lokasi</span>' +
      '<strong>' +
      `${escapeHtml(report.address)}` +
      '</strong></div><div class="detail-item"><span>Foto</span>' +
      '<strong>' +
      `${report.photoCount}` +
      ' foto</strong></div></div><p class="detail-description">' +
      `${escapeHtml(report.description)}` +
      '</p></div><div class="detail-section"><h3>Kontak pelapor</h3>' +
      '<div class="detail-grid"><div class="detail-item"><span>Nama ' +
      'lengkap</span><strong>' +
      `${escapeHtml(report.citizenName || 'Belum diisi')}` +
      '</strong></div><div class="detail-item"><span>Nomor yang bisa ' +
      'dihubungi</span><strong>' +
      `${escapeHtml(report.citizenPhone || 'Belum diisi')}` +
      '</strong></div><div class="detail-item"><span>Email</span>' +
      '<strong>' +
      `${escapeHtml(report.citizenEmail || 'Belum diisi')}` +
      '</strong></div></div></div><form id="verificationForm">\n' +
      '        <input type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" />\n' +
      '        <div class="form-field"><label ' +
      'for="verificationDecision">Keputusan</label><select ' +
      'id="verificationDecision" name="decision" required><option ' +
      'value="">Pilih keputusan</option><option value="verify">' +
      'Verifikasi laporan</option><option value="request-info">Minta ' +
      'informasi</option><option value="reject">Tolak laporan</option>' +
      '</select></div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="verificationCategory">Kategori</label><select ' +
      'id="verificationCategory" name="category">' +
      `${categoryLabels
        .map(
          (label) =>
            `<option ${label === report.category ? 'selected' : ''}>${
              label
            }</option>`,
        )
        .join('')}` +
      '</select></div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="verificationPriority">Prioritas</label><select ' +
      'id="verificationPriority" name="priority"><option ' +
      `${report.priority === 'Rendah' ? 'selected' : ''}` +
      '>Rendah</option><option ' +
      `${report.priority === 'Sedang' ? 'selected' : ''}` +
      '>Sedang</option><option ' +
      `${report.priority === 'Tinggi' ? 'selected' : ''}` +
      '>Tinggi</option><option ' +
      `${report.priority === 'Darurat' ? 'selected' : ''}` +
      '>Darurat</option></select></div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="verificationReason">Catatan / alasan</label><textarea ' +
      'id="verificationReason" name="reason" maxlength="500" ' +
      'placeholder="Wajib diisi untuk menolak atau meminta informasi.">' +
      '</textarea></div>\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Simpan keputusan</button></div>\n' +
      '      </form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Submits verification. */
function submitVerification(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const decision = String(formData.get('decision') || '');
  const reason = String(formData.get('reason') || '').trim();
  const category = String(formData.get('category') || '');
  const priority = String(formData.get('priority') || '');
  if (
    !report ||
    state.role !== 'admin' ||
    report.status !== 'Menunggu Verifikasi'
  )
    return showToast('Laporan tidak dapat diverifikasi.');
  if (
    !['verify', 'request-info', 'reject'].includes(decision) ||
    !categoryLabels.includes(category) ||
    !['Rendah', 'Sedang', 'Tinggi', 'Darurat'].includes(priority)
  )
    return showToast('Pilihan verifikasi tidak valid.');
  if (['request-info', 'reject'].includes(decision) && reason.length < 10)
    return showToast('Catatan minimal 10 karakter untuk keputusan ini.');
  const previousValues = {
    category: report.category,
    priority: report.priority,
  };
  report.category = category;
  report.priority = priority;
  report.verificationReason = reason || null;
  auditEvent(
    'REPORT_VERIFICATION_DECISION',
    'REPORT',
    report.id,
    previousValues,
    {
      category,
      priority,
      decision,
    },
  );
  const nextStatus =
    decision === 'verify'
      ? 'Terverifikasi'
      : decision === 'request-info'
        ? 'Menunggu Informasi'
        : 'Ditolak';
  if (nextStatus === 'Terverifikasi') calculateSlaTargets(report);
  transitionReport(
    report.id,
    nextStatus,
    reason || statusNote(nextStatus),
  );
}

/** Routes report. */
function routeReport(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    state.role !== 'admin' ||
    report.status !== 'Terverifikasi'
  ) {
    showToast('Laporan belum siap dialihkan ke instansi.');
    return;
  }
  const [agency, division] =
    categoryRouting[report.category] ||
    categoryRouting['Fasilitas lainnya'];
  report.agency = agency;
  report.division = division;
  transitionReport(
    report.id,
    'Dialihkan ke Instansi',
    `Laporan diarahkan ke ${agency}, ${division}.`,
  );
}

/** Opens assignment modal. */
function openAssignmentModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    state.role !== 'admin' ||
    report.status !== 'Dialihkan ke Instansi'
  ) {
    showToast('Laporan belum siap ditugaskan.');
    return;
  }
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>Penugasan laporan</h2>' +
      '<p>Pilih instansi dan petugas yang aktif.</p></div><button ' +
      'class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><form id="assignmentForm">\n' +
      '        <input type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" />\n' +
      '        <div class="form-field"><label for="assignmentAgency">' +
      'Instansi</label><select id="assignmentAgency" name="agency" ' +
      'required><option>Dinas PUPR</option><option>Dinas ' +
      'Perhubungan</option><option>Dinas Lingkungan Hidup</option>' +
      '<option>BPBD</option></select></div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="assignmentDivision">Bidang</label><input ' +
      'id="assignmentDivision" name="division" value="' +
      `${escapeHtml(report.assignedTeam || 'Tim Pemeliharaan Jalan')}` +
      '" required /></div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="assignmentOfficer">Petugas / tim</label><select ' +
      'id="assignmentOfficer" name="officer" required><option ' +
      'value="Dimas Saputra">Dimas Saputra · aktif</option><option ' +
      'value="Siti Rahma">Siti Rahma · aktif</option><option ' +
      'value="Agus Salim">Agus Salim · aktif</option></select></div>\n' +
      '        <div class="form-grid" style="margin-top:14px"><div ' +
      'class="form-field"><label for="assignmentTarget">Target ' +
      'penyelesaian</label><input id="assignmentTarget" name="target" ' +
      'type="datetime-local" required /></div><div class="form-field">' +
      '<label for="assignmentNote">Catatan</label><input ' +
      'id="assignmentNote" name="note" maxlength="200" ' +
      'placeholder="Instruksi singkat" /></div></div>\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Tugaskan</button></div>\n' +
      '      </form></div>\n' +
      '    </div>\n' +
      '  ',
  );
  const target = document.getElementById('assignmentTarget');
  if (target)
    target.value = new Date(Date.now() + 3 * 86400000)
      .toISOString()
      .slice(0, 16);
  const agency = document.getElementById('assignmentAgency');
  if (agency && report.agency) agency.value = report.agency;
}

/** Submits assignment. */
function submitAssignment(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const target = new Date(String(formData.get('target') || ''));
  const agency = String(formData.get('agency') || '');
  const division = String(formData.get('division') || '').trim();
  const officer = String(formData.get('officer') || '');
  const allowedAgencies = [
    'Dinas PUPR',
    'Dinas Perhubungan',
    'Dinas Lingkungan Hidup',
    'BPBD',
  ];
  if (
    !report ||
    state.role !== 'admin' ||
    report.status !== 'Dialihkan ke Instansi' ||
    !allowedAgencies.includes(agency) ||
    !division ||
    division.length > 150 ||
    !activeOfficers.includes(officer) ||
    Number.isNaN(target.getTime()) ||
    target.getTime() <= Date.now()
  )
    return showToast('Lengkapi data penugasan yang valid.');
  const previousAssignment = {
    agency: report.agency || null,
    division: report.division || null,
    officer: report.assignedTo || null,
    target: report.targetCompletionAt || null,
  };
  report.agency = agency;
  report.division = division;
  report.assignedTo = officer;
  report.assignedTeam = division;
  report.targetCompletionAt = target.toISOString();
  report.assignedAt = new Date().toISOString();
  report.assignmentNote = String(formData.get('note') || '').trim();
  auditEvent(
    'ASSIGNMENT_CHANGED',
    'REPORT',
    report.id,
    previousAssignment,
    {
      agency,
      division,
      officer,
      target: report.targetCompletionAt,
    },
  );
  transitionReport(
    report.id,
    'Dijadwalkan',
    `Ditugaskan kepada ${report.assignedTo} · ${report.assignedTeam}.`,
  );
}

/** Opens work result modal. */
function openWorkResultModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    state.role !== 'officer' ||
    !['Sedang Ditangani'].includes(report.status) ||
    report.assignedTo !== roleConfig.officer.name
  ) {
    showToast('Tugas belum siap menerima hasil pekerjaan.');
    return;
  }
  state.workPhotos = { before: [], progress: [], after: [] };
  openModal(
    '\n' +
      '    <div class="modal-card large">\n' +
      '      <div class="modal-header"><div><h2>Dokumentasi ' +
      'pekerjaan</h2><p>' +
      `${escapeHtml(report.id)}` +
      ' · foto after minimal satu.</p></div><button ' +
      'class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><form id="workResultForm">\n' +
      '        <input type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" />\n' +
      '        <div class="form-grid"><div class="form-field"><label ' +
      'for="workBefore">Before</label><input id="workBefore" ' +
      'type="file" accept="image/jpeg,image/png,image/webp" multiple />' +
      '<div id="workBeforePreview" class="photo-preview"></div></div>' +
      '<div class="form-field"><label for="workProgress">' +
      'Process</label><input id="workProgress" type="file" ' +
      'accept="image/jpeg,image/png,image/webp" multiple /><div ' +
      'id="workProgressPreview" class="photo-preview"></div></div><div ' +
      'class="form-field full"><label for="workAfter">After <span ' +
      'aria-hidden="true">*</span></label><input id="workAfter" ' +
      'type="file" accept="image/jpeg,image/png,image/webp" multiple />' +
      '<div id="workAfterPreview" class="photo-preview"></div></div>' +
      '</div>\n' +
      '        <div class="form-field" style="margin-top:14px"><label ' +
      'for="workNote">Catatan hasil</label><textarea id="workNote" ' +
      'name="note" minlength="10" maxlength="500" required ' +
      'placeholder="Jelaskan tindakan yang sudah dilakukan.">' +
      '</textarea></div>\n' +
      '        <div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary">Kirim untuk verifikasi</button></div>\n' +
      '      </form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Submits work result. */
function submitWorkResult(form) {
  const report = state.reports.find(
    (item) => item.id === new FormData(form).get('reportId'),
  );
  const note = String(new FormData(form).get('note') || '').trim();
  if (
    !report ||
    state.role !== 'officer' ||
    report.assignedTo !== roleConfig.officer.name ||
    report.status !== 'Sedang Ditangani'
  )
    return showToast('Tugas tidak dapat diperbarui.');
  if (note.length < 10 || note.length > 500)
    return showToast('Catatan hasil harus berisi 10–500 karakter.');
  if (!state.workPhotos.after.length)
    return showToast('Tambahkan minimal satu foto after.');
  report.workResult = {
    beforeCount: state.workPhotos.before.length,
    progressCount: state.workPhotos.progress.length,
    afterCount: state.workPhotos.after.length,
    note,
  };
  transitionReport(
    report.id,
    'Menunggu Verifikasi Hasil',
    'Dokumentasi pekerjaan dikirim untuk pemeriksaan Supervisor.',
  );
}

/** Opens result verification modal. */
function openResultVerificationModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    state.role !== 'supervisor' ||
    report.status !== 'Menunggu Verifikasi Hasil'
  ) {
    showToast('Hasil pekerjaan belum masuk antrean verifikasi.');
    return;
  }
  const result = report.workResult || {};
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>Verifikasi hasil ' +
      'pekerjaan</h2><p>' +
      `${escapeHtml(report.id)}` +
      ' · bandingkan dokumentasi sebelum menyetujui.</p></div><button ' +
      'class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><div class="detail-grid ' +
      'compact-detail"><div class="detail-item"><span>Before</span>' +
      '<strong>' +
      `${result.beforeCount || 0}` +
      ' foto</strong></div><div class="detail-item"><span>' +
      'Process</span><strong>' +
      `${result.progressCount || 0}` +
      ' foto</strong></div><div class="detail-item"><span>After</span>' +
      '<strong>' +
      `${result.afterCount || 0}` +
      ' foto</strong></div></div><div class="info-banner"><span>' +
      'i</span><div>' +
      `${escapeHtml(result.note || 'Catatan pekerjaan belum tersedia.')}` +
      '</div></div><form id="resultVerificationForm"><input ' +
      'type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" /><div class="form-field"><label for="resultDecision">' +
      'Keputusan</label><select id="resultDecision" name="decision" ' +
      'required><option value="">Pilih keputusan</option><option ' +
      'value="approve">Setujui hasil</option><option value="reject">' +
      'Minta perbaikan</option></select></div><div class="form-field" ' +
      'style="margin-top:14px"><label for="resultReason">Alasan / ' +
      'catatan</label><textarea id="resultReason" name="reason" ' +
      'minlength="10" maxlength="500" placeholder="Wajib diisi bila ' +
      'meminta perbaikan."></textarea></div><div class="modal-footer">' +
      '<button type="button" class="button button-outline" ' +
      'data-action="close-modal">Batal</button><button type="submit" ' +
      'class="button button-primary">Simpan keputusan</button></div>' +
      '</form></div>\n' +
      '    </div>\n' +
      '  ',
  );
  document
    .getElementById('resultVerificationForm')
    .addEventListener('submit', (event) => {
      event.preventDefault();
      const formData = new FormData(event.target);
      const decision = String(formData.get('decision') || '');
      const reason = String(formData.get('reason') || '').trim();
      if (!decision || (decision === 'reject' && reason.length < 10))
        return showToast(
          (
            "Pilih keputusan dan isi alasan minimal 10 karakter jika " +
            "meminta perbaikan."
          ),
        );
      const current = state.reports.find((item) => item.id === reportId);
      if (current)
        current.verificationReason =
          reason || 'Hasil pekerjaan disetujui Supervisor.';
      transitionReport(
        reportId,
        decision === 'approve' ? 'Selesai' : 'Perlu Perbaikan',
        reason || 'Hasil pekerjaan disetujui Supervisor.',
      );
    });
}

/** Opens follow up modal. */
function openFollowUpModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (!report || !hasActiveTrackingSession(report))
    return showToast(
      'Buka laporan menggunakan kode tracking terlebih dahulu.',
    );
  const remaining = followUpCooldownRemaining(report);
  openModal(
    '\n' +
      '    <div class="modal-card">\n' +
      '      <div class="modal-header"><div><h2>Ajukan tindak ' +
      'lanjut</h2><p>Berikan informasi terbaru tentang kondisi di ' +
      'lokasi.</p></div><button class="modal-close" ' +
      'data-action="close-modal" aria-label="Tutup">×</button></div>\n' +
      '      <div class="modal-body"><form id="followUpForm"><input ' +
      'type="hidden" name="reportId" value="' +
      `${escapeHtml(report.id)}` +
      '" /><div class="form-field"><label for="followUpReason">' +
      'Alasan</label><select id="followUpReason" name="reason" ' +
      'required><option value="">Pilih alasan</option><option>Belum ' +
      'ditangani</option><option>Kerusakan memburuk</option><option>' +
      'Berbahaya</option><option>Mengganggu lalu lintas</option>' +
      '<option>Mengakibatkan banjir</option><option>Lainnya</option>' +
      '</select></div><div class="form-field" style="margin-top:14px">' +
      '<label for="followUpNote">Keterangan</label><textarea ' +
      'id="followUpNote" name="note" minlength="10" maxlength="500" ' +
      'placeholder="Tambahkan kondisi terbaru di lokasi." required>' +
      '</textarea></div><div class="form-help" style="margin-top:10px">' +
      `${
        remaining
          ? `Tindak lanjut berikutnya tersedia dalam ${remaining}.`
          : 'Cooldown tindak lanjut: 24 jam.'
      }` +
      '</div><div class="modal-footer"><button type="button" ' +
      'class="button button-outline" data-action="close-modal">' +
      'Batal</button><button type="submit" class="button ' +
      'button-primary" ' +
      `${remaining ? 'disabled' : ''}` +
      '>Kirim tindak lanjut</button></div></form></div>\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Submits follow up. */
function submitFollowUp(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const reason = String(formData.get('reason') || '').trim();
  const note = String(formData.get('note') || '').trim();
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    !followUpReasons.includes(reason) ||
    note.length < 10 ||
    note.length > 500
  )
    return showToast('Pilih alasan dan isi keterangan 10–500 karakter.');
  if (followUpCooldownRemaining(report))
    return showToast(
      'Tindak lanjut berikutnya baru dapat diajukan setelah 24 jam.',
    );
  if (['Selesai', 'Ditolak'].includes(report.status))
    return showToast(
      'Tindak lanjut tidak tersedia untuk status laporan ini.',
    );
  report.lastFollowUpAt = new Date().toISOString();
  report.followUpReason = reason;
  report.followUpNote = note;
  report.updatedAt = new Date().toISOString();
  report.timeline.push({
    title: 'Tindak lanjut diajukan',
    note,
    at: report.updatedAt,
  });
  report.followUps = [
    ...(report.followUps || []),
    { reason, description: note, createdAt: report.updatedAt },
  ];
  auditEvent('FOLLOW_UP_CREATED', 'REPORT', report.id, null, {
    reason,
    status: report.status,
  });
  addNotification(
    'Tindak lanjut baru',
    `${report.id} memiliki pembaruan dari masyarakat.`,
    `report:${report.id}:follow-up:${report.lastFollowUpAt}`,
  );
  persistReports();
  openTrackingModal(report);
  showToast('Tindak lanjut berhasil dikirim.');
}

/** Opens rating modal. */
function openRatingModal(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    report.status !== 'Selesai' ||
    report.citizenConfirmation !== 'Selesai' ||
    report.rating
  )
    return showToast('Rating belum tersedia untuk laporan ini.');
  openModal(
    '\n' +
      '    <div class="modal-card"><div class="modal-header"><div><h2>' +
      'Beri rating</h2><p>Bagaimana pengalaman Anda setelah laporan ' +
      'ditangani?</p></div><button class="modal-close" ' +
      'data-action="close-modal" aria-label="Tutup">×</button></div>' +
      '<div class="modal-body"><form id="ratingForm"><input ' +
      'type="hidden" name="reportId" value="' +
      `${escapeHtml(reportId)}` +
      '" /><div class="form-field"><label for="ratingScore">Nilai ' +
      'layanan</label><select id="ratingScore" name="score" required>' +
      '<option value="">Pilih nilai</option><option value="5">5 — ' +
      'Sangat baik</option><option value="4">4 — Baik</option><option ' +
      'value="3">3 — Cukup</option><option value="2">2 — ' +
      'Kurang</option><option value="1">1 — Sangat kurang</option>' +
      '</select></div><div class="form-field" style="margin-top:14px">' +
      '<label for="ratingComment">Komentar (opsional)</label><textarea ' +
      'id="ratingComment" name="comment" maxlength="500" ' +
      'placeholder="Bagikan masukan Anda."></textarea></div><div ' +
      'class="modal-footer"><button type="button" class="button ' +
      'button-outline" data-action="close-modal">Batal</button><button ' +
      'type="submit" class="button button-primary">Simpan ' +
      'rating</button></div></form></div></div>\n' +
      '  ',
  );
}

/** Submits rating. */
function submitRating(form) {
  const formData = new FormData(form);
  const report = state.reports.find(
    (item) => item.id === formData.get('reportId'),
  );
  const score = Number(formData.get('score'));
  const comment = String(formData.get('comment') || '').trim();
  if (
    !report ||
    !hasActiveTrackingSession(report) ||
    report.status !== 'Selesai' ||
    report.citizenConfirmation !== 'Selesai' ||
    report.rating ||
    !Number.isInteger(score) ||
    score < 1 ||
    score > 5 ||
    comment.length > 500
  )
    return showToast('Rating tidak valid atau sudah pernah diberikan.');
  report.rating = score;
  report.ratingComment = comment;
  report.updatedAt = new Date().toISOString();
  auditEvent('REPORT_RATED', 'REPORT', report.id, null, {
    score,
    hasComment: Boolean(comment),
  });
  persistReports();
  openTrackingModal(report);
  showToast('Terima kasih untuk rating Anda.');
}

/** Opens report detail. */
function openReportDetail(reportId) {
  const report = state.reports.find((item) => item.id === reportId);
  if (!report || !canViewReport(report))
    return showToast('Laporan tidak tersedia dalam ruang kerja ini.');
  const actionButtons = getReportActions(report);
  openModal(
    '\n' +
      '    <div class="modal-card large">\n' +
      '      <div class="modal-header">\n' +
      '        <div><p class="eyebrow" style="margin-bottom:7px">' +
      'Detail laporan</p><h2>' +
      `${escapeHtml(report.id)}` +
      '</h2><div class="detail-header-meta">' +
      `${statusChip(report.status)}` +
      ' ' +
      `${priorityChip(report.priority)}` +
      '</div></div>\n' +
      '        <button class="modal-close" data-action="close-modal" ' +
      'aria-label="Tutup">×</button>\n' +
      '      </div>\n' +
      '      <div class="detail-section"><div class="detail-grid"><div ' +
      'class="detail-item"><span>Kategori</span><strong>' +
      `${escapeHtml(report.category)}` +
      '</strong></div><div class="detail-item"><span>Dibuat</span>' +
      '<strong>' +
      `${formatDateTime(report.createdAt)}` +
      '</strong></div><div class="detail-item"><span>Lokasi</span>' +
      '<strong>' +
      `${escapeHtml(report.address)}` +
      '</strong></div><div class="detail-item"><span>Penanggung ' +
      'jawab</span><strong>' +
      `${escapeHtml(report.assignedTo || 'Belum ditugaskan')}` +
      '</strong></div><div class="detail-item"><span>Instansi</span>' +
      '<strong>' +
      `${escapeHtml(report.agency || 'Menunggu routing')}` +
      '</strong></div><div class="detail-item"><span>Target ' +
      'selesai</span><strong>' +
      `${
        report.targetCompletionAt
          ? formatDateTime(report.targetCompletionAt)
          : 'Belum ditetapkan'
      }` +
      '</strong></div><div class="detail-item"><span>Foto ' +
      'pendukung</span><strong>' +
      `${report.photoCount}` +
      ' foto</strong></div><div class="detail-item"><span>Status ' +
      'konfirmasi</span><strong>' +
      `${escapeHtml(report.citizenConfirmation || 'Belum ada')}` +
      '</strong></div></div></div>\n' +
      '      <div class="detail-section"><h3>Kontak pelapor</h3><div ' +
      'class="detail-grid"><div class="detail-item"><span>Nama ' +
      'lengkap</span><strong>' +
      `${escapeHtml(report.citizenName || 'Belum diisi')}` +
      '</strong></div><div class="detail-item"><span>Nomor yang bisa ' +
      'dihubungi</span><strong>' +
      `${escapeHtml(report.citizenPhone || 'Belum diisi')}` +
      '</strong></div><div class="detail-item"><span>Email</span>' +
      '<strong>' +
      `${escapeHtml(report.citizenEmail || 'Belum diisi')}` +
      '</strong></div></div></div>\n' +
      '      <div class="detail-section"><h3>Deskripsi</h3><p ' +
      'class="detail-description">' +
      `${escapeHtml(report.description)}` +
      '</p></div>\n' +
      '      ' +
      `${
        report.workResult
          ? '<div class="detail-section"><h3>Dokumentasi pekerjaan</h3><p ' +
            'class="detail-description">' +
            `${escapeHtml(report.workResult.note)}` +
            ' · ' +
            `${report.workResult.afterCount}` +
            ' foto after.</p></div>'
          : ''
      }` +
      '\n' +
      '      <div class="detail-section"><h3>Perjalanan laporan</h3>' +
      '<div class="timeline">' +
      `${report.timeline.map(timelineItem).join('')}` +
      '</div></div>\n' +
      '      ' +
      `${actionButtons ? `<div class="detail-actions">${
        actionButtons
      }</div>` : ''}` +
      '\n' +
      '    </div>\n' +
      '  ',
  );
}

/** Returns report actions. */
function getReportActions(report) {
  const id = escapeHtml(report.id);
  const actions = [];
  if (state.role === 'admin' && report.status === 'Menunggu Verifikasi')
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="verify-report" data-report-id="' +
        `${id}` +
        '">Periksa laporan</button>',
    );
  if (state.role === 'admin' && report.status === 'Terverifikasi')
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="route-report" data-report-id="' +
        `${id}` +
        '">Teruskan ke instansi</button>',
    );
  if (state.role === 'admin' && report.status === 'Dialihkan ke Instansi')
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="assign-report" data-report-id="' +
        `${id}` +
        '">Tugaskan petugas</button>',
    );
  if (
    state.role === 'officer' &&
    ['Dijadwalkan', 'Dibuka Kembali', 'Perlu Perbaikan'].includes(
      report.status,
    )
  )
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="start-inspection" data-report-id="' +
        `${id}` +
        '">Mulai pemeriksaan</button>',
    );
  if (
    state.role === 'officer' &&
    report.status === 'Pemeriksaan Lapangan'
  )
    actions.push(
      '<button class="button button-primary" data-action="start-work" ' +
        'data-report-id="' +
        `${id}` +
        '">Mulai penanganan</button>',
    );
  if (state.role === 'officer' && report.status === 'Sedang Ditangani')
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="submit-result" data-report-id="' +
        `${id}` +
        '">Kirim hasil pekerjaan</button>',
    );
  if (
    state.role === 'supervisor' &&
    report.status === 'Menunggu Verifikasi Hasil'
  ) {
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="approve-result" data-report-id="' +
        `${id}` +
        '">Setujui hasil</button>',
    );
    actions.push(
      '<button class="button button-warning" ' +
        'data-action="request-revision" data-report-id="' +
        `${id}` +
        '">Minta perbaikan</button>',
    );
  }
  if (
    state.role === 'supervisor' &&
    report.status === 'Menunggu Evaluasi'
  )
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="evaluate-report" data-report-id="' +
        `${id}` +
        '">Evaluasi konfirmasi</button>',
    );
  if (
    hasActiveTrackingSession(report) &&
    report.status === 'Selesai' &&
    !report.citizenConfirmation
  ) {
    actions.push(
      '<button class="button button-primary" ' +
        'data-action="confirm-done" data-report-id="' +
        `${id}` +
        '">Masalah sudah selesai</button>',
    );
    actions.push(
      '<button class="button button-warning" ' +
        'data-action="reopen-report" data-report-id="' +
        `${id}` +
        '">Masalah belum selesai</button>',
    );
  }
  return actions.join('');
}

/** Checks permission to view report. */
function canViewReport(report) {
  if (hasActiveTrackingSession(report)) return true;
  if (!state.loggedIn) return false;
  if (state.role === 'officer')
    return report.assignedTo === roleConfig.officer.name;
  return ['admin', 'supervisor'].includes(state.role);
}

/** Updates the demo report status and records the workflow transition. */
function transitionReport(reportId, nextStatus, customNote) {
  const report = state.reports.find((item) => item.id === reportId);
  if (!report) return;
  const publicTrackingAccess =
    hasActiveTrackingSession(report) ||
    state.publicTrackingReportId === report.id;
  const actionRole = publicTrackingAccess ? 'public' : state.role;
  if (!canViewReport(report) && !publicTrackingAccess) {
    showToast('Anda tidak memiliki akses ke laporan ini.');
    return;
  }
  if (!canTransition(actionRole, report.status, nextStatus)) {
    showToast('Aksi ini tidak tersedia untuk role atau status saat ini.');
    return;
  }

  const previousStatus = report.status;
  const previousValues = {
    status: report.status,
    priority: report.priority,
    assignedTo: report.assignedTo || null,
  };
  report.status = nextStatus;
  report.updatedAt = new Date().toISOString();
  applyTransitionTimestamps(report, nextStatus, report.updatedAt);
  const note = customNote || statusNote(nextStatus);
  report.timeline.push({
    fromStatus: previousStatus,
    toStatus: nextStatus,
    title: statusTimelineTitle(nextStatus),
    note,
    actor: publicTrackingAccess
      ? 'Masyarakat'
      : roleConfig[state.role].label,
    at: report.updatedAt,
  });
  auditEvent(
    'REPORT_STATUS_CHANGED',
    'REPORT',
    report.id,
    previousValues,
    {
      status: report.status,
      priority: report.priority,
      assignedTo: report.assignedTo || null,
    },
  );
  addNotification(
    'Status laporan diperbarui',
    `${report.id} sekarang ${nextStatus}.`,
    `report:${report.id}:status:${nextStatus}`,
  );
  persistReports();
  closeModal();
  renderApp();
  showToast(`${report.id} diperbarui menjadi ${nextStatus}.`);
}

/** Checks permission to transition. */
function canTransition(role, currentStatus, nextStatus) {
  return (
    transitionRules[role]?.[currentStatus]?.includes(nextStatus) || false
  );
}

/** Applies transition timestamps. */
function applyTransitionTimestamps(report, nextStatus, timestamp) {
  if (nextStatus === 'Terverifikasi') report.verifiedAt = timestamp;
  if (
    nextStatus === 'Pemeriksaan Lapangan' ||
    nextStatus === 'Sedang Ditangani'
  )
    report.startedAt = report.startedAt || timestamp;
  if (nextStatus === 'Menunggu Verifikasi Hasil')
    report.workSubmittedAt = timestamp;
  if (nextStatus === 'Selesai') {
    report.completedAt = timestamp;
    report.verifiedCompletedAt = timestamp;
    report.isOverdue = false;
  }
  if (nextStatus === 'Dibuka Kembali')
    report.reopenedCount = (report.reopenedCount || 0) + 1;
}

/**
 * Changes the active view and updates the browser state used for navigation.
 */
function navigate(page) {
  state.page = page;
  state.searchTerm = '';
  state.reportPage = 1;
  if (page !== 'reports') state.filter = 'all';
  renderApp();
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.remove('open');
  const content = document.getElementById('appContent');
  if (content) content.focus({ preventScroll: true });
}

/** Shows app. */
function showApp() {
  document.getElementById('landingView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');
  renderApp();
}

/** Shows landing. */
function showLanding() {
  closeModal();
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('landingView').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Ends the current session and clears its client credentials. */
function logout() {
  state.loggedIn = false;
  state.page = 'dashboard';
  state.publicTrackingReportId = null;
  state.reportStep = 1;
  closeModal();
  showLanding();
  showToast('Anda telah keluar dari sesi demo.');
}

/** Renders app. */
function renderApp() {
  const renderStartedAt = performance.now();
  refreshOverdueFlags();
  const role = roleConfig[state.role];
  document.getElementById('roleSelect').value = state.role;
  document.getElementById('userAvatar').textContent = role.initials;
  document.getElementById('userName').textContent = role.name;
  document.getElementById('userRoleLabel').textContent = role.label;
  document.getElementById('sidebarRole').textContent = role.label;
  renderNav();
  const content = document.getElementById('appContent');
  if (state.page === 'dashboard') content.innerHTML = renderDashboard();
  else if (
    [
      'reports',
      'assignments',
      'history',
      'overdue',
      'highPriority',
      'escalations',
      'verification',
    ].includes(state.page)
  )
    content.innerHTML = renderReportPage();
  else if (state.page === 'map') content.innerHTML = renderMapPage();
  else if (state.page === 'notifications')
    content.innerHTML = renderNotificationsPage();
  else if (state.page === 'profile')
    content.innerHTML = renderProfilePage();
  else if (state.page === 'master')
    content.innerHTML = renderMasterPage();
  else if (state.page === 'recap') content.innerHTML = renderRecapPage();
  else if (state.page === 'performance')
    content.innerHTML = renderPerformancePage();
  else if (state.page === 'security')
    content.innerHTML = renderSecurityPage();
  else if (state.page === 'audit') content.innerHTML = renderAuditPage();
  else content.innerHTML = renderDashboard();
  document.getElementById('notificationBadge').textContent =
    unreadNotifications();
  performanceSnapshot.lastRenderMs =
    Math.round((performance.now() - renderStartedAt) * 100) / 100;
  performanceSnapshot.lastRenderedRows = visibleReports().length;
  performanceSnapshot.lastRenderedAt = new Date().toISOString();
}

/** Renders nav. */
function renderNav() {
  const nav = document.getElementById('appNav');
  nav.innerHTML = roleConfig[state.role].nav
    .map(
      (group) => `
    <div class="nav-section-label">${group.section}</div>
    ${group.items
      .map(([page, label, icon, badge]) => {
        const action =
          page === 'start-report' ? 'start-report' : 'navigate';
        const active = page === state.page ? 'active' : '';
        return (
          '<button class="nav-item ' +
          `${active}` +
          '" data-action="' +
          `${action}` +
          '" ' +
          `${action === 'navigate' ? `data-page="${page}"` : ''}` +
          '><span class="nav-item-icon">' +
          `${icon}` +
          '</span><span>' +
          `${label}` +
          '</span>' +
          `${badge ? `<span class="nav-item-badge">${badge}</span>` : ''}` +
          '</button>'
        );
      })
      .join('')}
  `,
    )
    .join('');
}

/** Renders dashboard. */
function renderDashboard() {
  const role = state.role;
  const copy = {
    citizen: [
      'Selamat pagi, Raka.',
      'Pantau laporan fasilitas umum yang Anda kirim dari satu tempat.',
    ],
    admin: [
      'Selamat datang, Ayu.',
      'Ada beberapa laporan yang perlu diperiksa dan diarahkan hari ini.',
    ],
    officer: [
      'Selamat pagi, Dimas.',
      'Berikut pekerjaan yang perlu Anda selesaikan di lapangan.',
    ],
    supervisor: [
      'Selamat datang, Bima.',
      (
        "Pantau kualitas penanganan, SLA, dan pekerjaan yang menunggu " +
        "verifikasi."
      ),
    ],
  }[role];
  const stats = dashboardStats(role);
  const list = visibleReports().slice(0, 4);
  const primaryAction =
    role === 'citizen'
      ? '<button class="button button-primary" ' +
        'data-action="start-report">Buat laporan baru <span>↗</span>' +
        '</button>'
      : '';
  const dashboardPanelTitle =
    role === 'citizen'
      ? 'Laporan terbaru'
      : role === 'officer'
        ? 'Tugas yang perlu ditindaklanjuti'
        : 'Aktivitas laporan terbaru';
  return (
    '<div class="content-inner">\n' +
    '    <div class="app-page-header"><div><h1 ' +
    'class="app-page-title">' +
    `${copy[0]}` +
    '</h1><p class="app-page-subtitle">' +
    `${copy[1]}` +
    '</p></div><div class="app-header-actions">' +
    `${primaryAction}` +
    '</div></div>\n' +
    '    <div class="info-banner"><span>i</span><div>Mode prototype ' +
    'lokal aktif. Perubahan yang Anda lakukan tersimpan pada browser ' +
    'ini untuk melihat alur SIPFAS.</div></div>\n' +
    '    <div class="stats-grid">' +
    `${stats.map(statCard).join('')}` +
    '</div>\n' +
    '    <div class="dashboard-grid">\n' +
    '      <section class="panel"><div class="panel-header"><div><h2>' +
    `${dashboardPanelTitle}` +
    '</h2><p>Pembaruan terakhir dari laporan yang masuk.</p></div>' +
    '<button class="panel-link" data-action="navigate" data-page="' +
    `${role === 'citizen' ? 'reports' : 'reports'}` +
    '">Lihat semua →</button></div><div class="report-list">' +
    `${
      list.length
        ? list.map(reportRow).join('')
        : emptyState(
            'Belum ada laporan',
            'Laporan yang relevan akan muncul di ' + 'sini.',
          )
    }` +
    '</div></section>\n' +
    '      <div class="dashboard-side">' +
    `${
      role === 'citizen'
        ? '<section class="quick-card"><p class="eyebrow">Pelaporan yang ' +
          'baik</p><h2>Informasi lengkap mempercepat tindak lanjut.</h2><p>' +
          'Tambahkan foto yang jelas, lokasi tepat, dan patokan yang mudah ' +
          'ditemukan petugas.</p><button class="button button-light" ' +
          'data-action="start-report">Buat laporan</button></section>'
        : renderRoleQuickPanel(role)
    }` +
    '</div>\n' +
    '    </div>\n' +
    '  </div>'
  );
}

/** Renders role quick panel. */
function renderRoleQuickPanel(role) {
  const lines =
    role === 'admin'
      ? [
          ['Menunggu verifikasi', '6 laporan'],
          ['Terlambat', '3 laporan'],
          ['Follow-up baru', '4 laporan'],
        ]
      : role === 'officer'
        ? [
            ['Tugas hari ini', '4 laporan'],
            ['Prioritas tinggi', '2 laporan'],
            ['Target terdekat', 'Hari ini, 16.00'],
          ]
        : [
            ['SLA tepat waktu', '86%'],
            ['Perlu eskalasi', '2 laporan'],
            ['Menunggu verifikasi', '2 laporan'],
          ];
  return (
    '<section class="panel"><div class="panel-header"><div><h2>' +
    'Ringkasan hari ini</h2><p>Perlu perhatian sebelum akhir ' +
    'hari.</p></div></div><div style="padding:5px 21px 13px">' +
    `${lines
      .map(
        ([label, value]) =>
          `<div class="metric-line"><strong>${label}</strong><span>${
            value
          }</span></div>`,
      )
      .join('')}` +
    '</div></section>'
  );
}

/** Renders report page. */
function renderReportPage() {
  const reportTitle =
    state.role === 'citizen'
      ? 'Laporan saya'
      : state.role === 'officer'
        ? 'Laporan tugas'
        : 'Semua laporan';
  const titleMap = {
    reports: [
      reportTitle,
      'Laporan yang dapat Anda akses sesuai ruang kerja.',
    ],
    assignments: [
      state.role === 'admin' ? 'Penugasan' : 'Tugas saya',
      'Daftar pekerjaan berdasarkan tanggung jawab Anda.',
    ],
    history: [
      'Riwayat tugas',
      'Pekerjaan yang sudah dikirim atau selesai.',
    ],
    overdue: [
      'Laporan terlambat',
      'Laporan yang melewati target penyelesaian.',
    ],
    highPriority: [
      'Prioritas tinggi',
      'Laporan yang perlu perhatian lebih cepat.',
    ],
    escalations: [
      'Perlu eskalasi',
      'Laporan yang membutuhkan keputusan Supervisor.',
    ],
    verification: [
      'Verifikasi hasil',
      'Hasil pekerjaan yang menunggu pemeriksaan.',
    ],
  };
  const [title, subtitle] = titleMap[state.page] || titleMap.reports;
  const paginated = paginateReports(getPageReports());
  const list = paginated.items;
  const isCitizen = state.role === 'citizen';
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">' +
    `${title}` +
    '</h1><p class="app-page-subtitle">' +
    `${subtitle}` +
    '</p></div>' +
    `${
      isCitizen
        ? '<button class="button button-primary" ' +
          'data-action="start-report">Buat laporan ' +
          'baru <span>↗</span></button>'
        : ''
    }` +
    '</div>\n' +
    '    <div class="content-toolbar"><div class="filter-group">' +
    `${['all', 'active', 'done', 'overdue']
      .map(
        (filter) =>
          '<button class="filter-button ' +
          `${state.filter === filter ? 'active' : ''}` +
          '" data-action="filter-reports" data-filter="' +
          `${filter}` +
          '">' +
          `${filterLabel(filter)}` +
          '</button>',
      )
      .join('')}` +
    '</div><label class="search-box"><span>⌕</span><input ' +
    'data-action="search-reports" value="' +
    `${escapeHtml(state.searchTerm)}` +
    '" placeholder="Cari nomor, kategori, lokasi..." ' +
    'aria-label="Cari laporan" /></label></div>\n' +
    '    <section class="panel table-wrap"><table class="data-table">' +
    '<thead><tr><th>Nomor laporan</th><th>Kategori & lokasi</th><th>' +
    'Status</th><th>Prioritas</th><th>Diperbarui</th><th></th></tr>' +
    '</thead><tbody id="reportTableBody">' +
    `${
      list.length
        ? renderTableRows(list)
        : `<tr><td colspan="6">${emptyState(
            'Tidak ada laporan yang cocok',
            'Coba ubah filter atau kata pencarian.',
          )}</td></tr>`
    }` +
    '</tbody></table></section>\n' +
    '    <div id="reportPagination">' +
    `${renderPagination(paginated)}` +
    '</div>\n' +
    '  </div>'
  );
}

/** Renders table rows. */
function renderTableRows(list) {
  return list
    .map(
      (report) =>
        '<tr><td><strong>' +
        `${escapeHtml(report.id)}` +
        '</strong><small>' +
        `${formatDate(report.createdAt)}` +
        '</small></td><td><strong>' +
        `${escapeHtml(report.category)}` +
        '</strong><small>' +
        `${escapeHtml(report.address)}` +
        '</small></td><td>' +
        `${statusChip(report.status)}` +
        '</td><td>' +
        `${priorityChip(report.priority)}` +
        '</td><td>' +
        `${formatDate(report.updatedAt)}` +
        '</td><td><button class="action-link" data-action="open-report" ' +
        'data-report-id="' +
        `${escapeHtml(report.id)}` +
        '">Detail →</button></td></tr>',
    )
    .join('');
}

/** Selects the requested page of reports and returns pagination details. */
function paginateReports(reports) {
  // Hanya satu halaman yang dirender supaya tabel tidak memuat seluruh
  // dataset ke DOM.
  const totalPages = Math.max(
    1,
    Math.ceil(reports.length / REPORT_PAGE_SIZE),
  );
  state.reportPage = Math.min(Math.max(state.reportPage, 1), totalPages);
  const start = (state.reportPage - 1) * REPORT_PAGE_SIZE;
  return {
    items: reports.slice(start, start + REPORT_PAGE_SIZE),
    page: state.reportPage,
    totalPages,
    totalItems: reports.length,
  };
}

/** Renders pagination. */
function renderPagination({ page, totalPages, totalItems }) {
  if (!totalItems || totalPages <= 1) return '';
  const buttons = Array.from({ length: totalPages }, (_, index) => {
    const pageNumber = index + 1;
    return (
      '<button class="filter-button ' +
      `${pageNumber === page ? 'active' : ''}` +
      '" data-action="report-page" data-page="' +
      `${pageNumber}` +
      '" aria-label="Halaman ' +
      `${pageNumber}` +
      '" ' +
      `${pageNumber === page ? 'aria-current="page"' : ''}` +
      '>' +
      `${pageNumber}` +
      '</button>'
    );
  }).join('');
  return (
    '<nav class="pagination" aria-label="Paginasi laporan"><span>' +
    `${totalItems}` +
    ' laporan · halaman ' +
    `${page}` +
    ' dari ' +
    `${totalPages}` +
    '</span><div class="filter-group"><button class="filter-button" ' +
    'data-action="report-page" data-page="' +
    `${page - 1}` +
    '" ' +
    `${page === 1 ? 'disabled' : ''}` +
    '>Sebelumnya</button>' +
    `${buttons}` +
    '<button class="filter-button" data-action="report-page" ' +
    'data-page="' +
    `${page + 1}` +
    '" ' +
    `${page === totalPages ? 'disabled' : ''}` +
    '>Berikutnya</button></div></nav>'
  );
}

/** Renders report table. */
function renderReportTable() {
  const tableBody = document.getElementById('reportTableBody');
  const pagination = document.getElementById('reportPagination');
  if (!tableBody || !pagination) return;
  const paginated = paginateReports(getPageReports());
  tableBody.innerHTML = paginated.items.length
    ? renderTableRows(paginated.items)
    : `<tr><td colspan="6">${emptyState(
        'Tidak ada laporan yang cocok',
        'Coba ubah filter atau kata pencarian.',
      )}</td></tr>`;
  pagination.innerHTML = renderPagination(paginated);
}

/** Renders map page. */
function renderMapPage() {
  const markers = visibleReports().slice(0, 4);
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">' +
    `${state.role === 'officer' ? 'Peta tugas' : 'Peta laporan'}` +
    '</h1><p class="app-page-subtitle">Lokasi laporan yang dapat ' +
    'Anda akses.</p></div><button class="button button-outline" ' +
    'data-action="navigate" data-page="reports">Lihat daftar</button>' +
    '</div>\n' +
    '    <div class="map-toolbar"><div class="filter-group"><button ' +
    'class="filter-button active">Semua status</button><button ' +
    'class="filter-button">Prioritas</button><button ' +
    'class="filter-button">Wilayah</button></div><span ' +
    'class="date-label">' +
    `${markers.length}` +
    ' titik ditampilkan</span></div>\n' +
    '    <section class="map-canvas"><div class="map-road ' +
    'map-road-one"></div><div class="map-road map-road-two"></div>' +
    '<div class="map-road map-road-three"></div><div class="map-park ' +
    'map-park-one"></div><div class="map-park map-park-two"></div>' +
    `${markers
      .map(
        (report, index) =>
          '<button class="map-marker marker-' +
          `${index + 1}` +
          '" data-action="map-marker" data-report-id="' +
          `${escapeHtml(report.id)}` +
          '" aria-label="Buka ' +
          `${escapeHtml(report.id)}` +
          '"><span>' +
          `${index + 1}` +
          '</span></button>',
      )
      .join('')}` +
    '<div class="map-legend"><span><i class="legend-dot"></i>' +
    'Aktif</span><span><i class="legend-dot orange"></i>Prioritas ' +
    'tinggi</span><span><i class="legend-dot green"></i>' +
    'Selesai</span></div></section>\n' +
    '  </div>'
  );
}

/** Renders notifications page. */
function renderNotificationsPage() {
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Notifikasi</h1><p ' +
    'class="app-page-subtitle">Pembaruan penting tentang laporan dan ' +
    'tugas Anda.</p></div><button class="button button-outline" ' +
    'data-action="mark-all-read">Tandai semua dibaca</button></div>' +
    '<section class="panel"><div class="notification-list">' +
    `${state.notifications
      .map(
        (item) =>
          '<button class="notification-item ' +
          `${item.unread ? 'unread' : ''}` +
          '" data-action="mark-notification-read" data-notification-id="' +
          `${escapeHtml(item.id)}` +
          '"><span class="notification-icon">' +
          `${item.unread ? '!' : '✓'}` +
          '</span><span><strong>' +
          `${escapeHtml(item.title)}` +
          '</strong><span class="notification-message">' +
          `${escapeHtml(item.message)}` +
          '</span><time>' +
          `${formatDateTime(item.at)}` +
          '</time></span></button>',
      )
      .join('')}` +
    '</div></section></div>'
  );
}

/** Renders profile page. */
function renderProfilePage() {
  const role = roleConfig[state.role];
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Profil</h1><p ' +
    'class="app-page-subtitle">Kelola informasi akun yang digunakan ' +
    'di SIPFAS.</p></div></div><div class="profile-grid"><section ' +
    'class="panel form-panel"><form id="profileForm"><div ' +
    'class="form-grid"><div class="form-field"><label ' +
    'for="profileName">Nama lengkap</label><input id="profileName" ' +
    'value="' +
    `${escapeHtml(role.name)}` +
    '" /></div><div class="form-field"><label for="profileEmail">' +
    'Email</label><input id="profileEmail" type="email" value="' +
      `${
        state.role === 'citizen'
          ? 'raka.pratama@email.com'
          : 'akun.internal@depok.go.id'
      }` +
    '" /></div><div class="form-field"><label for="profilePhone">' +
    'Nomor telepon</label><input id="profilePhone" value="08•• •••• ' +
    '2041" /></div><div class="form-field"><label for="profileRole">' +
    'Peran</label><input id="profileRole" value="' +
    `${escapeHtml(role.label)}` +
    '" disabled /></div></div><div class="modal-footer"><button ' +
    'type="button" class="button button-primary" ' +
    'data-action="save-profile">Simpan perubahan</button></div>' +
    '</form></section><aside class="profile-summary"><div ' +
    'class="avatar">' +
    `${role.initials}` +
    '</div><h2>' +
    `${role.name}` +
    '</h2><p>' +
    `${role.label}` +
    '</p><div class="profile-summary-line"><span>Status akun</span>' +
    '<strong>Aktif</strong></div><div class="profile-summary-line">' +
    '<span>Bergabung sejak</span><strong>Januari 2026</strong></div>' +
    '</aside></div></div>'
  );
}

/** Renders master page. */
function renderMasterPage() {
  const rows = [
    ['Jalan berlubang', 'Dinas PUPR', 'Aktif'],
    ['Drainase tersumbat', 'Dinas PUPR', 'Aktif'],
    ['Lampu jalan rusak', 'Dinas Perhubungan', 'Aktif'],
    ['Taman rusak', 'Dinas Lingkungan Hidup', 'Aktif'],
  ];
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Master data</h1><p ' +
    'class="app-page-subtitle">Kategori dan instansi yang digunakan ' +
    'dalam routing laporan.</p></div><button class="button ' +
    'button-primary" data-action="show-master-toast">Tambah ' +
    'data</button></div><section class="panel table-wrap"><table ' +
    'class="data-table"><thead><tr><th>Kategori</th><th>Rekomendasi ' +
    'instansi</th><th>Status</th><th></th></tr></thead><tbody>' +
    `${rows
      .map(
        ([category, agency, status]) =>
          '<tr><td><strong>' +
          `${category}` +
          '</strong></td><td>' +
          `${agency}` +
          '</td><td><span class="status-chip status-done">' +
          `${status}` +
          '</span></td><td><button class="action-link" ' +
          'data-action="show-master-toast">Ubah</button></td></tr>',
      )
      .join('')}` +
    '</tbody></table></section></div>'
  );
}

/** Renders recap page. */
function renderRecapPage() {
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Rekap laporan</h1><p ' +
    'class="app-page-subtitle">Ringkasan kinerja penanganan laporan ' +
    'tahun 2026.</p></div><div class="filter-group"><button ' +
    'class="filter-button active">Bulan ini</button><button ' +
    'class="filter-button" data-action="export-recap">Export ' +
    'CSV</button></div></div><div class="info-banner"><span>i</span>' +
    '<div>Export hanya mengambil data yang boleh dilihat oleh role ' +
    'aktif dan tidak menyertakan kode tracking.</div></div><div ' +
    'class="stats-grid">' +
    `${[
      ['Total laporan', '184', '↑ 12% dari bulan lalu'],
      ['Selesai', '127', '69% dari total laporan'],
      ['Rata-rata respons', '1,8 hari', '↓ 0,4 hari'],
      ['Overdue', '13', '7% dari total laporan'],
    ]
      .map(([label, value, trend], i) =>
        statCard({ label, value, trend, icon: ['▤', '✓', '◷', '!'][i] }),
      )
      .join('')}` +
    '</div><section class="panel"><div class="panel-header"><div><h2>' +
    'Distribusi laporan per kategori</h2><p>Kategori yang paling ' +
    'banyak dilaporkan bulan ini.</p></div></div><div ' +
    'style="padding:22px">' +
    `${[
      ['Jalan berlubang', 76],
      ['Drainase tersumbat', 58],
      ['Lampu jalan rusak', 44],
      ['Trotoar rusak', 31],
    ]
      .map(
        ([label, value]) =>
          '<div style="margin-bottom:16px"><div style="display:flex;' +
          'justify-content:space-between;gap:12px;color:var(--navy);' +
          'font-size:12px;font-weight:700"><span>' +
          `${label}` +
          '</span><span>' +
          `${value}` +
          '</span></div><div class="mini-progress" style="margin-top:7px">' +
          '<span style="width:' +
          `${Math.round((value / 76) * 100)}` +
          '%"></span></div></div>',
      )
      .join('')}` +
    '</div></section></div>'
  );
}

/** Renders performance page. */
function renderPerformancePage() {
  const officers = [
    ['Dimas Saputra', 'Tim Pemeliharaan Jalan', '94%', '18'],
    ['Siti Rahma', 'Tim Drainase', '88%', '15'],
    ['Agus Salim', 'Tim Penerangan Jalan', '84%', '12'],
  ];
  const initialLoad = performanceSnapshot.initialLoadMs
    ? `${performanceSnapshot.initialLoadMs} ms`
    : 'Belum tersedia';
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Kinerja petugas</h1><p ' +
    'class="app-page-subtitle">Pantau ketepatan waktu dan beban ' +
    'pekerjaan tim lapangan.</p></div><span class="date-label">' +
    'Periode: September 2026</span></div><div class="info-banner">' +
    '<span>i</span><div>Angka performa browser di bawah hanya ' +
    'membantu profiling prototype. Target produksi harus diukur dari ' +
    'environment nyata.</div></div><div class="stats-grid">' +
    `${[
      ['Initial content', initialLoad, 'Target awal ≤ 3 detik', '◷'],
      [
        'Render terakhir',
        `${performanceSnapshot.lastRenderMs} ms`,
        'Render UI prototype',
        '⌁',
      ],
      [
        'Data terjangkau',
        performanceSnapshot.lastRenderedRows,
        'Sesuai role aktif',
        '▤',
      ],
      ['Marker map cap', '4', 'Batas prototype', '⌖'],
    ]
      .map(([label, value, trend, icon]) =>
        statCard({ label, value, trend, icon }),
      )
      .join('')}` +
    '</div><section class="panel table-wrap"><table ' +
    'class="data-table"><thead><tr><th>Petugas</th><th>Tim</th><th>' +
    'SLA tepat waktu</th><th>Laporan selesai</th><th></th></tr>' +
    '</thead><tbody>' +
    `${officers
      .map(
        ([name, team, sla, total]) =>
          '<tr><td><strong>' +
          `${name}` +
          '</strong></td><td>' +
          `${team}` +
          '</td><td><span class="status-chip status-done">' +
          `${sla}` +
          '</span></td><td>' +
          `${total}` +
          '</td><td><button class="action-link" ' +
          'data-action="show-master-toast">Lihat detail →</button></td>' +
          '</tr>',
      )
      .join('')}` +
    '</tbody></table></section></div>'
  );
}

/** Builds the actor identity and scope supplied to the demo MCP gateway. */
function mcpActorContext() {
  const role = state.role.toUpperCase();
  return {
    authenticated: state.loggedIn,
    subject: state.actorId,
    name: roleConfig[state.role]?.name,
    role,
    scope:
      role === 'CITIZEN'
        ? 'OWN'
        : role === 'OFFICER'
          ? 'PUPR:FIELD'
          : 'CENTRAL',
    scopes: window.SipfasMcp?.roleScopes?.[role] || [],
    clientId: window.SipfasMcp?.clientId || 'sipfas-web-demo',
    clientAllowed: true,
    tokenValid: state.loggedIn,
  };
}

/** Renders a label for the side effects of an MCP tool. */
function mcpEffectChip(effect) {
  const labels = {
    NONE: 'Read-only',
    LOW: 'Low',
    MEDIUM: 'Operational',
    HIGH: 'Privileged',
  };
  const classes = {
    NONE: 'status-done',
    LOW: 'status-neutral',
    MEDIUM: 'status-warning',
    HIGH: 'status-danger',
  };
  return `<span class="status-chip ${
    classes[effect] || 'status-neutral'
  }">${labels[effect] || effect}</span>`;
}

/** Renders security page. */
function renderSecurityPage() {
  if (!['admin', 'supervisor'].includes(state.role))
    return emptyState(
      'Akses terbatas',
      (
        "Informasi keamanan dan release gate hanya tersedia untuk role " +
        "internal yang berwenang."
      ),
    );
  const openCritical = vulnerabilityFindings.filter(
    (finding) =>
      finding.severity === 'Critical' &&
      !['VERIFIED_FIXED', 'CLOSED'].includes(finding.status),
  ).length;
  const openHigh = vulnerabilityFindings.filter(
    (finding) =>
      finding.severity === 'High' &&
      !['VERIFIED_FIXED', 'CLOSED'].includes(finding.status),
  ).length;
  const releaseBlocked = openCritical > 0 || openHigh > 0;
  const mcp = window.SipfasMcp;
  const mcpStatus = mcp?.getStatus?.() || {
    phase: 'READ_ONLY',
    globalEnabled: true,
  };
  const mcpMetrics = mcp?.getMetrics?.() || {
    calls: 0,
    denied: 0,
    privileged: 0,
  };
  const actor = mcpActorContext();
  const visibleTools = mcp?.policy?.visibleTools?.(actor) || [];
  const readTools = visibleTools.filter(
    (tool) => tool.sideEffect === 'NONE',
  ).length;
  const writeTools = visibleTools.length - readTools;
  const mcpRows = visibleTools
    .map(
      (tool) =>
        '<tr><td><strong>' +
        `${escapeHtml(tool.name)}` +
        '</strong><small>' +
        `${escapeHtml(tool.label)}` +
        '</small></td><td>' +
        `${escapeHtml(tool.scope)}` +
        '</td><td>' +
        `${mcpEffectChip(tool.sideEffect)}` +
        '</td><td>' +
        `${
          tool.confirmation
            ? '<span class="status-chip ' + 'status-warning">Wajib</span>'
            : '<span class="status-chip ' + 'status-neutral">Tidak</span>'
        }` +
        '</td></tr>',
    )
    .join('');
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Keamanan & rilis</h1><p ' +
    'class="app-page-subtitle">Ringkasan vulnerability, incident ' +
    'response, dan kesiapan release.</p></div><span ' +
    'class="date-label">Data prototype lokal</span></div><div ' +
    'class="stats-grid">' +
    `${[
      [
        'Critical terbuka',
        openCritical,
        openCritical ? 'Release diblokir' : 'Tidak ada',
        openCritical ? '!' : '✓',
      ],
      [
        'High perlu tindakan',
        openHigh,
        openHigh ? 'Perlu approval/patch' : 'Tidak ada',
        openHigh ? '!' : '✓',
      ],
      ['Incident aktif', '0', 'Belum ada incident', '◌'],
      [
        'MCP',
        mcpStatus.phase === 'READ_ONLY'
          ? 'Read-only'
          : 'Controlled write',
        mcpStatus.globalEnabled ? 'Gateway aktif' : 'Kill switch aktif',
        '⌘',
      ],
    ]
      .map(([label, value, trend, icon]) =>
        statCard({ label, value, trend, icon }),
      )
      .join('')}` +
    '</div><div class="security-grid"><section class="panel"><div ' +
    'class="panel-header"><div><h2>Release gate</h2><p>Produksi ' +
    'diblokir jika temuan kritis belum ditangani.</p></div><span ' +
    'class="status-chip ' +
    `${releaseBlocked ? 'status-danger' : 'status-done'}` +
    '">' +
    `${releaseBlocked ? 'Tertahan' : 'Lolos'}` +
    '</span></div><div class="security-list">' +
    `${[
      ['Critical terbuka', openCritical ? 'Ada temuan' : 'Tidak ada'],
      ['High exploitable', openHigh ? 'Perlu review' : 'Tidak ada'],
      ['Secret leak', 'Tidak terdeteksi'],
      ['Authorization regression', 'Lulus simulasi'],
      ['Upload security test', 'Lulus simulasi'],
    ]
      .map(
        ([label, value]) =>
          `<div class="metric-line"><strong>${
            label
          }</strong><span>${
            value
          }</span></div>`,
      )
      .join('')}` +
    '</div></section><section class="panel"><div ' +
    'class="panel-header"><div><h2>Vulnerability register</h2><p>' +
    'Lifecycle mengikuti triage, remediation, retest, lalu close.</p>' +
    '</div></div><div class="table-wrap"><table class="data-table">' +
    '<thead><tr><th>ID</th><th>Temuan</th><th>Severity</th><th>' +
    'Status</th><th>Owner</th></tr></thead><tbody>' +
    `${vulnerabilityFindings
      .map(
        (finding) =>
          '<tr><td><strong>' +
          `${escapeHtml(finding.id)}` +
          '</strong><small>' +
          `${escapeHtml(finding.source)}` +
          '</small></td><td>' +
          `${escapeHtml(finding.title)}` +
          '<small>Target: ' +
          `${escapeHtml(finding.target)}` +
          '</small></td><td><span class="security-severity severity-' +
          `${finding.severity.toLowerCase()}` +
          '">' +
          `${escapeHtml(finding.severity)}` +
          '</span></td><td>' +
          `${securityStatusChip(finding.status)}` +
          '</td><td>' +
          `${escapeHtml(finding.owner)}` +
          '</td></tr>',
      )
      .join('')}` +
    '</tbody></table></div></section></div><section class="panel" ' +
    'style="margin-bottom:17px"><div class="panel-header"><div><h2>' +
    'MCP Gateway</h2><p>Tool hanya ditampilkan jika role dan scope ' +
    'actor mengizinkannya.</p></div><span class="status-chip ' +
    `${mcpStatus.phase === 'READ_ONLY' ? 'status-waiting' : 'status-warning'}` +
    '">' +
      `${
        mcpStatus.phase === 'READ_ONLY'
          ? 'Phase 1 · Read-only'
          : 'Controlled write'
      }` +
    '</span></div><div class="security-list"><div ' +
    'class="metric-line"><strong>Client</strong><span>' +
    `${escapeHtml(mcp?.clientId || 'sipfas-web-demo')}` +
    '</span></div><div class="metric-line"><strong>Tool tersedia ' +
    'untuk ' +
    `${escapeHtml(roleConfig[state.role].label)}` +
    '</strong><span>' +
    `${visibleTools.length}` +
    ' (' +
    `${readTools}` +
    ' read · ' +
    `${writeTools}` +
    ' write)</span></div><div class="metric-line"><strong>Audit MCP ' +
    'tersimpan</strong><span>' +
    `${mcpMetrics.calls}` +
    ' event · ' +
    `${mcpMetrics.denied}` +
    ' ditolak · ' +
    `${mcpMetrics.privileged}` +
    ' privileged</span></div></div><div class="table-wrap"><table ' +
    'class="data-table"><thead><tr><th>Tool</th><th>Scope</th><th>' +
    'Side effect</th><th>Konfirmasi</th></tr></thead><tbody>' +
    `${
      mcpRows ||
      `<tr><td colspan="4">${emptyState(
        'Tidak ada tool',
        'Actor belum memiliki session yang ' + 'tervalidasi.',
      )}</td></tr>`
    }` +
    '</tbody></table></div></section><div class="security-grid">' +
    '<section class="panel"><div class="panel-header"><div><h2>' +
    'Incident response ringkas</h2><p>Checklist awal; detail ' +
    'kejadian tetap perlu dicatat secara resmi.</p></div></div><div ' +
    'class="runbook-list">' +
    `${incidentPlaybook
      .map(
        (incident) =>
          '<article class="runbook-item"><div><span ' +
          'class="security-severity severity-' +
          `${incident.severity.toLowerCase().replace('-', '')}` +
          '">' +
          `${escapeHtml(incident.severity)}` +
          '</span><strong>' +
          `${escapeHtml(incident.title)}` +
          '</strong></div><ol>' +
          `${incident.steps.map((step) => `<li>${
            escapeHtml(step)
          }</li>`).join('')}` +
          '</ol></article>',
      )
      .join('')}` +
    '</div></section><section class="panel"><div ' +
    'class="panel-header"><div><h2>Release roadmap</h2><p>Urutan ' +
    'milestone dari foundation sampai release candidate.</p></div>' +
    '</div><div class="roadmap-list">' +
    `${releaseMilestones
      .map(
        ([code, title, detail], index) =>
          '<div class="roadmap-item"><span class="roadmap-code">' +
          `${escapeHtml(code)}` +
          '</span><div><strong>' +
          `${escapeHtml(title)}` +
          '</strong><span>' +
          `${escapeHtml(detail)}` +
          '</span></div><span class="roadmap-state ' +
          `${index < 6 ? 'done' : index === 6 ? 'current' : ''}` +
          '">' +
          `${index < 6 ? 'Selesai' : index === 6 ? 'Berikutnya' : 'Rencana'}` +
          '</span></div>',
      )
      .join('')}` +
    '</div></section></div><div class="info-banner security-note">' +
    '<span>i</span><div>Prototype ini baru menyediakan policy ' +
    'registry dan simulasi gateway di browser. Token OAuth, database,' +
    ' transaction, dan audit append-only production tetap harus ' +
    'dijalankan di server SIPFAS.</div></div></div>'
  );
}

/** Renders the current security status as a short visual label. */
function securityStatusChip(status) {
  const labels = {
    VERIFIED_FIXED: 'Verified fixed',
    IN_REMEDIATION: 'In remediation',
    TRIAGED: 'Triaged',
    CLOSED: 'Closed',
  };
  const classes = {
    VERIFIED_FIXED: 'status-done',
    IN_REMEDIATION: 'status-warning',
    TRIAGED: 'status-waiting',
    CLOSED: 'status-neutral',
  };
  return `<span class="status-chip ${
    classes[status] || 'status-neutral'
  }">${escapeHtml(labels[status] || status)}</span>`;
}

/** Renders audit page. */
function renderAuditPage() {
  if (!['admin', 'supervisor'].includes(state.role))
    return emptyState(
      'Akses terbatas',
      'Audit aktivitas hanya tersedia untuk role internal yang berwenang.',
    );
  const applicationRows = state.auditLogs.map((entry) => ({
    timestamp: entry.timestamp,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    actor: entry.actor,
    requestId: entry.requestId,
    result: 'SUCCESS',
  }));
  const mcpRows =
    window.SipfasMcp?.audit?.list?.(100).map((entry) => ({
      timestamp: entry.timestamp,
      action: entry.toolName || 'MCP_REQUEST',
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      actor: `${entry.actorRole || 'unknown'} · ${entry.clientId}`,
      requestId: entry.requestId,
      result: entry.executionResult,
    })) || [];
  const rows = [...applicationRows, ...mcpRows]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 100);
  return (
    '<div class="content-inner"><div class="app-page-header"><div>' +
    '<h1 class="app-page-title">Audit aktivitas</h1><p ' +
    'class="app-page-subtitle">Jejak perubahan penting pada laporan ' +
    'dan proses pelayanan.</p></div><span class="date-label">' +
    `${rows.length}` +
    ' event tersimpan</span></div><section class="panel"><div ' +
    'class="audit-note">Audit MCP mencatat keputusan authorization, ' +
    'konfirmasi, hasil eksekusi, dan request ID tanpa menyimpan ' +
    'token atau full prompt. Data prototype masih lokal; production ' +
    'harus memakai append-only storage server.</div><div ' +
    'class="table-wrap"><table class="data-table"><thead><tr><th>' +
    'Waktu</th><th>Aksi</th><th>Resource</th><th>Actor / client</th>' +
    '<th>Hasil</th><th>Request ID</th></tr></thead><tbody>' +
    `${
      rows.length
        ? rows
            .map(
              (entry) =>
                '<tr><td>' +
                `${formatDateTime(entry.timestamp)}` +
                '</td><td><strong>' +
                `${escapeHtml(entry.action)}` +
                '</strong></td><td>' +
                `${escapeHtml(entry.resourceType || '-')}` +
                '<small>' +
                `${escapeHtml(entry.resourceId || '-')}` +
                '</small></td><td>' +
                `${escapeHtml(entry.actor || '-')}` +
                '</td><td>' +
                `${escapeHtml(entry.result || '-')}` +
                '</td><td><code>' +
                `${escapeHtml(entry.requestId)}` +
                '</code></td></tr>',
            )
            .join('')
        : `<tr><td colspan="6">${emptyState(
            'Belum ada aktivitas',
            'Perubahan laporan akan dicatat di sini.',
          )}</td></tr>`
    }` +
    '</tbody></table></div></section></div>'
  );
}

/** Exports reports CSV. */
function exportReportsCsv() {
  if (!['admin', 'supervisor'].includes(state.role)) {
    showToast('Export hanya tersedia untuk role internal.');
    return;
  }
  // Kode tracking tidak ikut diekspor karena berfungsi sebagai akses privat.
  const headers = [
    'Nomor laporan',
    'Kategori',
    'Status',
    'Prioritas',
    'Instansi',
    'Petugas',
    'Dibuat',
    'Diperbarui',
  ];
  const rows = visibleReports().map((report) => [
    report.id,
    report.category,
    report.status,
    report.priority || '',
    report.agency || '',
    report.assignedTo || '',
    report.createdAt,
    report.updatedAt,
  ]);
  const csv = `\uFEFF${[headers, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')}`;
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `sipfas-rekap-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  auditEvent('REPORT_EXPORT', 'REPORT', 'BULK', null, {
    format: 'CSV',
    count: rows.length,
  });
  showToast(`${rows.length} laporan diekspor.`);
}

/** Escapes the input so it can be written as a single CSV cell. */
function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

/** Returns page reports. */
function getPageReports() {
  let list = getFilteredReports();
  if (state.page === 'assignments')
    list = list.filter((report) => report.assignedTo);
  if (state.page === 'history')
    list = list.filter((report) =>
      [
        'Selesai',
        'Menunggu Verifikasi Hasil',
        'Perlu Perbaikan',
      ].includes(report.status),
    );
  if (state.page === 'overdue' || state.page === 'escalations')
    list = list.filter(
      (report) =>
        report.isOverdue ||
        ['Terlambat Ditangani', 'Perlu Eskalasi'].includes(
          report.status,
        ) ||
        report.priority === 'Darurat',
    );
  if (state.page === 'highPriority')
    list = list.filter((report) =>
      ['Darurat', 'Tinggi'].includes(report.priority),
    );
  if (state.page === 'verification')
    list = list.filter(
      (report) => report.status === 'Menunggu Verifikasi Hasil',
    );
  return list;
}

/** Returns filtered reports. */
function getFilteredReports() {
  const search = state.searchTerm.trim().toLowerCase();
  return visibleReports().filter((report) => {
    const filterMatch =
      state.filter === 'all' ||
      (state.filter === 'active' &&
        !['Selesai', 'Ditolak'].includes(report.status)) ||
      (state.filter === 'done' && report.status === 'Selesai') ||
      (state.filter === 'overdue' &&
        (report.isOverdue ||
          ['Terlambat Ditangani', 'Perlu Eskalasi'].includes(
            report.status,
          )));
    const searchMatch =
      !search ||
      [
        report.id,
        report.category,
        report.address,
        report.status,
        report.assignedTo,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(search);
    return filterMatch && searchMatch;
  });
}

/** Selects the reports available to the active role in the demo. */
function visibleReports() {
  if (state.role === 'citizen')
    return state.reports.filter(
      (report) =>
        report.citizenId === state.actorId ||
        (!report.citizenId &&
          report.citizenName === roleConfig.citizen.name),
    );
  if (state.role === 'officer')
    return state.reports.filter(
      (report) => report.assignedTo === roleConfig.officer.name,
    );
  return state.reports;
}

/** Computes the totals and indicators shown on the dashboard. */
function dashboardStats(role) {
  const reports = visibleReports();
  if (role === 'citizen')
    return [
      {
        label: 'Total laporan',
        value: reports.length,
        trend: 'Semua laporan Anda',
        icon: '▤',
      },
      {
        label: 'Sedang diproses',
        value: reports.filter(
          (r) => !['Selesai', 'Ditolak'].includes(r.status),
        ).length,
        trend: 'Masih dalam alur',
        icon: '◷',
      },
      {
        label: 'Selesai',
        value: reports.filter((r) => r.status === 'Selesai').length,
        trend: 'Menunggu konfirmasi',
        icon: '✓',
      },
      {
        label: 'Prioritas tinggi',
        value: reports.filter((r) =>
          ['Tinggi', 'Darurat'].includes(r.priority),
        ).length,
        trend: 'Perlu perhatian',
        icon: '↑',
      },
    ];
  if (role === 'admin')
    return [
      {
        label: 'Total laporan',
        value: reports.length,
        trend: 'Bulan ini',
        icon: '▤',
      },
      {
        label: 'Menunggu verifikasi',
        value: reports.filter((r) => r.status === 'Menunggu Verifikasi')
          .length,
        trend: 'Perlu diperiksa',
        icon: '!',
      },
      {
        label: 'Sedang ditangani',
        value: reports.filter((r) =>
          ['Pemeriksaan Lapangan', 'Sedang Ditangani'].includes(r.status),
        ).length,
        trend: 'Dalam pekerjaan',
        icon: '↗',
      },
      {
        label: 'Selesai',
        value: reports.filter((r) => r.status === 'Selesai').length,
        trend: 'Bulan ini',
        icon: '✓',
      },
    ];
  if (role === 'officer')
    return [
      {
        label: 'Tugas aktif',
        value: reports.filter(
          (r) => !['Selesai', 'Ditolak'].includes(r.status),
        ).length,
        trend: 'Dalam tanggung jawab',
        icon: '▤',
      },
      {
        label: 'Prioritas tinggi',
        value: reports.filter((r) =>
          ['Tinggi', 'Darurat'].includes(r.priority),
        ).length,
        trend: 'Perlu didahulukan',
        icon: '↑',
      },
      {
        label: 'Menunggu hasil',
        value: reports.filter(
          (r) => r.status === 'Menunggu Verifikasi Hasil',
        ).length,
        trend: 'Menunggu Supervisor',
        icon: '◷',
      },
      {
        label: 'Selesai',
        value: reports.filter((r) => r.status === 'Selesai').length,
        trend: 'Riwayat pekerjaan',
        icon: '✓',
      },
    ];
  return [
    {
      label: 'Laporan aktif',
      value: reports.filter(
        (r) => !['Selesai', 'Ditolak'].includes(r.status),
      ).length,
      trend: 'Dalam pengawasan',
      icon: '▤',
    },
    {
      label: 'Prioritas tinggi',
      value: reports.filter((r) =>
        ['Tinggi', 'Darurat'].includes(r.priority),
      ).length,
      trend: 'Perlu perhatian',
      icon: '↑',
    },
    {
      label: 'Menunggu hasil',
      value: reports.filter(
        (r) => r.status === 'Menunggu Verifikasi Hasil',
      ).length,
      trend: 'Perlu diverifikasi',
      icon: '◷',
    },
    {
      label: 'SLA tepat waktu',
      value: '86%',
      trend: 'Bulan ini',
      icon: '✓',
    },
  ];
}

/** Renders a single value and label for the dashboard summary. */
function statCard({ label, value, trend, icon }) {
  return (
    '<div class="stat-card"><div class="stat-card-top"><span ' +
    'class="stat-label">' +
    `${label}` +
    '</span><span class="stat-icon">' +
    `${icon}` +
    '</span></div><strong class="stat-value">' +
    `${value}` +
    '</strong><span class="stat-trend">' +
    `${trend}` +
    '</span></div>'
  );
}

/** Renders the table row for a single report. */
function reportRow(report) {
  return (
    '<button class="report-row" data-action="open-report" ' +
    'data-report-id="' +
    `${escapeHtml(report.id)}` +
    '"><span class="report-thumb">' +
    `${
      report.category.includes('Lampu')
        ? '✦'
        : report.category.includes('Drainase')
          ? '≈'
          : report.category.includes('Trotoar')
            ? '⌁'
            : '⌂'
    }` +
    '</span><span class="report-row-main"><strong>' +
    `${escapeHtml(report.id)}` +
    ' · ' +
    `${escapeHtml(report.category)}` +
    '</strong><span>' +
    `${escapeHtml(report.address)}` +
    '</span></span><span class="report-row-meta">' +
    `${statusChip(report.status)}` +
    '<span>' +
    `${formatDate(report.updatedAt)}` +
    '</span></span></button>'
  );
}

/** Renders the display label and styling for the current status. */
function statusChip(status) {
  return `<span class="status-chip ${
    statusClassMap[status] || 'status-neutral'
  }">${escapeHtml(status)}</span>`;
}

/** Renders the visual label for a report’s priority. */
function priorityChip(priority) {
  if (!priority)
    return (
      "<span class=\"priority-label priority-pending\"><i></i>Belum " +
      "ditetapkan</span>"
    );
  const priorityClass =
    priority === 'Darurat' || priority === 'Tinggi'
      ? 'priority-high'
      : priority === 'Sedang'
        ? 'priority-medium'
        : 'priority-low';
  return `<span class="priority-label ${
    priorityClass
  }"><i></i>${
    escapeHtml(priority)
  }</span>`;
}

/** Renders a report history event for the timeline view. */
function timelineItem(item) {
  return (
    '<div class="timeline-item"><span class="timeline-dot"></span>' +
    '<div class="timeline-content"><strong>' +
    `${escapeHtml(item.title)}` +
    '</strong><span>' +
    `${escapeHtml(item.note)}` +
    '</span><time>' +
    `${formatDateTime(item.at)}` +
    '</time></div></div>'
  );
}

/** Renders guidance when a view has no records to show. */
function emptyState(title, message) {
  return `<div class="empty-state"><strong>${
    title
  }</strong><span>${
    message
  }</span></div>`;
}

/** Formats filter for display. */
function filterLabel(filter) {
  return (
    {
      all: 'Semua',
      active: 'Aktif',
      done: 'Selesai',
      overdue: 'Terlambat',
    }[filter] || filter
  );
}

/** Opens modal. */
function openModal(content) {
  const layer = document.getElementById('modalLayer');
  if (layer.classList.contains('hidden')) {
    state.modalReturnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }
  layer.innerHTML = content;
  layer.classList.remove('hidden');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  const heading = layer.querySelector('h2');
  if (heading) {
    heading.id = heading.id || `modal-title-${Date.now()}`;
    layer.setAttribute('aria-labelledby', heading.id);
  } else {
    layer.setAttribute('aria-label', 'Dialog SIPFAS');
  }
  const firstInput = layer.querySelector(
    'button, input:not([type="hidden"]), select, textarea, a[href]',
  );
  if (firstInput) window.setTimeout(() => firstInput.focus(), 0);
}

/** Closes modal. */
function closeModal() {
  const layer = document.getElementById('modalLayer');
  const returnFocus = state.modalReturnFocus;
  layer.classList.add('hidden');
  layer.innerHTML = '';
  layer.removeAttribute('role');
  layer.removeAttribute('aria-modal');
  layer.removeAttribute('aria-labelledby');
  layer.removeAttribute('aria-label');
  state.modalReturnFocus = null;
  if (returnFocus?.isConnected)
    window.setTimeout(() => returnFocus.focus(), 0);
}

/** Keeps keyboard focus in the open modal until it closes. */
function trapModalFocus(event, layer) {
  const focusable = [
    ...layer.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), ' +
        'select:not([disabled]), textarea:not([disabled]), ' +
        '[tabindex]:not([tabindex="-1"])',
    ),
  ].filter((element) => element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Toggles public menu. */
function togglePublicMenu(button) {
  const nav = document.querySelector('.public-nav');
  const open = nav.classList.toggle('open');
  button.setAttribute('aria-expanded', String(open));
}

/** Renders photo preview. */
function renderPhotoPreview(targetId = 'photoPreview') {
  const target = document.getElementById(targetId);
  if (!target) return;
  const photoTarget =
    targetId === 'confirmationPreview' ? 'confirmation' : 'draft';
  const photos =
    targetId === 'confirmationPreview'
      ? state.confirmationPhotos
      : state.draftPhotos;
  target.innerHTML = photos
    .map(
      (photo, index) =>
        '<span class="photo-preview-item"><img src="' +
        `${photo.dataUrl}` +
        '" alt="Pratinjau ' +
        `${escapeHtml(photo.name)}` +
        '" /><button type="button" class="photo-remove" ' +
        'data-action="remove-photo" data-photo-target="' +
        `${photoTarget}` +
        '" data-photo-index="' +
        `${index}` +
        '" aria-label="Hapus ' +
        `${escapeHtml(photo.name)}` +
        '">×</button></span>',
    )
    .join('');
}

/** Renders work photo preview. */
function renderWorkPhotoPreview() {
  Object.entries(state.workPhotos).forEach(([type, photos]) => {
    const target = document.getElementById(
      `work${type[0].toUpperCase()}${type.slice(1)}Preview`,
    );
    if (!target) return;
    target.innerHTML = photos
      .map(
        (photo, index) =>
          '<span class="photo-preview-item"><img src="' +
          `${photo.dataUrl}` +
          '" alt="Pratinjau ' +
          `${escapeHtml(photo.name)}` +
          '" /><button type="button" class="photo-remove" ' +
          'data-action="remove-photo" data-photo-target="work-' +
          `${type}` +
          '" data-photo-index="' +
          `${index}` +
          '" aria-label="Hapus ' +
          `${escapeHtml(photo.name)}` +
          '">×</button></span>',
      )
      .join('');
  });
}

/** Removes photo. */
function removePhoto(photoTarget, index) {
  if (!Number.isInteger(index) || index < 0) return;
  if (photoTarget === 'draft') state.draftPhotos.splice(index, 1);
  else if (photoTarget === 'confirmation')
    state.confirmationPhotos.splice(index, 1);
  else if (
    photoTarget.startsWith('work-') &&
    state.workPhotos[photoTarget.slice(5)]
  )
    state.workPhotos[photoTarget.slice(5)].splice(index, 1);
  else return;
  if (photoTarget === 'draft') renderPhotoPreview('photoPreview');
  else if (photoTarget === 'confirmation')
    renderPhotoPreview('confirmationPreview');
  else renderWorkPhotoPreview();
}

/** Creates an audit event for the operation and its actor. */
function auditEvent(
  action,
  resourceType,
  resourceId,
  oldValue = null,
  newValue = null,
) {
  // Prototype menyimpan audit ringkas di browser; production harus memakai
  // storage server yang
  // immutable.
  const timestamp = new Date().toISOString();
  const entry = {
    id: createRequestId(),
    actor: state.loggedIn ? state.role : 'PUBLIC_ANONYMOUS',
    role: state.loggedIn ? state.role : 'PUBLIC_ANONYMOUS',
    action,
    resourceType,
    resourceId,
    oldValue: redactAuditValue(oldValue),
    newValue: redactAuditValue(newValue),
    timestamp,
    requestId: createRequestId(),
  };
  state.auditLogs = [entry, ...state.auditLogs].slice(0, 500);
  try {
    localStorage.setItem(
      AUDIT_LOG_STORAGE_KEY,
      JSON.stringify(state.auditLogs),
    );
  } catch {
    // Audit tidak boleh menghentikan alur laporan ketika storage browser penuh.
  }
}

/** Creates request ID. */
function createRequestId() {
  if (window.crypto?.randomUUID)
    return `req_${window.crypto.randomUUID()}`;
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Redacts audit value. */
function redactAuditValue(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string')
    return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  if (Array.isArray(value)) return value.map(redactAuditValue);
  if (typeof value !== 'object') return value;
  return Object.entries(value).reduce((result, [key, item]) => {
    result[key] =
      /password|secret|token|cookie|authorization|apiKey/i.test(key)
        ? '[REDACTED]'
        : redactAuditValue(item);
    return result;
  }, {});
}

/** Marks all read. */
function markAllRead() {
  state.notifications = state.notifications.map((item) => ({
    ...item,
    unread: false,
  }));
  localStorage.setItem(
    NOTIFICATIONS_STORAGE_KEY,
    JSON.stringify(state.notifications),
  );
  renderApp();
  showToast('Semua notifikasi ditandai sudah dibaca.');
}

/** Marks notification read. */
function markNotificationRead(notificationId) {
  const notification = state.notifications.find(
    (item) => String(item.id) === String(notificationId),
  );
  if (!notification || !notification.unread) return;
  notification.unread = false;
  localStorage.setItem(
    NOTIFICATIONS_STORAGE_KEY,
    JSON.stringify(state.notifications),
  );
  renderApp();
}

/** Returns the pending notifications for the demo’s active actor. */
function unreadNotifications() {
  return state.notifications.filter((item) => item.unread).length;
}

/** Adds notification. */
function addNotification(title, message, eventKey = null) {
  if (
    eventKey &&
    state.notifications.some((item) => item.eventKey === eventKey)
  )
    return;
  state.notifications.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'REPORT_UPDATE',
    title,
    message,
    entityType: 'REPORT',
    entityId: eventKey?.split(':')[1] || null,
    eventKey,
    at: new Date().toISOString(),
    unread: true,
  });
  state.notifications = state.notifications.slice(0, 20);
  localStorage.setItem(
    NOTIFICATIONS_STORAGE_KEY,
    JSON.stringify(state.notifications),
  );
}

/** Calculates how much of the follow-up waiting period remains. */
function followUpCooldownRemaining(report) {
  if (!report.lastFollowUpAt) return '';
  const remainingMs =
    24 * 60 * 60 * 1000 -
    (Date.now() - new Date(report.lastFollowUpAt).getTime());
  if (remainingMs <= 0) return '';
  const hours = Math.floor(remainingMs / (60 * 60 * 1000));
  const minutes = Math.ceil(
    (remainingMs % (60 * 60 * 1000)) / (60 * 1000),
  );
  return `${hours} jam ${minutes} menit`;
}

/** Calculates SLA targets. */
function calculateSlaTargets(
  report,
  baseTime = new Date().toISOString(),
) {
  const baseline = slaBaseline[report.priority] || slaBaseline.Sedang;
  const baseTimestamp = new Date(baseTime).getTime();
  if (!Number.isFinite(baseTimestamp)) return;
  report.targetResponseAt = new Date(
    baseTimestamp + baseline.responseHours * 60 * 60 * 1000,
  ).toISOString();
  report.targetCompletionAt = baseline.completionHours
    ? new Date(
        baseTimestamp + baseline.completionHours * 60 * 60 * 1000,
      ).toISOString()
    : null;
}

/** Determines the escalation level that applies to the report. */
function escalationLevelFor(report, now = Date.now()) {
  if (
    !report.targetCompletionAt ||
    ['Selesai', 'Ditolak'].includes(report.status)
  )
    return null;
  const overdueHours =
    (now - new Date(report.targetCompletionAt).getTime()) /
    (60 * 60 * 1000);
  if (overdueHours <= 0) return null;
  if (
    report.priority === 'Darurat' ||
    overdueHours >= escalationGraceHours.level3
  )
    return 3;
  if (overdueHours >= escalationGraceHours.level2) return 2;
  return 1;
}

/** Refreshes overdue flags. */
function refreshOverdueFlags() {
  const now = Date.now();
  let changed = false;
  state.reports.forEach((report) => {
    const escalationLevel = escalationLevelFor(report, now);
    const shouldBeOverdue = Boolean(escalationLevel);
    if (!escalationLevel && report.escalationLevelNotified)
      report.escalationLevelNotified = null;
    if (
      Boolean(report.isOverdue) !== shouldBeOverdue ||
      report.escalationLevel !== escalationLevel
    ) {
      report.isOverdue = shouldBeOverdue;
      report.escalationLevel = escalationLevel;
      changed = true;
    }
    if (
      escalationLevel &&
      report.escalationLevelNotified !== escalationLevel
    ) {
      report.escalationLevelNotified = escalationLevel;
      addNotification(
        escalationLevel === 1
          ? 'Laporan melewati target'
          : `Eskalasi SLA level ${escalationLevel}`,
        `${
          report.id
        } perlu ditindaklanjuti karena melewati target penyelesaian.`,
        `report:${report.id}:escalation:${escalationLevel}`,
      );
      report.timeline.push({
        title: `Eskalasi SLA level ${escalationLevel}`,
        note: 'Sistem menandai laporan untuk tindak lanjut sesuai SLA.',
        at: new Date(now).toISOString(),
      });
      changed = true;
    }
  });
  if (changed) persistReports();
}

/** Allocates the identifier used for the next demo report. */
function nextReportId() {
  const latest = state.reports.reduce(
    (max, report) => Math.max(max, Number(report.id.split('-').pop())),
    184,
  );
  return `LP-${
    new Date().getFullYear()
  }-${
    String(latest + 1).padStart(6, '0')
  }`;
}

/** Generates tracking ticket. */
function generateTrackingTicket() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(30);
  if (window.crypto?.getRandomValues)
    window.crypto.getRandomValues(bytes);
  else
    bytes.forEach((_, index) => {
      bytes[index] = Math.floor(Math.random() * 256);
    });
  const groups = [];
  for (let index = 0; index < bytes.length; index += 5) {
    groups.push(
      [...bytes.slice(index, index + 5)]
        .map((byte) => alphabet[byte % alphabet.length])
        .join(''),
    );
  }
  return `SPF-${groups.join('-')}`;
}

/** Normalizes tracking ticket. */
function normalizeTrackingTicket(value) {
  return String(value || '')
    .replace(/\s+/g, '')
    .toUpperCase();
}

/** Resolves status timeline title for app.js. */
function statusTimelineTitle(status) {
  return (
    {
      'Menunggu Informasi': 'Informasi tambahan diminta',
      Terverifikasi: 'Laporan diverifikasi',
      'Dialihkan ke Instansi': 'Laporan diarahkan ke instansi',
      Dijadwalkan: 'Petugas ditugaskan',
      'Pemeriksaan Lapangan': 'Pemeriksaan dimulai',
      'Sedang Ditangani': 'Penanganan dimulai',
      'Menunggu Verifikasi Hasil': 'Hasil pekerjaan dikirim',
      Selesai: 'Pekerjaan selesai',
      'Perlu Perbaikan': 'Perlu perbaikan',
      'Menunggu Evaluasi': 'Menunggu evaluasi',
      'Dibuka Kembali': 'Laporan dibuka kembali',
      Ditolak: 'Laporan ditolak',
    }[status] || status
  );
}

/** Resolves status note for app.js. */
function statusNote(status) {
  return (
    {
      'Menunggu Informasi':
        'Admin meminta informasi tambahan dari pelapor.',
      Terverifikasi:
        'Kategori, lokasi, dan informasi laporan telah diperiksa Admin.',
      'Dialihkan ke Instansi':
        'Laporan diarahkan ke instansi yang berwenang.',
      Dijadwalkan: 'Laporan diarahkan kepada petugas lapangan.',
      'Pemeriksaan Lapangan':
        'Petugas mulai melakukan pemeriksaan di lokasi.',
      'Sedang Ditangani': 'Petugas mulai melakukan penanganan.',
      'Menunggu Verifikasi Hasil':
        'Dokumentasi pekerjaan menunggu pemeriksaan Supervisor.',
      Selesai: 'Hasil pekerjaan disetujui Supervisor.',
      'Perlu Perbaikan':
        (
          "Supervisor meminta petugas melakukan perbaikan dan mengirim " +
          "ulang hasil."
        ),
      'Menunggu Evaluasi': 'Laporan menunggu evaluasi tindak lanjut.',
      'Dibuka Kembali':
        'Laporan dibuka kembali untuk penanganan lanjutan.',
      Ditolak: 'Laporan tidak memenuhi kriteria verifikasi.',
    }[status] || 'Status laporan diperbarui.'
  );
}

/** Formats date. */
function formatDate(value) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

/** Formats date time. */
function formatDateTime(value) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

/** Shows toast. */
function showToast(message) {
  const region = document.getElementById('toastRegion');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span class="toast-mark">✓</span><span>${
    escapeHtml(message)
  }</span>`;
  region.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

/** Persists reports. */
function persistReports() {
  // Prototype menyimpan data di browser agar alur bisa dicoba tanpa
  // API/database.
  // Ticket mentah sengaja tidak ikut dipersist; production memakai tabel
  // credential terpisah.
  const safeReports = state.reports.map(
    ({ trackingTicket, trackingLookupHash, ...report }) => report,
  );
  localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(safeReports));
}

/** Loads report tickets. */
function hydrateReportTickets(reports) {
  return reports.map(({ trackingTicket, ...report }) => ({
    ...report,
    reporterType: report.reporterType || 'PUBLIC_WITH_CONTACT',
    citizenId: report.citizenId || null,
    citizenPhone: report.citizenPhone || null,
    citizenEmail: report.citizenEmail || null,
  }));
}

/** Derives tracking hash. */
async function deriveTrackingHash(ticket) {
  const normalized = normalizeTrackingTicket(ticket);
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(normalized);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback hanya untuk browser lama; backend production wajib memakai
  // HMAC/derivasi aman.
  return `fallback-${normalized}`;
}

/** Ensures tracking credentials. */
async function ensureTrackingCredentials() {
  const credentials = readStorage(
    TRACKING_CREDENTIALS_KEY,
    {},
    sessionStorage,
  );
  let changed = false;
  for (const report of state.reports) {
    if (credentials[report.id] || !seededTrackingTickets[report.id])
      continue;
    credentials[report.id] = await deriveTrackingHash(
      seededTrackingTickets[report.id],
    );
    changed = true;
  }
  if (changed)
    sessionStorage.setItem(
      TRACKING_CREDENTIALS_KEY,
      JSON.stringify(credentials),
    );
}

/** Looks up report by tracking ticket. */
async function findReportByTrackingTicket(ticket) {
  const normalized = normalizeTrackingTicket(ticket);
  if (!/^SPF(?:-[A-Z0-9]{5}){5,6}$/.test(normalized)) return null;
  await ensureTrackingCredentials();
  const lookupHash = await deriveTrackingHash(normalized);
  const credentials = readStorage(
    TRACKING_CREDENTIALS_KEY,
    {},
    sessionStorage,
  );
  return (
    Object.entries(credentials).find(
      ([, hash]) => hash === lookupHash,
    )?.[0] || null
  );
}

/** Consumes tracking attempt. */
function consumeTrackingAttempt() {
  const now = Date.now();
  const attempts = readStorage(
    TRACKING_ATTEMPTS_KEY,
    { count: 0, windowStartedAt: now, blockedUntil: 0 },
    sessionStorage,
  );
  if (attempts.blockedUntil > now) {
    showToast(
      'Terlalu banyak percobaan. Coba lagi beberapa menit kemudian.',
    );
    return false;
  }
  if (now - attempts.windowStartedAt >= 15 * 60 * 1000) {
    attempts.count = 0;
    attempts.windowStartedAt = now;
  }
  attempts.count += 1;
  if (attempts.count > 5) {
    attempts.blockedUntil = now + 5 * 60 * 1000;
    sessionStorage.setItem(
      TRACKING_ATTEMPTS_KEY,
      JSON.stringify(attempts),
    );
    showToast(
      'Terlalu banyak percobaan. Coba lagi beberapa menit kemudian.',
    );
    return false;
  }
  sessionStorage.setItem(TRACKING_ATTEMPTS_KEY, JSON.stringify(attempts));
  return true;
}

/** Saves tracking credential. */
function saveTrackingCredential(reportId, lookupHash) {
  const credentials = readStorage(
    TRACKING_CREDENTIALS_KEY,
    {},
    sessionStorage,
  );
  credentials[reportId] = lookupHash;
  sessionStorage.setItem(
    TRACKING_CREDENTIALS_KEY,
    JSON.stringify(credentials),
  );
}

/** Creates tracking session. */
function createTrackingSession(reportId) {
  const session = {
    sessionId: createRequestId(),
    reportId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
  };
  state.trackingSession = session;
  state.publicTrackingReportId = reportId;
  sessionStorage.setItem(TRACKING_SESSION_KEY, JSON.stringify(session));
}

/** Checks whether the tracking session can still be used. */
function hasActiveTrackingSession(report) {
  const session = state.trackingSession;
  if (
    !session ||
    session.reportId !== report.id ||
    new Date(session.expiresAt).getTime() <= Date.now()
  ) {
    if (session?.reportId === report.id) {
      state.trackingSession = null;
      sessionStorage.removeItem(TRACKING_SESSION_KEY);
    }
    return false;
  }
  return true;
}

/** Copies ticket. */
async function copyTicket(ticket) {
  try {
    await navigator.clipboard.writeText(ticket);
    showToast('Kode tracking disalin.');
  } catch {
    showToast('Kode tracking siap disalin secara manual.');
  }
}

/** Reads persisted browser data and uses a fallback when it is unavailable. */
function readStorage(key, fallback, storage = localStorage) {
  try {
    const stored = storage.getItem(key);
    return stored ? JSON.parse(stored) : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

/** Escapes HTML. */
function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>'"]/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#039;',
        '"': '&quot;',
      })[character],
  );
}
