import type {
  AdminDashboardDto,
  InternalRole,
} from '@sipfas/shared-types';
import {
  DemoStats,
  reportPriorityLabel,
  reportStatusLabel,
} from '../../components/prototype-ui';

/** Renders dashboard analytics for the application. */
export function DashboardAnalytics({
  values,
  role,
}: Readonly<{ values: AdminDashboardDto; role: InternalRole }>) {
  const data = values.analytics;
  if (!data) return null;
  const monthlyMax = Math.max(
    1,
    ...data.monthly.map((item) => item.count)
  );
  const stats =
    role === 'OFFICER'
      ? [
          {
            label: 'Sedang ditangani',
            value: data.handling,
            note: 'Pekerjaan berjalan',
            icon: '↗',
          },
          {
            label: 'Menunggu verifikasi hasil',
            value: values.waitingResult,
            note: 'Menunggu keputusan supervisor',
            icon: '◷',
          },
          {
            label: 'Selesai',
            value: data.completed,
            note: 'Hasil telah disetujui',
            icon: '✓',
          },
          {
            label: 'Darurat aktif',
            value: data.emergency,
            note: 'Perlu didahulukan',
            icon: '!',
          },
        ]
      : role === 'ADMIN'
        ? [
            {
              label: 'Laporan hari ini',
              value: data.reportsToday,
              note: 'Tanggal pengajuan WIB',
              icon: '◷',
            },
            {
              label: 'Sedang ditangani',
              value: data.handling,
              note: 'Pekerjaan berjalan',
              icon: '↗',
            },
            {
              label: 'Selesai',
              value: data.completed,
              note: 'Hasil telah disetujui',
              icon: '✓',
            },
            {
              label: 'Ditolak',
              value: data.rejected,
              note: 'Tidak memenuhi persyaratan',
              icon: '!',
            },
            {
              label: 'Dialihkan ke instansi',
              value: data.routed,
              note: 'Menunggu penanganan instansi',
              icon: '↗',
            },
          ]
        : [
            {
              label: 'Laporan aktif',
              value: values.activeTasks,
              note: 'Dalam scope Anda',
              icon: '▤',
            },
            {
              label: 'Darurat aktif',
              value: data.emergency,
              note: 'Perlu didahulukan',
              icon: '!',
            },
            {
              label: 'Terlambat',
              value: values.overdue,
              note: 'Melewati target',
              icon: '◷',
            },
            {
              label: 'Dibuka kembali',
              value: data.reopened,
              note: 'Perlu penanganan ulang',
              icon: '↗',
            },
            {
              label: 'SLA tepat waktu',
              value: data.onTimePercent === null
                ? '—'
                : `${data.onTimePercent}%`,
              note: 'Laporan selesai dengan target',
              icon: '✓',
            },
            {
              label: 'Rata-rata penyelesaian',
              value:
                data.averageCompletionDays === null
                  ? '—'
                  : `${data.averageCompletionDays} hari`,
              note: 'Dari pengajuan sampai selesai',
              icon: '◷',
            },
          ];

  return (
    <div className="admin-dashboard-analytics">
      <DemoStats
        fourColumns
        items={stats}
      />
      <p className="admin-muted">
        {"Diperbarui "}
        {new Date(data.generatedAt).toLocaleString(
          'id-ID',
          { timeZone: 'Asia/Jakarta' },
        )} WIB.
        Ringkasan diperbarui otomatis setiap 30 detik.
      </p>
      {role !== 'OFFICER' && (
        <div className="admin-dashboard-chart-grid">
          <section className="admin-card">
            <h2>Laporan bulanan</h2>
            <p className="admin-muted">
              Enam bulan terakhir berdasarkan tanggal pengajuan WIB.
            </p>
            <div className="admin-dashboard-bars">
              {data.monthly.map((item) => (
                <div key={item.month}>
                  <span>
                    {new Date(
                      `${item.month}-01T00:00:00+07:00`,
                    ).toLocaleDateString('id-ID', {
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'Asia/Jakarta',
                    })}
                  </span>
                  <span
                    className="admin-dashboard-bar-track"
                    aria-hidden="true"
                  >
                    <i
                      style={{
                        width: `${(item.count / monthlyMax) * 100}%`,
                      }}
                    />
                  </span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          </section>
          <section className="admin-card">
            <h2>Kategori terbanyak</h2>
            <div className="admin-summary-lines">
              {data.categories.map((item) => (
                <div key={item.categoryId}>
                  <strong>{item.categoryId.replaceAll('-', ' ')}</strong>
                  <span>{item.count}</span>
                </div>
              ))}
              {!data.categories.length && <p
                className="admin-empty"
              >Belum ada laporan.</p>}
            </div>
          </section>
          <section className="admin-card">
            <h2>Distribusi status</h2>
            <div className="admin-summary-lines">
              {data.statuses.map((item) => (
                <div key={item.status}>
                  <strong>{reportStatusLabel(item.status)}</strong>
                  <span>{item.count}</span>
                </div>
              ))}
              {!data.statuses.length && <p
                className="admin-empty"
              >Belum ada laporan.</p>}
            </div>
          </section>
        </div>
      )}
      <section className="admin-card">
        <h2>{role === 'OFFICER'
          ? 'Laporan tugas terbaru'
          : 'Laporan terbaru'}</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nomor laporan</th>
                <th>Kategori</th>
                <th>Status</th>
                <th>Prioritas</th>
                <th>Diajukan (WIB)</th>
              </tr>
            </thead>
            <tbody>
              {data.latestReports.map((report) => (
                <tr key={report.reportId}>
                  <td>
                    <a
                      href={`/admin/reports/${encodeURIComponent(
                        report.reportId,
                      )}`}
                    >
                      {report.reportNumber}
                    </a>
                  </td>
                  <td>{report.categoryId.replaceAll('-', ' ')}</td>
                  <td>{reportStatusLabel(report.status)}</td>
                  <td>{reportPriorityLabel(report.priority)}</td>
                  <td>
                    {new Date(
                      report.createdAt,
                    ).toLocaleString('id-ID', {
                      timeZone: 'Asia/Jakarta',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.latestReports.length && (
          <p
            className="admin-empty"
          >Belum ada laporan dalam akses Anda.</p>
        )}
      </section>
    </div>
  );
}
