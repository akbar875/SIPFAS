import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getProfile,
  getAdminDashboard,
  getAdminNotificationCount,
  getAdminSession,
  getOfficerDashboard,
  getSupervisorDashboard,
  logoutAdmin,
  type AdminSession,
} from '../lib/api-client';
import type { AdminDashboardDto } from '@sipfas/shared-types';
import { roleLabels } from './prototype-ui';

type NavItem = {
  href: string;
  label: string;
  icon: string;
  badge?: string
};
type NavSection = { label: string; items: NavItem[] };

const navigationByRole: Record<AdminSession['role'], NavSection[]> = {
  ADMIN: [
    {
      label: 'OPERASIONAL',
      items: [
        {
          href: '/admin/dashboard',
          label: 'Dashboard',
          icon: '⌂',
        },
        {
          href: '/admin/reports/incoming',
          label: 'Laporan masuk',
          icon: '▤',
        },
        {
          href: '/admin/map',
          label: 'Peta laporan',
          icon: '⌖',
        },
        {
          href: '/admin/assignments',
          label: 'Penugasan',
          icon: '↗',
        },
        {
          href: '/admin/overdue',
          label: 'Laporan terlambat',
          icon: '!',
        },
      ],
    },
    {
      label: 'ADMINISTRASI',
      items: [
        {
          href: '/admin/master',
          label: 'Master data',
          icon: '▦',
        },
        {
          href: '/admin/service-operations',
          label: 'Kapasitas & pemeliharaan',
          icon: '▦',
        },
        {
          href: '/admin/recap',
          label: 'Rekap laporan',
          icon: '▥',
        },
        {
          href: '/admin/security',
          label: 'Keamanan & rilis',
          icon: '✓',
        },
        {
          href: '/admin/audit-log',
          label: 'Audit aktivitas',
          icon: '◌',
        },
        {
          href: '/admin/notifications',
          label: 'Notifikasi',
          icon: '♧',
        },
      ],
    },
    {
      label: 'EVALUASI',
      items: [
        {
          href: '/admin/feedback',
          label: 'Penilaian masyarakat',
          icon: '★',
        },
      ],
    },
  ],
  SUPERVISOR: [
    {
      label: 'PENGAWASAN',
      items: [
        {
          href: '/admin/dashboard',
          label: 'Dashboard',
          icon: '⌂',
        },
        {
          href: '/admin/reports/incoming',
          label: 'Semua laporan',
          icon: '▤',
        },
        {
          href: '/admin/high-priority',
          label: 'Prioritas tinggi',
          icon: '↑',
        },
        {
          href: '/admin/overdue',
          label: 'Terlambat',
          icon: '!',
        },
        {
          href: '/admin/escalations',
          label: 'Perlu eskalasi',
          icon: '↗',
        },
        {
          href: '/admin/verification',
          label: 'Verifikasi hasil',
          icon: '✓',
        },
      ],
    },
    {
      label: 'EVALUASI',
      items: [
        {
          href: '/admin/performance',
          label: 'Kinerja petugas',
          icon: '◒',
        },
        {
          href: '/admin/service-operations',
          label: 'Kapasitas & pemeliharaan',
          icon: '▦',
        },
        {
          href: '/admin/recap',
          label: 'Rekap laporan',
          icon: '▥',
        },
        {
          href: '/admin/security',
          label: 'Keamanan & rilis',
          icon: '✓',
        },
        {
          href: '/admin/audit-log',
          label: 'Audit aktivitas',
          icon: '◌',
        },
        {
          href: '/admin/notifications',
          label: 'Notifikasi',
          icon: '♧',
        },
      ],
    },
  ],
  OFFICER: [
    {
      label: 'PEKERJAAN',
      items: [
        {
          href: '/admin/dashboard',
          label: 'Dashboard',
          icon: '⌂',
        },
        {
          href: '/admin/assignments',
          label: 'Tugas saya',
          icon: '▤',
        },
        {
          href: '/admin/map',
          label: 'Peta tugas',
          icon: '⌖',
        },
        {
          href: '/admin/history',
          label: 'Riwayat tugas',
          icon: '◷',
        },
      ],
    },
    {
      label: 'AKUN',
      items: [
        {
          href: '/admin/notifications',
          label: 'Notifikasi',
          icon: '♧',
        },
        {
          href: '/admin/profile',
          label: 'Profil',
          icon: '○',
        },
      ],
    },
  ],
};

/** Checks whether path is active. */
function isActivePath(pathname: string | null, href: string) {
  if (!pathname) return false;
  const route = href.replace('/admin', '') || '/';
  return (
    pathname === href || pathname === route || pathname.startsWith(
      `${route}/`,
    )
  );
}

/** Renders admin shell for the application. */
export function AdminShell(
  { children }: Readonly<{ children: ReactNode }>,
) {
  const [logoutError, setLogoutError] = useState('');
  const pathname = window.location.pathname;
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const role = session.data?.role ?? 'ADMIN';
  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: getProfile,
    enabled: Boolean(session.data),
    retry: false,
  });
  const dashboard = useQuery({
    queryKey: ['dashboard', session.data?.role ?? 'none'],
    queryFn:
      role === 'ADMIN'
        ? getAdminDashboard
        : role === 'SUPERVISOR'
          ? getSupervisorDashboard
          : getOfficerDashboard,
    enabled: Boolean(session.data),
    refetchInterval: 30_000,
    retry: false,
  });
  const notificationCountQuery = useQuery({
    queryKey: ['admin-notification-count', session.data?.userId],
    queryFn: getAdminNotificationCount,
    enabled: Boolean(session.data),
    refetchInterval: 30_000,
    retry: false,
  });

  if (session.isPending) {
    return (
      <main className="admin-login">
        <p className="admin-muted">Memeriksa sesi internal...</p>
      </main>
    );
  }

  if (session.isError) {
    return (
      <main className="admin-login">
        <section className="admin-login-box">
          <p className="admin-error">
            Sesi internal tidak valid atau sudah berakhir.
          </p>
          <a
            className="admin-button admin-button-primary"
            href="/admin/login"
          >
            Masuk kembali
          </a>
        </section>
      </main>
    );
  }

  if (!session.data)
    return (
      <main className="admin-login">
        <p className="admin-muted">Memeriksa sesi internal...</p>
      </main>
    );

  const roleLabel = roleLabels[role];
  const displayName = profile.data?.value.displayName ??
    session.data.userId;
  const initials = displayName
    .split(/[\s-]+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const navigation = navigationByRole[role];
  const notificationCount = notificationCountQuery.data?.count ?? 0;
  /** Selects the label and styling for the current status badge. */
  const badgeFor = (
    item: NavItem,
    values: AdminDashboardDto | undefined,
  ) => {
    if (!values) return undefined;
    if (item.label === 'Laporan masuk') return String(
      values.waitingVerification,
    );
    if (
      item.label === 'Laporan terlambat' || item.label === 'Terlambat'
    )
      return String(values.overdue);
    if (item.label === 'Tugas saya') return String(
      values.activeTasks,
    );
    if (item.label === 'Prioritas tinggi') return String(
      values.priorityHigh,
    );
    if (item.label === 'Verifikasi hasil') return String(
      values.waitingResult,
    );
    if (item.label === 'Perlu eskalasi') return String(
      values.needsEscalation,
    );
    return undefined;
  };

  return (
    <div className="admin-app">
      <header className="admin-topbar">
        <a
          className="admin-topbar-brand"
          href="/admin/dashboard"
          aria-label="SIPFAS dashboard"
        >
          <img
            src="/admin/assets/sipfas-wordmark.png"
            alt="SIPFAS"
          />
        </a>
        <div className="admin-topbar-actions">
          <span className="admin-product-label">SIPFAS Internal</span>
          <button
            className="admin-notification-button"
            type="button"
            aria-label={`Notifikasi, ${notificationCount} belum dibaca`}
            onClick={() => window.location.assign(
              '/admin/notifications',
            )}
          >
            ♧{notificationCount > 0 && <i>{notificationCount}</i>}
          </button>
          <span className="admin-topbar-divider" />
          <div className="admin-user-menu">
            <span className="admin-avatar">{initials}</span>
            <a
              className="admin-user-meta"
              href="/admin/profile"
            >
              <strong>{displayName}</strong>
              <small>{roleLabel}</small>
            </a>
            <button
              className="admin-logout"
              type="button"
              aria-label="Keluar"
              onClick={() =>
                void logoutAdmin()
                  .then(() => window.location.assign('/admin/login'))
                  .catch(() =>
                    setLogoutError(
                      'Keluar gagal. Periksa koneksi lalu coba lagi.',
                    ),
                  )
              }
            >
              ↘
            </button>
          </div>
        </div>
      </header>

      <div className="admin-body">
        <aside className="admin-sidebar">
          <div className="admin-workspace-label">RUANG KERJA</div>
          <div className="admin-workspace-role">{roleLabel}</div>
          <div className="admin-sidebar-rule" />
          <nav
            className="admin-nav"
            aria-label="Navigasi Admin"
          >
            {navigation.map((section, sectionIndex) => (
              <div key={section.label}>
                <div
                  className={`admin-nav-section${
                    sectionIndex ? ' admin-nav-section-spaced' : ''
                  }`}
                >
                  {section.label}
                </div>
                {section.items.map((item) => (
                  <a
                    className={isActivePath(
                      pathname,
                      item.href,
                    ) ? 'is-active' : ''}
                    href={item.href}
                    key={item.href}
                    aria-current={
                      isActivePath(
                        pathname,
                        item.href,
                      ) ? 'page' : undefined
                    }
                  >
                    <span className="admin-nav-icon">{item.icon}</span>
                    <span>{item.label}</span>
                    {badgeFor(item, dashboard.data) && (
                      <b className="admin-nav-badge">
                        {badgeFor(item, dashboard.data)}
                      </b>
                    )}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          <div className="admin-help-card">
            <span>?</span>
            <div>
              <strong>Butuh bantuan?</strong>
              <small>Hubungi pusat layanan</small>
            </div>
          </div>
        </aside>
        <main className="admin-main">
          {logoutError && (
            <p
              className="admin-error"
              role="alert"
            >
              {logoutError}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
