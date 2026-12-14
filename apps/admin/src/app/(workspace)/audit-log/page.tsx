import {
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import type {
  SupervisorAuditEntryDto,
} from '@sipfas/shared-types';
import {
  ApiClientError,
  getAdminSession,
  getAuditLog,
  getSupervisorAuditActivities,
  type SupervisorAuditActivitiesQuery,
} from '../../../lib/api-client';

type DatePreset = 'today' | '7' | '30' | 'custom';
type PageSize = 20 | 50 | 100;

const eventOptions = [
  ['REPORT_VERIFIED', 'Laporan diverifikasi'],
  ['REPORT_INFORMATION_REQUESTED', 'Informasi tambahan diminta'],
  ['REPORT_REJECTED', 'Laporan ditolak'],
  ['REPORT_ROUTED', 'Laporan diarahkan ke instansi'],
  ['OFFICER_ASSIGNED', 'Petugas ditugaskan'],
  ['FIELD_INSPECTION_STARTED', 'Pemeriksaan dimulai'],
  ['HANDLING_STARTED', 'Penanganan dimulai'],
  ['WORK_RESULT_SUBMITTED', 'Hasil pekerjaan dikirim'],
  ['WORK_REPAIR_REQUESTED', 'Perbaikan diminta'],
  ['WORK_RESULT_RESUBMITTED', 'Hasil perbaikan dikirim'],
  ['WORK_APPROVED', 'Pekerjaan selesai'],
  [
    'PUBLIC_REPORT_FOLLOW_UP_SUBMITTED',
    'Tindak lanjut publik dikirim',
  ],
] as const;

const actorRoleOptions = [
  ['ADMIN', 'Admin Pemerintah'],
  ['SUPERVISOR', 'Supervisor'],
  ['OFFICER', 'Petugas Lapangan'],
  ['PUBLIC_TRACKING', 'Masyarakat'],
] as const;

const stateLabels: Record<string, string> = {
  MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi',
  TERVERIFIKASI: 'Terverifikasi',
  MENUNGGU_VERIFIKASI_HASIL: 'Menunggu Verifikasi Hasil',
  SELESAI: 'Selesai',
  DIALIHKAN_KE_INSTANSI: 'Dialihkan ke Instansi',
  DIJADWALKAN: 'Dijadwalkan',
  PEMERIKSAAN_LAPANGAN: 'Pemeriksaan Lapangan',
  SEDANG_DITANGANI: 'Sedang Ditangani',
  PERLU_PERBAIKAN: 'Perlu Perbaikan',
};

const actorRoleLabels = Object.fromEntries(
  actorRoleOptions,
) as Record<
  string,
  string
>;

/** Formats date. */
function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

/** Formats a date for use in an HTML date field. */
function formatInputDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Resolves the start and end dates for the selected reporting period. */
function dateRangeFor(preset: Exclude<DatePreset, 'custom'>): {
  from: string;
  to: string;
} {
  const today = new Date();
  const from = new Date(today);
  if (preset === '7') from.setDate(from.getDate() - 6);
  if (preset === '30') from.setDate(from.getDate() - 29);
  return {
    from: formatInputDate(from),
    to: formatInputDate(today),
  };
}

/** Formats state for display. */
function stateLabel(value: string | null): string {
  return value
    ? (stateLabels[value] ?? value.replaceAll('_', ' '))
    : '-';
}

/** Resolves status transition for page. */
function statusTransition(entry: SupervisorAuditEntryDto): string {
  if (entry.previousState && entry.nextState)
    return `${stateLabel(
      entry.previousState,
    )} → ${stateLabel(entry.nextState)}`;
  if (entry.nextState) return stateLabel(entry.nextState);
  if (entry.previousState) return stateLabel(entry.previousState);
  return '-';
}

/** Formats result for display. */
function resultLabel(value: SupervisorAuditEntryDto['result']): string {
  if (value === 'BERHASIL') return 'Berhasil';
  if (value === 'DITOLAK') return 'Ditolak';
  if (value === 'GAGAL') return 'Gagal';
  return '-';
}

/** Formats the actor identity for display. */
function actorLabel(entry: SupervisorAuditEntryDto): string {
  return (
    entry.actorDisplayName ?? actorRoleLabels[entry.actorRole] ??
      entry.actorRole
  );
}

/** Determines the HTTP status associated with the error. */
function errorStatus(error: unknown): number | null {
  return error instanceof ApiClientError ? error.status : null;
}

/** Renders admin audit view for page. */
function AdminAuditView() {
  const audit = useQuery({
    queryKey: ['audit-log'],
    queryFn: getAuditLog,
    retry: false,
  });
  if (audit.isPending)
    return <p className="admin-muted">Memuat audit aktivitas...</p>;
  if (audit.isError)
    return (
      <p
        className="admin-error"
        role="alert"
      >
        Audit aktivitas tidak dapat dimuat dari server.
      </p>
    );
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Audit aktivitas</h1>
          <p>Jejak perubahan penting pada laporan dan proses pelayanan.</p>
        </div>
        <span className="admin-date-label">
          {audit.data.items.length} event tersimpan
        </span>
      </div>
      <section className="admin-audit-card admin-table-wrap">
        <p className="admin-audit-note">
          Audit gateway mencatat keputusan authorization dan hasil eksekusi
          tanpa
          menyimpan token atau isi rahasia.
        </p>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Aksi</th>
              <th>Resource</th>
              <th>Actor</th>
              <th>Hasil</th>
              <th>Request ID</th>
            </tr>
          </thead>
          <tbody>
            {audit.data.items.map((entry) => (
              <tr key={entry.eventId}>
                <td>{formatDate(entry.time)}</td>
                <td>
                  <strong>{entry.action}</strong>
                </td>
                <td>
                  {entry.resourceType}
                  <small>{entry.resourceId}</small>
                </td>
                <td>{entry.actor}</td>
                <td>{entry.result}</td>
                <td>
                  <code>{entry.requestId}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {audit.data.items.length === 0 && (
          <p className="admin-empty">Belum ada event audit.</p>
        )}
      </section>
    </>
  );
}

/** Renders supervisor audit view for page. */
function SupervisorAuditView() {
  const [datePreset, setDatePreset] = useState<DatePreset>('7');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [reportNumber, setReportNumber] = useState('');
  const [eventCode, setEventCode] = useState('');
  const [actorRole, setActorRole] = useState('');
  const [
    result,
    setResult,
  ] = useState<SupervisorAuditActivitiesQuery['result']>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);

  const dateRange = useMemo(() => {
    if (datePreset === 'custom') return {
      from: customFrom,
      to: customTo,
    };
    return dateRangeFor(datePreset);
  }, [customFrom, customTo, datePreset]);

  const query = useMemo<SupervisorAuditActivitiesQuery>(
    () => ({
      page,
      pageSize,
      ...(dateRange.from ? { from: dateRange.from } : {}),
      ...(dateRange.to ? { to: dateRange.to } : {}),
      ...(reportNumber.trim() ? {
        reportNumber: reportNumber.trim(),
      } : {}),
      ...(eventCode ? { eventCode } : {}),
      ...(actorRole ? { actorRole } : {}),
      ...(result ? { result } : {}),
    }),
    [
      actorRole,
      dateRange.from,
      dateRange.to,
      eventCode,
      page,
      pageSize,
      reportNumber,
      result,
    ],
  );

  const audit = useQuery({
    queryKey: ['supervisor-audit-activities', query],
    /** Resolves query fn for page. */
    queryFn: () => getSupervisorAuditActivities(query),
    /** Resolves retry for page. */
    retry: (failureCount, error) => {
      const status = errorStatus(error);
      if (status !== null)
        return status >= 500 && failureCount < 2;
      return failureCount < 2;
    },
    staleTime: 20_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    setPage(1);
  }, [
    actorRole,
    customFrom,
    customTo,
    datePreset,
    eventCode,
    pageSize,
    reportNumber,
    result,
  ]);

  useEffect(() => {
    if (audit.isError && errorStatus(audit.error) === 401)
      window.location.assign('/admin/login');
  }, [audit.error, audit.isError]);

  if (audit.isPending)
    return <p className="admin-muted">Memuat audit aktivitas...</p>;
  if (audit.isError) {
    if (errorStatus(audit.error) === 401) return null;
    if (errorStatus(audit.error) === 403)
      return (
        <p
          className="admin-error"
          role="alert"
        >
          Anda tidak memiliki akses ke audit aktivitas ini.
        </p>
      );
    return (
      <section
        className="admin-audit-error"
        role="alert"
      >
        <p>Audit aktivitas sedang tidak dapat dimuat. Silakan coba kembali.</p>
        <button
          className="admin-button admin-button-secondary"
          type="button"
          onClick={() => void audit.refetch()}
          disabled={audit.isFetching}
        >
          Coba lagi
        </button>
      </section>
    );
  }

  const totalPages = Math.max(1, audit.data.meta.totalPages);
  return (
    <>
      <div
        className="admin-page-heading admin-page-heading-with-action"
      >
        <div>
          <h1>Audit aktivitas</h1>
          <p>
            Riwayat aktivitas operasional pada laporan dalam ruang lingkup
            pengawasan Anda.
          </p>
        </div>
        <button
          className="admin-button admin-button-secondary"
          type="button"
          onClick={() => void audit.refetch()}
          disabled={audit.isFetching}
        >
          Muat ulang
        </button>
      </div>

      <form
        className="admin-audit-toolbar"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="admin-audit-filter-grid">
          <label>
            Rentang tanggal
            <select
              value={datePreset}
              onChange={(event) => setDatePreset(
                event.target.value as DatePreset,
              )}
            >
              <option value="today">Hari ini</option>
              <option value="7">7 hari terakhir</option>
              <option value="30">30 hari terakhir</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          <label>
            Nomor laporan
            <input
              value={reportNumber}
              onChange={(event) => setReportNumber(
                event.target.value,
              )}
              placeholder="Cari nomor laporan"
            />
          </label>
          <label>
            Jenis aktivitas
            <select
              value={eventCode}
              onChange={(event) => setEventCode(event.target.value)}
            >
              <option value="">Semua aktivitas</option>
              {eventOptions.map(([value, label]) => (
                <option
                  value={value}
                  key={value}
                >
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Role pelaku
            <select
              value={actorRole}
              onChange={(event) => setActorRole(event.target.value)}
            >
              <option value="">Semua role</option>
              {actorRoleOptions.map(([value, label]) => (
                <option
                  value={value}
                  key={value}
                >
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status hasil
            <select
              value={result ?? ''}
              onChange={(event) =>
                setResult(
                  (event.target.value ||
                    undefined) as SupervisorAuditActivitiesQuery['result'],
                )
              }
            >
              <option value="">Semua hasil</option>
              <option value="BERHASIL">Berhasil</option>
              <option value="DITOLAK">Ditolak</option>
              <option value="GAGAL">Gagal</option>
            </select>
          </label>
          <label>
            Per halaman
            <select
              value={pageSize}
              onChange={(event) =>
                setPageSize(Number(event.target.value) as PageSize)
              }
            >
              <option value="20">20</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </label>
        </div>
        {datePreset === 'custom' && (
          <div className="admin-audit-custom-dates">
            <label>
              Dari
              <input
                type="date"
                value={customFrom}
                onChange={(event) => setCustomFrom(
                  event.target.value,
                )}
              />
            </label>
            <label>
              Sampai
              <input
                type="date"
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </label>
          </div>
        )}
      </form>

      <section className="admin-audit-card">
        <p className="admin-audit-note">
          Menampilkan aktivitas operasional pada laporan yang berada dalam scope
          pengawasan Anda.
        </p>
        <div className="admin-table-wrap admin-audit-table-wrap">
          <table className="admin-table admin-audit-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Laporan</th>
                <th>Aktivitas</th>
                <th>Pelaku</th>
                <th>Perubahan Status</th>
                <th>Hasil</th>
              </tr>
            </thead>
            <tbody>
              {audit.data.data.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <time dateTime={entry.occurredAt}>
                      {formatDate(entry.occurredAt)}
                    </time>
                  </td>
                  <td>
                    <strong>{entry.reportNumber ?? '-'}</strong>
                  </td>
                  <td>
                    <strong>{entry.eventLabel}</strong>
                    {entry.reasonSummary &&
                      <small>{entry.reasonSummary}</small>}
                  </td>
                  <td>
                    {actorLabel(entry)}
                    <small>
                      {actorRoleLabels[entry.actorRole] ??
                        entry.actorRole}
                    </small>
                  </td>
                  <td>{statusTransition(entry)}</td>
                  <td>
                    <span
                      className={`admin-status ${
                        entry.result === 'BERHASIL'
                          ? 'admin-status-selesai'
                          : 'admin-status-menunggu'
                      }`}
                    >
                      <i />
                      {resultLabel(entry.result)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {audit.data.data.length === 0 && (
            <p className="admin-empty">
              Belum ada aktivitas pada periode dan filter yang dipilih.
            </p>
          )}
        </div>
        <div className="admin-audit-cards">
          {audit.data.data.map((entry) => (
            <article
              className="admin-audit-entry-card"
              key={entry.id}
            >
              <div>
                <time dateTime={entry.occurredAt}>
                  {formatDate(entry.occurredAt)}
                </time>
                <span
                  className={`admin-status ${
                    entry.result === 'BERHASIL'
                      ? 'admin-status-selesai'
                      : 'admin-status-menunggu'
                  }`}
                >
                  <i />
                  {resultLabel(entry.result)}
                </span>
              </div>
              <strong>{entry.reportNumber ?? '-'}</strong>
              <p>{entry.eventLabel}</p>
              <small>
                {actorLabel(entry)}{" · "}
                {actorRoleLabels[entry.actorRole] ?? entry.actorRole}
              </small>
              <span>{statusTransition(entry)}</span>
              {entry.reasonSummary &&
                <small>{entry.reasonSummary}</small>}
            </article>
          ))}
        </div>
        <div
          className="admin-audit-pagination"
          aria-label="Pagination audit aktivitas"
        >
          <button
            className="admin-button admin-button-plain"
            type="button"
            onClick={() => setPage(
              (current) => Math.max(1, current - 1),
            )}
            disabled={page <= 1}
          >
            Sebelumnya
          </button>
          <span>
            Halaman {page} dari {totalPages} · {audit.data.meta.total} aktivitas
          </span>
          <button
            className="admin-button admin-button-plain"
            type="button"
            onClick={() => setPage(
              (current) => Math.min(totalPages, current + 1),
            )}
            disabled={page >= totalPages}
          >
            Berikutnya
          </button>
        </div>
      </section>
    </>
  );
}

/** Renders the audit log page. */
export default function AuditLogPage() {
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  if (session.isPending)
    return <p className="admin-muted">Memeriksa sesi internal...</p>;
  if (session.isError || !session.data)
    return (
      <p
        className="admin-error"
        role="alert"
      >
        Sesi internal tidak tersedia. Silakan masuk kembali.
      </p>
    );
  if (session.data.role === 'ADMIN') return <AdminAuditView />;
  if (session.data.role !== 'SUPERVISOR')
    return (
      <p
        className="admin-error"
        role="alert"
      >
        Anda tidak memiliki akses ke audit aktivitas ini.
      </p>
    );
  return <SupervisorAuditView />;
}
