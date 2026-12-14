import { ReportQueue } from './report-queue';
import type {
  AdminReportSummaryDto,
  InternalRole,
} from '@sipfas/shared-types';

export const roleLabels: Record<InternalRole, string> = {
  ADMIN: 'Admin Pemerintah',
  SUPERVISOR: 'Supervisor',
  OFFICER: 'Petugas Lapangan',
};

/** Formats report status for display. */
export function reportStatusLabel(status: string) {
  return (
    {
      MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi',
      MENUNGGU_INFORMASI: 'Menunggu Informasi',
      TERVERIFIKASI: 'Terverifikasi',
      DIALIHKAN_KE_INSTANSI: 'Dialihkan ke Instansi',
      DIJADWALKAN: 'Dijadwalkan',
      PEMERIKSAAN_LAPANGAN: 'Pemeriksaan Lapangan',
      SEDANG_DITANGANI: 'Sedang Ditangani',
      MENUNGGU_VERIFIKASI_HASIL: 'Menunggu Verifikasi Hasil',
      PERLU_PERBAIKAN: 'Perlu Perbaikan',
      SELESAI: 'Selesai',
      MENUNGGU_EVALUASI: 'Menunggu Evaluasi',
      DIBUKA_KEMBALI: 'Dibuka Kembali',
      DITOLAK: 'Ditolak',
      DITUNDA: 'Ditunda',
      PERLU_ESKALASI: 'Perlu Eskalasi',
    }[status] ?? status
  );
}

/** Selects the CSS class used to display the report status. */
export function reportStatusClass(status: string) {
  if (status === 'SEDANG_DITANGANI' || status === 'TERVERIFIKASI')
    return 'admin-status-sedang_ditangani';
  if (status === 'SELESAI') return 'admin-status-selesai';
  return 'admin-status-menunggu';
}

/** Selects the CSS class used to display the report priority. */
export function reportPriorityClass(
  priority: AdminReportSummaryDto['priority'],
) {
  return `admin-priority-${(priority ?? 'belum').toLowerCase()}`;
}

/** Formats report priority for display. */
export function reportPriorityLabel(
  priority: AdminReportSummaryDto['priority'],
) {
  return priority
    ? priority[0] + priority.slice(1).toLowerCase()
    : 'Belum ditetapkan';
}

/** Renders demo stats for prototype UI. */
export function DemoStats({
  items,
  fourColumns = false,
}: Readonly<{
  items: Array<{
    label: string;
    value: string | number;
    note: string;
    icon: string;
    tone?: string;
  }>;
  fourColumns?: boolean;
}>) {
  return (
    <div
      className={`admin-stats-grid${fourColumns
        ? ' admin-stats-grid-four'
        : ''}`}
    >
      {items.map((item) => (
        <section
          className={`admin-stat-card is-${item.tone ?? 'navy'}`}
          key={item.label}
        >
          <div className="admin-stat-top">
            <span>{item.label}</span>
            <b>{item.icon}</b>
          </div>
          <strong>{item.value}</strong>
          <small>{item.note}</small>
        </section>
      ))}
    </div>
  );
}

/** Renders scoped report table for prototype UI. */
export function ScopedReportTable({
  initialFilter = 'all',
  focus,
}: Readonly<{
  initialFilter?: 'all' | 'active' | 'done' | 'overdue';
  showUpdated?: boolean;
  focus?: 'high-priority' | 'escalation' | 'verification' | 'history';
}>) {
  return (
    <ReportQueue
      initialFilter={initialFilter}
      {...(focus ? { focus } : {})}
    />
  );
}
