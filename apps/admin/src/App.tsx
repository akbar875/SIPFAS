import { useEffect } from 'react';
import { Providers } from './app/providers';
import AdminLoginPage from './app/(auth)/login/page';
import AssignmentsPage from './app/(workspace)/assignments/page';
import AuditLogPage from './app/(workspace)/audit-log/page';
import DashboardPage from './app/(workspace)/dashboard/page';
import EscalationsPage from './app/(workspace)/escalations/page';
import HighPriorityPage from './app/(workspace)/high-priority/page';
import HistoryPage from './app/(workspace)/history/page';
import MapReportsPage from './app/(workspace)/map/page';
import MasterDataPage from './app/(workspace)/master/page';
import NotificationsPage from './app/(workspace)/notifications/page';
import OverdueReportsPage from './app/(workspace)/overdue/page';
import PerformancePage from './app/(workspace)/performance/page';
import ProfilePage from './app/(workspace)/profile/page';
import RecapPage from './app/(workspace)/recap/page';
import SecurityPage from './app/(workspace)/security/page';
import VerificationPage from './app/(workspace)/verification/page';
import FeedbackPage from './app/(workspace)/feedback/page';
import IncomingReportsPage from './app/(workspace)/reports/incoming/page';
import { ReportDetail } from './features/reports/report-detail';
import { AdminShell } from './components/admin-shell';
import ServiceOperationsPage from
  './features/dashboard/service-operations-page';

/** Resolves a link relative to the admin application’s base path. */
function adminPath() {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.startsWith('/admin') ? path.slice(
    '/admin'.length,
  ) || '/' : path || '/';
}

/** Renders page not found for current application. */
function PageNotFound() {
  return (
    <section className="admin-card">
      <h1>Halaman tidak ditemukan</h1>
      <p
        className="admin-muted"
      >Halaman yang Anda cari belum tersedia di ruang kerja ini.</p>
      <a
        className="admin-button admin-button-primary"
        href="/admin/dashboard"
      >
        Kembali ke dashboard
      </a>
    </section>
  );
}

/** Renders workspace route for current application. */
function WorkspaceRoute() {
  const path = adminPath();
  const reportMatch = path.match(/^\/reports\/([^/]+)$/);
  let content: React.ReactNode;

  if (
    path === '/' || path === '/dashboard'
  ) content = <DashboardPage />;
  else if (path === '/reports/incoming')
    content = <IncomingReportsPage />;
  else if (reportMatch)
    content = (
      <>
        <div className="admin-page-heading">
          <div>
            <h1>Detail laporan</h1>
            <p>Informasi lengkap laporan yang dapat Anda akses.</p>
          </div>
        </div>
        <ReportDetail
          reportId={decodeURIComponent(reportMatch[1] ?? '')}
        />
      </>
    );
  else if (path === '/assignments') content = <AssignmentsPage />;
  else if (path === '/map') content = <MapReportsPage />;
  else if (path === '/overdue') content = <OverdueReportsPage />;
  else if (path === '/high-priority')
    content = <HighPriorityPage />;
  else if (path === '/escalations') content = <EscalationsPage />;
  else if (path === '/verification')
    content = <VerificationPage />;
  else if (path === '/history') content = <HistoryPage />;
  else if (path === '/performance') content = <PerformancePage />;
  else if (path === '/master') content = <MasterDataPage />;
  else if (path === '/service-operations')
    content = <ServiceOperationsPage />;
  else if (path === '/recap') content = <RecapPage />;
  else if (path === '/security') content = <SecurityPage />;
  else if (path === '/audit-log') content = <AuditLogPage />;
  else if (path === '/notifications')
    content = <NotificationsPage />;
  else if (path === '/feedback') content = <FeedbackPage />;
  else if (path === '/profile') content = <ProfilePage />;
  else content = <PageNotFound />;

  return <AdminShell>{content}</AdminShell>;
}

/**
 * Composes the application layout and selects the page for the current
 * route.
 */
export default function App() {
  useEffect(() => {
    document.title = window.location.pathname.endsWith('/login')
      ? 'Login petugas | SIPFAS'
      : 'SIPFAS ADMIN';
  }, []);

  const path = adminPath();
  if (path === '/login') return <AdminLoginPage />;
  return (
    <Providers>
      <WorkspaceRoute />
    </Providers>
  );
}
