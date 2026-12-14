import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getRecapRange,
  getAdminSession,
} from '../../../lib/api-client';
import {
  createRecapExport,
  downloadRecap,
  type RecapExportFormat,
} from '../../../features/dashboard/recap-export';

const categoryLabels: Record<string, string> = {
  'jalan-berlubang': 'Jalan berlubang',
  'drainase-tersumbat': 'Drainase tersumbat',
  'lampu-jalan-rusak': 'Lampu jalan rusak',
  'lampu-jalan': 'Lampu jalan',
  'taman-rusak': 'Taman rusak',
  'taman-kota': 'Taman kota',
  'trotoar-rusak': 'Trotoar rusak',
  'fasilitas-lainnya': 'Fasilitas lainnya',
};

/** Renders the recap page. */
export default function RecapPage() {
  const [feedback, setFeedback] = useState('');
  const [
    exporting,
    setExporting,
  ] = useState<RecapExportFormat | null>(null);
  const [exportError, setExportError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const role = session.data?.role;
  const invalidRange = Boolean(from && to && from > to);
  const recap = useQuery({
    queryKey: [
      'recap',
      role,
      from,
      to,
    ],
    /** Resolves query fn for page. */
    queryFn: () => getRecapRange(from, to),
    enabled: (role === 'ADMIN' || role === 'SUPERVISOR') &&
      !invalidRange,
    retry: false,
  });
  const exportDisabled =
    !recap.data || recap.isError || recap.isFetching || invalidRange ||
      exporting !== null;

  /** Exports document. */
  async function exportDocument(format: RecapExportFormat) {
    if (exportDisabled || !recap.data) return;
    setExporting(format);
    setExportError('');
    setFeedback('');
    try {
      const blob = await createRecapExport(
        recap.data,
        { from, to },
        format,
      );
      downloadRecap(blob, `rekap-laporan.${format}`);
      setFeedback(
        `Rekap laporan berhasil diekspor ke ${format.toUpperCase()}.`,
      );
    } catch {
      setExportError(
        'Ekspor gagal. Periksa koneksi lalu coba lagi.',
      );
    } finally {
      setExporting(null);
    }
  }

  /** Exports CSV. */
  function exportCsv() {
    if (
      !recap.data || recap.isError || recap.isFetching || invalidRange
    ) return;
    const rows = [
      [
        'Periode pengajuan (WIB)',
        `${from || 'Awal data'} sampai ${to || 'Akhir data'}`,
      ],
      ['Ringkasan', 'Nilai'],
      ['Total laporan', String(recap.data.totalReports)],
      ['Selesai', String(recap.data.completedReports)],
      ['Terlambat', String(recap.data.overdueReports)],
      [
        'Rata-rata respons (hari)',
        String(recap.data.averageResponseDays),
      ],
      [],
      ['Kategori', 'Jumlah'],
      ...recap.data.categories.map((item) => [
        categoryLabels[item.categoryId] ?? item.categoryId,
        String(item.count),
      ]),
    ];
    const csv =
      '\uFEFF' +
      rows
        .map((row) =>
          row
            .map(
              (value) =>
                `"${(/^[\s]*[=+@-]/.test(value)
                  ? `'${value}`
                  : value).replaceAll('"', '""')}"`,
            )
            .join(','),
        )
        .join('\r\n');
    downloadRecap(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      'rekap-laporan.csv',
    );
    setFeedback('Rekap laporan berhasil diekspor ke CSV.');
  }

  if (session.isPending) return <p
    className="admin-muted"
  >Memuat sesi...</p>;
  if (session.isError || role === 'OFFICER')
    return (
      <p
        className="admin-error"
        role="alert"
      >
        Rekap hanya tersedia untuk Admin dan Supervisor.
      </p>
    );
  const data = recap.data ?? {
    totalReports: 0,
    completedReports: 0,
    overdueReports: 0,
    averageResponseDays: 0,
    categories: [],
  };
  const maxCount = Math.max(
    1,
    ...data.categories.map((item) => item.count)
  );
  return (
    <div className="admin-recap-page">
      <div
        className="admin-page-heading admin-page-heading-with-action"
      >
        <div>
          <h1>Rekap laporan</h1>
          <p>Ringkasan berdasarkan tanggal pengajuan (WIB) dan scope Anda.</p>
        </div>
        <div className="admin-heading-actions">
          <label>
            Dari
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Sampai
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => {
              setFrom('');
              setTo('');
            }}
          >
            Semua data
          </button>
          <button
            className="admin-button admin-button-plain"
            type="button"
            disabled={!recap.data || recap.isError ||
              recap.isFetching ||
              invalidRange}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
      </div>
      {invalidRange ? (
        <p
          className="admin-error"
          role="alert"
        >
          Tanggal sampai harus sama dengan atau sesudah tanggal dari.
        </p>
      ) : (
        recap.isPending && <p role="status">Memuat rekap...</p>
      )}
      {recap.isError && (
        <div role="alert">
          <p className="admin-error">{recap.error.message}</p>
          <button
            className="admin-button"
            onClick={() => void recap.refetch()}
          >
            Coba lagi
          </button>
        </div>
      )}
      {feedback && (
        <p
          className="admin-demo-note"
          role="status"
        >
          {feedback}
        </p>
      )}
      <div className="admin-heading-actions">
        <button
          className="admin-button"
          disabled={exportDisabled}
          onClick={() => void exportDocument('pdf')}
        >
          {exporting === 'pdf' ? 'Menyiapkan PDF...' : 'Export PDF'}
        </button>
        <button
          className="admin-button"
          disabled={exportDisabled}
          onClick={() => void exportDocument('xlsx')}
        >
          {exporting === 'xlsx'
            ? 'Menyiapkan XLSX...'
            : 'Export XLSX'}
        </button>
      </div>
      {exportError && (
        <p
          className="admin-error"
          role="alert"
        >
          {exportError}
        </p>
      )}
      {recap.data && !recap.isError && !invalidRange && (
        <>
          <div className="admin-stats-grid admin-stats-grid-four">
            {[
              [
                'Total laporan',
                data.totalReports,
                'Dalam scope Anda',
                '▤',
                'navy',
              ],
              [
                'Selesai',
                data.completedReports,
                'Status selesai',
                '✓',
                'yellow',
              ],
              [
                'Rata-rata respons',
                `${String(
                  data.averageResponseDays,
                ).replace('.', ',')} hari`,
                'Waktu sampai respons admin pertama',
                '◷',
                'green',
              ],
              [
                'Terlambat',
                data.overdueReports,
                'Perlu tindak lanjut',
                '!',
                'orange',
              ],
            ].map(([
              label,
              value,
              note,
              icon,
              tone,
            ]) => (
              <section
                className={`admin-stat-card is-${tone}`}
                key={String(label)}
              >
                <div className="admin-stat-top">
                  <span>{label}</span>
                  <b>{icon}</b>
                </div>
                <strong>{value}</strong>
                <small>{note}</small>
              </section>
            ))}
          </div>
          <section
            className="admin-activity-card admin-distribution-card"
          >
            <div className="admin-card-heading">
              <div>
                <h2>Distribusi laporan per kategori</h2>
                <p>Kategori laporan yang tersedia dalam scope Anda.</p>
              </div>
            </div>
            <div className="admin-distribution-list">
              {data.categories.map((item) => (
                <div key={item.categoryId}>
                  <div>
                    <span>{categoryLabels[item.categoryId] ??
                      item.categoryId}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <span className="admin-distribution-bar">
                    <i
                      style={{
                        width: `${Math.round(
                          (item.count / maxCount) * 100,
                        )}%`,
                      }}
                    />
                  </span>
                </div>
              ))}
              {data.categories.length === 0 && (
                <p
                  className="admin-empty"
                >Belum ada laporan untuk direkap.</p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
