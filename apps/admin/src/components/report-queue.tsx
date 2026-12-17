import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getReportQueue } from '../lib/api-client';
type Filter = 'all' | 'active' | 'done' | 'overdue' | 'incoming';
/** Renders report queue for the application. */
export function ReportQueue({
  initialFilter = 'all',
  focus,
}: {
  initialFilter?: Filter;
  focus?: string;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const query = useQuery({
    queryKey: [
      'report-queue',
      page,
      search,
      filter,
      focus,
    ],
    /** Resolves query fn for report queue. */
    queryFn: () => getReportQueue(
      page,
      search,
      filter,
      focus,
    ),
    refetchInterval: 30_000,
    retry: false,
  });
  return (
    <>
      <div className="admin-report-toolbar">
        <div className="admin-filter-tabs">
          {[
            ...(initialFilter === 'incoming'
              ? [['incoming', 'Masuk'] as const]
              : []),
            ['all', 'Semua'] as const,
            ['active', 'Aktif'] as const,
            ['done', 'Selesai'] as const,
            ['overdue', 'Terlambat'] as const,
          ].map(([value, label]) => (
            <button
              className={filter === value ? 'is-selected' : ''}
              type="button"
              key={value}
              onClick={() => {
                setPage(1);
                setFilter(value);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="admin-search">
          <input
            value={search}
            maxLength={200}
            placeholder="Cari nomor, kategori, lokasi..."
            aria-label="Cari laporan"
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
        </label>
      </div>
      {query.isPending ? (
        <p>Memuat laporan...</p>
      ) : query.isError ? (
        <p
          className="admin-error"
          role="alert"
        >
          {query.error.message}
        </p>
      ) : (
        <>
          <section className="admin-table-wrap">
            <table className="admin-table admin-report-table">
              <thead>
                <tr>
                  <th>Nomor laporan</th>
                  <th>Kategori dan lokasi</th>
                  <th>Status</th>
                  <th>Prioritas</th>
                  <th>Diperbarui</th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((report) => (
                  <tr key={report.reportId}>
                    <td>
                      <a
                        href={`/admin/reports/${encodeURIComponent(
                          report.reportId,
                        )}`}
                      >
                        {report.reportNumber}
                      </a>
                      {report.lastPublicFollowUpAt &&
                        <small>Tindak lanjut baru</small>}
                    </td>
                    <td>
                      <strong>{report.categoryId.replaceAll('-', ' ')}</strong>
                      <small>{report.address ??
                        report.departmentId}</small>
                    </td>
                    <td>
                      {report.status.replaceAll('_', ' ')}
                      {report.isOverdue && <small>Terlambat</small>}
                    </td>
                    <td>{report.priority ?? 'Belum ditetapkan'}</td>
                    <td>{new Date(
                      report.updatedAt,
                    ).toLocaleString('id-ID')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!query.data.items.length && (
              <p
                className="admin-empty"
              >Tidak ada laporan yang sesuai.</p>
            )}
          </section>
          <div className="admin-report-toolbar">
            <button
              className="admin-button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Sebelumnya
            </button>
            <p>
              Halaman {page}{" dari "}
              {Math.max(
                1,
                Math.ceil(query.data.total / query.data.pageSize),
              )}{" · "}
              {query.data.total} laporan
            </p>
            <button
              className="admin-button"
              disabled={page * query.data.pageSize >= query.data.total}
              onClick={() => setPage(page + 1)}
            >
              Berikutnya
            </button>
          </div>
        </>
      )}
    </>
  );
}
