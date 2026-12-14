import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAdminSession } from '../../../lib/api-client';
import InternalReportMap from '../../../features/maps/internal-report-map';

/** Renders the map reports page. */
export default function MapReportsPage() {
  const [
    mapFilter,
    setMapFilter,
  ] = useState<'all' | 'priority' | 'overdue'>('all');
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const role = session.data?.role;

  if (session.isPending) return <p
    className="admin-muted"
  >Memuat peta laporan...</p>;
  if (session.isError || !role)
    return (
      <p
        className="admin-error"
        role="alert"
      >
        Data peta tidak dapat dimuat dari server.
      </p>
    );

  const filters =
    mapFilter === 'priority'
      ? { priority: 'TINGGI' as const }
      : mapFilter === 'overdue'
        ? { overdue: true }
        : {};
  return (
    <div className="admin-map-page">
      <div
        className="admin-page-heading admin-page-heading-with-action"
      >
        <div>
          <h1>{role === 'OFFICER'
            ? 'Peta tugas'
            : 'Peta laporan'}</h1>
          <p>Lokasi laporan yang dapat Anda akses.</p>
        </div>
        <button
          className="admin-outline-button"
          type="button"
          onClick={() => window.location.assign(
            '/admin/reports/incoming',
          )}
        >
          Lihat daftar
        </button>
      </div>
      <div className="admin-map-toolbar">
        <div className="admin-filter-tabs">
          {(
            [
              ['all', 'Semua status'],
              ['priority', 'Prioritas tinggi'],
              ['overdue', 'Melewati SLA'],
            ] as const
          ).map(([value, label]) => (
            <button
              className={mapFilter === value ? 'is-selected' : ''}
              type="button"
              key={value}
              onClick={() => setMapFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <section aria-label="Peta lokasi laporan">
        <InternalReportMap
          role={role}
          filters={filters}
        />
      </section>
    </div>
  );
}
