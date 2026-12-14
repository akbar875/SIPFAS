import { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  PublicFeedbackModerationStatus,
  PublicFeedbackRating,
} from '@sipfas/shared-types';
import {
  getAdminFeedback,
  getAdminFeedbackSummary,
  getAdminSession,
  moderateAdminFeedback,
  type AdminFeedbackListQuery,
} from '../../../lib/api-client';

const ratings: PublicFeedbackRating[] = [5, 4, 3, 2, 1];

/** Formats date. */
function formatDate(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

/** Formats moderation for display. */
function moderationLabel(status: PublicFeedbackModerationStatus): string {
  return {
    PRIVATE: 'Privat',
    PENDING: 'Menunggu moderasi',
    PUBLISHED: 'Tayang · ditinjau',
    HIDDEN: 'Disembunyikan',
  }[status];
}

/** Renders the feedback page. */
export default function FeedbackPage() {
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const [filters, setFilters] = useState<AdminFeedbackListQuery>({
    page: 1,
    pageSize: 20,
  });
  const summary = useQuery({
    queryKey: ['admin-feedback-summary'],
    queryFn: getAdminFeedbackSummary,
    enabled: session.data?.role === 'ADMIN',
    retry: false,
  });
  const list = useQuery({
    queryKey: ['admin-feedback-list', filters],
    /** Resolves query fn for page. */
    queryFn: () => getAdminFeedback(filters),
    enabled: session.data?.role === 'ADMIN',
    retry: false,
  });
  const moderation = useMutation({
    /** Resolves mutation fn for page. */
    mutationFn: ({
      feedbackId,
      decision,
      reason,
    }: {
      feedbackId: string;
      decision: 'PUBLISH' | 'HIDE';
      reason: string | null;
    }) => moderateAdminFeedback(
      feedbackId,
      decision,
      reason,
    ),
    /** Handles success in page. */
    onSuccess: async () => {
      await queryClient.invalidateQueries(
        { queryKey: ['admin-feedback-summary'] },
      );
      await queryClient.invalidateQueries(
        { queryKey: ['admin-feedback-list'] },
      );
      await queryClient.invalidateQueries(
        { queryKey: ['dashboard', 'ADMIN'] },
      );
    },
  });

  if (session.isPending) return <p
    className="admin-muted"
  >Memeriksa akses...</p>;
  if (session.isError || !session.data)
    return (
      <p
        className="admin-error"
      >Sesi internal tidak valid atau sudah berakhir.</p>
    );
  if (session.data.role !== 'ADMIN') {
    return (
      <section className="admin-card admin-forbidden-card">
        <h1>Akses tidak tersedia</h1>
        <p className="admin-muted">
          Penilaian masyarakat hanya dapat dikelola oleh Admin Pemerintah.
        </p>
      </section>
    );
  }

  const summaryData = summary.data?.data;
  const page = list.data;
  /** Updates filter. */
  const updateFilter = <K extends keyof AdminFeedbackListQuery>(
    key: K,
    value: AdminFeedbackListQuery[K] | undefined,
  ) => {
    setFilters((current) => ({
      ...current,
      page: 1,
      ...(value === undefined || value === ''
        ? { [key]: undefined }
        : { [key]: value }),
    }));
  };
  /** Submits moderation. */
  const submitModeration = (
    feedbackId: string,
    decision: 'PUBLISH' | 'HIDE',
    reason: string | null,
  ) => {
    if (
      decision === 'PUBLISH' &&
      !window.confirm(
        (
          "Tandai feedback ini sudah ditinjau dan biarkan tetap tampil di " +
          "halaman utama?"
        ),
      )
    )
      return;
    if (
      decision === 'HIDE' &&
      !window.confirm('Sembunyikan komentar ini dari halaman utama?')
    )
      return;
    moderation.mutate({
      feedbackId,
      decision,
      reason,
    });
  };

  return (
    <div className="admin-feedback-page">
      <div className="admin-page-heading">
        <div>
          <h1>Penilaian masyarakat</h1>
          <p>
            Feedback dengan izin publik ditinjau sebelum ditampilkan di halaman
            utama.
          </p>
        </div>
      </div>
      {summary.isError && (
        <p
          className="admin-error"
          role="alert"
        >
          Penilaian tidak dapat dimuat. Coba lagi.
        </p>
      )}
      <div className="admin-feedback-summary-grid">
        <section className="admin-stat-card is-navy">
          <div className="admin-stat-top">
            <span>Rata-rata penilaian</span>
            <b>★</b>
          </div>
          <strong>
            {summaryData?.averageRating === null ||
            summaryData?.averageRating === undefined
              ? '—'
              : `${summaryData.averageRating.toFixed(1)} / 5`}
          </strong>
          <small>
            {summaryData
              ? `${summaryData.totalRatings} penilaian`
              : 'Belum tersedia'}
          </small>
        </section>
        <section className="admin-stat-card is-yellow">
          <div className="admin-stat-top">
            <span>Total penilaian</span>
            <b>▤</b>
          </div>
          <strong>{summaryData?.totalRatings ?? '—'}</strong>
          <small>Semua feedback aktif</small>
        </section>
        <section className="admin-stat-card is-orange">
          <div className="admin-stat-top">
            <span>Menunggu moderasi</span>
            <b>!</b>
          </div>
          <strong>{summaryData?.pendingModeration ?? '—'}</strong>
          <small>Belum ditampilkan kepada publik</small>
        </section>
      </div>

      {summaryData && (
        <section className="admin-card admin-feedback-distribution">
          <div className="admin-card-heading">
            <div>
              <h2>Distribusi rating</h2>
              <p>
                Semua rating aktif tetap dihitung, terlepas dari moderasi
                komentar.
              </p>
            </div>
          </div>
          <div className="feedback-distribution-list">
            {ratings.map((rating) => {
              const count = summaryData.distribution[rating];
              const max = Math.max(
                1,
                ...Object.values(summaryData.distribution)
              );
              return (
                <div
                  className="feedback-distribution-row"
                  key={rating}
                >
                  <span>{rating} ★</span>
                  <div className="feedback-bar">
                    <i style={{
                      width: `${(count / max) * 100}%`,
                    }} />
                  </div>
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="admin-card admin-feedback-list-card">
        <div className="admin-card-heading">
          <div>
            <h2>Feedback masyarakat</h2>
            <p>
              {page
                ? `${page.total} feedback ditemukan.`
                : 'Daftar feedback dari laporan yang selesai.'}
            </p>
          </div>
        </div>
        <div className="admin-feedback-filters">
          <label>
            Tanggal mulai
            <input
              type="date"
              value={filters.from ?? ''}
              onChange={(event) =>
                updateFilter('from', event.target.value || undefined)
              }
            />
          </label>
          <label>
            Tanggal akhir
            <input
              type="date"
              value={filters.to ?? ''}
              onChange={(event) =>
                updateFilter('to', event.target.value || undefined)
              }
            />
          </label>
          <label>
            Rating
            <select
              value={filters.rating ?? ''}
              onChange={(event) =>
                updateFilter(
                  'rating',
                  event.target.value
                    ? (Number(
                      event.target.value,
                    ) as PublicFeedbackRating)
                    : undefined,
                )
              }
            >
              <option value="">Semua</option>
              {[5, 4, 3, 2, 1].map((rating) => (
                <option
                  value={rating}
                  key={rating}
                >
                  {rating} bintang
                </option>
              ))}
            </select>
          </label>
          <label>
            Moderasi
            <select
              value={filters.moderationStatus ?? ''}
              onChange={(event) =>
                updateFilter(
                  'moderationStatus',
                  event.target.value
                    ? (event.target.value as PublicFeedbackModerationStatus)
                    : undefined,
                )
              }
            >
              <option value="">Semua</option>
              {([
                'PRIVATE',
                'PENDING',
                'PUBLISHED',
                'HIDDEN',
              ] as const).map(
                (status) => (
                  <option
                    value={status}
                    key={status}
                  >
                    {moderationLabel(status)}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            Nomor laporan
            <input
              value={filters.reportNumber ?? ''}
              onChange={(event) =>
                updateFilter(
                  'reportNumber',
                  event.target.value || undefined,
                )
              }
              placeholder="LP-2026..."
            />
          </label>
          <label>
            Kategori
            <input
              value={filters.categoryId ?? ''}
              onChange={(event) =>
                updateFilter(
                  'categoryId',
                  event.target.value || undefined,
                )
              }
              placeholder="ID kategori"
            />
          </label>
        </div>
        {list.isError && (
          <p
            className="admin-error"
            role="alert"
          >
            Daftar feedback tidak dapat dimuat. Coba lagi.
          </p>
        )}
        <div className="admin-table-wrap admin-feedback-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Laporan</th>
                <th>Kategori</th>
                <th>Rating</th>
                <th>Komentar</th>
                <th>Foto</th>
                <th>Consent</th>
                <th>Moderasi</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {page?.items.map((item) => (
                <tr key={item.feedbackId}>
                  <td>
                    <time dateTime={item.submittedAt}>
                      {formatDate(item.submittedAt)}
                    </time>
                  </td>
                  <td>
                    <a
                      className="admin-report-number"
                      href={`/admin/reports/${encodeURIComponent(
                        item.reportId,
                      )}`}
                    >
                      {item.reportNumber}
                    </a>
                  </td>
                  <td>{item.categoryId}</td>
                  <td>
                    <strong className="feedback-rating-value">
                      {'★'.repeat(item.rating)}
                    </strong>
                    <small>{item.rating}/5</small>
                  </td>
                  <td className="feedback-comment-cell">
                    {item.comment ?? (
                      <span
                        className="admin-muted"
                      >Tanpa komentar</span>
                    )}
                  </td>
                  <td>
                    {item.photoUrl ? (
                      <a
                        href={item.photoUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          className="admin-feedback-photo-preview"
                          src={item.photoUrl}
                          alt="Foto kondisi setelah perbaikan"
                          loading="lazy"
                        />
                      </a>
                    ) : (
                      <span className="admin-muted">—</span>
                    )}
                  </td>
                  <td>{item.publicDisplayConsent
                    ? 'Ya'
                    : 'Tidak'}</td>
                  <td>
                    <span
                      className={`admin-feedback-status admin-feedback-status-${
                        item.moderationStatus.toLowerCase()
                      }`}
                    >
                      {moderationLabel(item.moderationStatus)}
                    </span>
                    {item.invalidatedAt && (
                      <small className="feedback-invalidated-label">
                        Tidak dihitung karena dibuka kembali
                      </small>
                    )}
                  </td>
                  <td>
                    <div className="feedback-action-buttons">
                      {item.moderationStatus === 'PENDING' && (
                        <button
                          className="admin-link-button"
                          type="button"
                          disabled={moderation.isPending}
                          onClick={() =>
                            submitModeration(
                              item.feedbackId,
                              'PUBLISH',
                              null,
                            )
                          }
                        >
                          Setujui dan tampilkan
                        </button>
                      )}
                      {(item.moderationStatus === 'PENDING' ||
                        item.moderationStatus === 'PUBLISHED') && (
                        <button
                          className="admin-link-button admin-danger-link"
                          type="button"
                          disabled={moderation.isPending}
                          onClick={() => {
                            const reason = window.prompt(
                              'Alasan menyembunyikan feedback:',
                            );
                            if (reason?.trim())
                              submitModeration(
                                item.feedbackId,
                                'HIDE',
                                reason.trim(),
                              );
                          }}
                        >
                          Sembunyikan
                        </button>
                      )}
                      {item.moderationStatus === 'HIDDEN' &&
                        item.publicDisplayConsent && (
                          <button
                            className="admin-link-button"
                            type="button"
                            disabled={moderation.isPending}
                            onClick={() =>
                              submitModeration(
                                item.feedbackId,
                                'PUBLISH',
                                null,
                              )
                            }
                          >
                            Tampilkan kembali
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.isPending && page?.items.length === 0 && (
            <p
              className="admin-empty"
            >Tidak ada feedback yang sesuai.</p>
          )}
          {list.isPending && <p
            className="admin-muted"
          >Memuat feedback...</p>}
        </div>
        {page && page.totalPages > 1 && (
          <div className="admin-feedback-pagination">
            <button
              className="admin-button admin-button-secondary"
              type="button"
              disabled={page.page <= 1}
              onClick={() =>
                setFilters(
                  (current) => ({
                    ...current,
                    page: current.page - 1,
                  }),
                )
              }
            >
              Sebelumnya
            </button>
            <span>
              Halaman {page.page} dari {page.totalPages}
            </span>
            <button
              className="admin-button admin-button-secondary"
              type="button"
              disabled={page.page >= page.totalPages}
              onClick={() =>
                setFilters(
                  (current) => ({
                    ...current,
                    page: current.page + 1,
                  }),
                )
              }
            >
              Berikutnya
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
