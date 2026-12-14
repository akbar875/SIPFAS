import { useQuery } from '@tanstack/react-query';
import {
  getAdminDashboard,
  getAdminFeedbackSummary,
  getAdminSession,
  getOfficerDashboard,
  getSupervisorDashboard,
} from '../../lib/api-client';
import { DemoStats } from '../../components/prototype-ui';
import type { AdminDashboardDto } from '@sipfas/shared-types';
import { DashboardAnalytics } from './dashboard-analytics';

type DashboardValues = AdminDashboardDto;

/** Manages role dashboard. */
function useRoleDashboard(role?: 'ADMIN' | 'SUPERVISOR' | 'OFFICER') {
  return useQuery({
    queryKey: ['dashboard', role],
    queryFn:
      role === 'ADMIN'
        ? getAdminDashboard
        : role === 'SUPERVISOR'
          ? getSupervisorDashboard
          : getOfficerDashboard,
    enabled: Boolean(role),
    refetchInterval: 30_000,
    retry: false,
  });
}

/** Renders admin dashboard for the application. */
export function AdminDashboard() {
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const dashboard = useRoleDashboard(session.data?.role);

  if (session.isError)
    return <p
      className="admin-error"
    >Sesi internal tidak valid atau sudah berakhir.</p>;
  if (session.isPending || dashboard.isPending)
    return <p className="admin-muted">Memuat ruang kerja...</p>;
  if (dashboard.isError || !dashboard.data)
    return (
      <section className="admin-card">
        <p
          className="admin-error"
          role="alert"
        >
          Ringkasan ruang kerja gagal dimuat.
        </p>
        <button
          className="admin-button"
          onClick={() => void dashboard.refetch()}
        >
          Coba lagi
        </button>
      </section>
    );

  const values: DashboardValues = dashboard.data;
  return (
    <>
      {session.data.role === 'SUPERVISOR' ? (
        <SupervisorDashboard values={values} />
      ) : session.data.role === 'OFFICER' ? (
        <OfficerDashboard values={values} />
      ) : (
        <AdminGovernmentDashboard values={values} />
      )}
      <DashboardAnalytics
        values={values}
        role={session.data.role}
      />
    </>
  );
}

/** Renders admin government dashboard for admin dashboard. */
function AdminGovernmentDashboard(
  { values }: Readonly<{ values: DashboardValues }>,
) {
  const feedback = useQuery({
    queryKey: ['admin-feedback-summary'],
    queryFn: getAdminFeedbackSummary,
    retry: false,
  });
  const summary = values.feedback ?? feedback.data?.data;
  return (
    <div className="admin-dashboard-page">
      <div className="admin-page-heading">
        <div>
          <h1>Selamat datang di SIPFAS Internal.</h1>
          <p>
            Prioritaskan laporan yang perlu diperiksa dan diarahkan hari ini.
          </p>
        </div>
      </div>
      <DemoStats
        fourColumns
        items={[
          {
            label: 'Total laporan',
            value: values.totalReports,
            note: 'Dalam scope Anda',
            icon: '▤',
            tone: 'navy',
          },
          {
            label: 'Perlu diverifikasi',
            value: values.waitingVerification,
            note: 'Menunggu pemeriksaan',
            icon: '!',
            tone: 'yellow',
          },
          {
            label: 'Belum ditugaskan',
            value: values.unassigned,
            note: 'Perlu diarahkan',
            icon: '↗',
            tone: 'green',
          },
          {
            label: 'Terlambat',
            value: values.overdue,
            note: 'Perlu tindak lanjut',
            icon: '◷',
            tone: 'orange',
          },
        ]}
      />
      <ActionQueue
        links={[
          [
            'Laporan masuk',
            values.waitingVerification,
            '/admin/reports/incoming',
          ],
          [
            'Belum ditugaskan',
            values.unassigned,
            '/admin/assignments',
          ],
          ['Laporan terlambat', values.overdue, '/admin/overdue'],
        ]}
      />
      <section className="admin-card admin-dashboard-feedback-card">
        <div className="admin-card-heading">
          <div>
            <h2>Penilaian masyarakat</h2>
            <p>Rating dari hasil penanganan yang telah selesai.</p>
          </div>
          <a
            className="admin-detail-link"
            href="/admin/feedback"
          >
            Lihat penilaian →
          </a>
        </div>
        {feedback.isError && !values.feedback ? (
          <p className="admin-error">Penilaian tidak dapat dimuat.</p>
        ) : summary ? (
          <div className="admin-dashboard-feedback-content">
            <div>
              <strong className="admin-dashboard-feedback-average">
                {summary.averageRating === null
                  ? '—'
                  : `${summary.averageRating.toFixed(1)} / 5`}
              </strong>
              <span>{summary.totalRatings} penilaian</span>
            </div>
            <div>
              <strong>{summary.pendingModeration}</strong>
              <span>feedback menunggu moderasi sebelum tayang</span>
            </div>
          </div>
        ) : (
          <p className="admin-muted">Belum ada penilaian.</p>
        )}
      </section>
    </div>
  );
}

/** Renders supervisor dashboard for admin dashboard. */
function SupervisorDashboard(
  { values }: Readonly<{ values: DashboardValues }>,
) {
  return (
    <div className="admin-dashboard-page">
      <div className="admin-page-heading">
        <div>
          <h1>Selamat datang di SIPFAS Internal.</h1>
          <p>Pantau kualitas penanganan, SLA, dan pekerjaan yang menunggu
             verifikasi.</p>
        </div>
      </div>
      <DemoStats
        fourColumns
        items={[
          {
            label: 'Laporan dalam scope',
            value: values.totalReports,
            note: 'Dapat Anda akses',
            icon: '▤',
            tone: 'navy',
          },
          {
            label: 'Prioritas tinggi',
            value: values.priorityHigh,
            note: 'Perlu perhatian',
            icon: '↑',
            tone: 'yellow',
          },
          {
            label: 'Perlu eskalasi',
            value: values.needsEscalation,
            note: 'Membutuhkan keputusan',
            icon: '!',
            tone: 'green',
          },
          {
            label: 'Menunggu hasil',
            value: values.waitingResult,
            note: 'Perlu diverifikasi',
            icon: '◷',
            tone: 'orange',
          },
        ]}
      />
      <ActionQueue
        links={[
          [
            'Semua laporan',
            values.totalReports,
            '/admin/reports/incoming',
          ],
          [
            'Prioritas tinggi',
            values.priorityHigh,
            '/admin/high-priority',
          ],
          [
            'Verifikasi hasil',
            values.waitingResult,
            '/admin/verification',
          ],
          [
            'Perlu eskalasi',
            values.needsEscalation,
            '/admin/escalations',
          ],
        ]}
      />
    </div>
  );
}

/** Renders officer dashboard for admin dashboard. */
function OfficerDashboard(
  { values }: Readonly<{ values: DashboardValues }>,
) {
  return (
    <div className="admin-dashboard-page">
      <div className="admin-page-heading">
        <div>
          <h1>Selamat datang di SIPFAS Internal.</h1>
          <p>Berikut pekerjaan yang perlu Anda selesaikan di lapangan.</p>
        </div>
      </div>
      <DemoStats
        fourColumns
        items={[
          {
            label: 'Tugas aktif',
            value: values.activeTasks,
            note: 'Dalam tanggung jawab Anda',
            icon: '▤',
            tone: 'navy',
          },
          {
            label: 'Prioritas tinggi',
            value: values.priorityHigh,
            note: 'Perlu didahulukan',
            icon: '↑',
            tone: 'yellow',
          },
          {
            label: 'Terlambat',
            value: values.overdue,
            note: 'Perlu segera ditindaklanjuti',
            icon: '!',
            tone: 'green',
          },
          {
            label: 'Belum diproses',
            value: values.analytics?.pendingTasks ?? 0,
            note: 'Menunggu langkah berikutnya',
            icon: '◷',
            tone: 'orange',
          },
        ]}
      />
      <ActionQueue
        links={[
          ['Tugas saya', values.activeTasks, '/admin/assignments'],
          ['Peta tugas', values.activeTasks, '/admin/map'],
          [
            'Riwayat tugas',
            values.analytics?.historyTasks ?? 0,
            '/admin/history',
          ],
        ]}
      />
    </div>
  );
}

/** Renders action queue for admin dashboard. */
function ActionQueue(
  {
    links,
  }: Readonly<{ links: Array<[string, number, string]> }>,
) {
  return (
    <section className="admin-activity-card admin-action-queue">
      <div className="admin-card-heading">
        <div>
          <h2>Antrean tindakan</h2>
          <p>Jumlah dihitung dari data yang diizinkan oleh server.</p>
        </div>
      </div>
      <div className="admin-summary-lines">
        {links.map(([label, value, href]) => (
          <div key={href}>
            <strong>{label}</strong>
            <span>
              <b>{value}</b> <a href={href}>Buka</a>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
