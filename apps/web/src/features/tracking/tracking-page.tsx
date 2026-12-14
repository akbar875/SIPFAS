import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import type {
  LandingLanguage,
} from '../landing/landing-copy.js';
import {
  ApiRequestError,
  getFollowUpEligibility,
  getTrackingReport,
  submitPublicFeedback,
  uploadPublicFeedbackPhoto,
  submitPublicFollowUp,
  consumeTrackingRecoveryLink,
  startTrackingRecoveryLink,
  openTrackingReportByContact,
  selectTrackingRecovery,
  type TrackingRecoveryCandidate,
  type FollowUpEligibility,
  type PublicFollowUpReason,
  type PublicReport,
  type PublicReportMedia,
} from '../../api.js';
import type {
  PublicFeedbackRating,
  PublicReportFeedbackDto,
} from '@sipfas/shared-types';
import {
  getReportCategoryLabel,
} from '../reporting/categories/report-category-options.js';
import {
  formatFollowUpCountdown,
  getRemainingSeconds,
} from './follow-up-countdown.js';

const reasons: ReadonlyArray<{
  code: PublicFollowUpReason;
  id: string;
  en: string;
}> = [
  {
    code: 'NOT_HANDLED',
    id: 'Belum ditangani',
    en: 'Not handled yet',
  },
  {
    code: 'CONDITION_WORSENED',
    id: 'Kerusakan memburuk',
    en: 'Condition has worsened',
  },
  {
    code: 'DANGEROUS',
    id: 'Berbahaya',
    en: 'Dangerous',
  },
  {
    code: 'TRAFFIC_DISRUPTION',
    id: 'Mengganggu lalu lintas',
    en: 'Disrupting traffic',
  },
  {
    code: 'FLOODING',
    id: 'Mengakibatkan banjir',
    en: 'Causing flooding',
  },
  {
    code: 'OTHER',
    id: 'Lainnya',
    en: 'Other',
  },
];

const statusLabels: Record<string, { id: string; en: string }> = {
  MENUNGGU_VERIFIKASI: {
    id: 'Menunggu verifikasi',
    en: 'Awaiting verification',
  },
  MENUNGGU_INFORMASI: {
    id: 'Menunggu informasi',
    en: 'Awaiting information',
  },
  TERVERIFIKASI: { id: 'Terverifikasi', en: 'Verified' },
  DIALIHKAN_KE_INSTANSI: {
    id: 'Dialihkan ke instansi',
    en: 'Routed to an agency',
  },
  DIJADWALKAN: { id: 'Dijadwalkan', en: 'Scheduled' },
  PEMERIKSAAN_LAPANGAN: {
    id: 'Pemeriksaan lapangan',
    en: 'Field inspection',
  },
  SEDANG_DITANGANI: {
    id: 'Sedang ditangani',
    en: 'In progress',
  },
  MENUNGGU_VERIFIKASI_HASIL: {
    id: 'Menunggu verifikasi hasil',
    en: 'Awaiting result verification',
  },
  PERLU_PERBAIKAN: {
    id: 'Perlu perbaikan',
    en: 'Revision needed',
  },
  SELESAI: { id: 'Selesai', en: 'Completed' },
  DITOLAK: { id: 'Ditolak', en: 'Rejected' },
  DITUNDA: { id: 'Ditunda', en: 'Postponed' },
  DIBUKA_KEMBALI: { id: 'Dibuka kembali', en: 'Reopened' },
};
const milestoneLabels: Record<string, { id: string; en: string }> = {
  SUBMITTED: { id: 'Diajukan', en: 'Submitted' },
  ACCEPTED: { id: 'Diterima', en: 'Accepted' },
  IN_PROGRESS: { id: 'Sedang ditangani', en: 'In progress' },
  COMPLETED: { id: 'Selesai', en: 'Completed' },
};

/** Formats date for display. */
function dateLabel(
  value: string,
  language: LandingLanguage,
): string {
  return new Intl.DateTimeFormat(language === 'id'
    ? 'id-ID'
    : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
/** Converts a status code into the label shown on the tracking page. */
function localizedStatus(
  status: string,
  language: LandingLanguage,
): string {
  return statusLabels[status]?.[language] ??
    status.replaceAll('_', ' ');
}

/** Renders authorized media image for tracking page. */
function AuthorizedMediaImage({
  sourceUrl,
  alt,
  onSessionExpired,
  language,
  eager = false,
}: Readonly<{
  sourceUrl: string;
  alt: string;
  onSessionExpired: () => void;
  language: LandingLanguage;
  eager?: boolean;
}>) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(eager);
  const placeholderRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (eager) {
      setShouldLoad(true);
      return;
    }
    const placeholder = placeholderRef.current;
    if (!placeholder || !('IntersectionObserver' in window)) {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(placeholder);
    return () => observer.disconnect();
  }, [eager]);
  useEffect(() => {
    if (!shouldLoad) return;
    let active = true;
    let createdUrl: string | null = null;
    setObjectUrl(null);
    setFailed(false);
    void fetch(sourceUrl, { credentials: 'include' })
      .then(async (response) => {
        if (response.status === 401) {
          onSessionExpired();
          return null;
        }
        if (!response.ok) throw new Error('MEDIA_UNAVAILABLE');
        return response.blob();
      })
      .then((blob) => {
        if (!blob || !active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [onSessionExpired, shouldLoad, sourceUrl]);
  if (failed)
    return (
      <span
        ref={placeholderRef}
        className="media-unavailable"
        role="img"
        aria-label={
          language === 'id'
            ? 'Foto tidak dapat dimuat'
            : 'Photo unavailable'
        }
      >
        {language === 'id'
          ? 'Foto tidak dapat dimuat.'
          : 'Photo unavailable.'}
      </span>
    );
  if (!objectUrl)
    return (
      <span
        ref={placeholderRef}
        className="media-loading"
        aria-busy="true"
      >
        {shouldLoad
          ? language === 'id'
            ? 'Memuat foto...'
            : 'Loading photo...'
          : language === 'id'
            ? 'Foto dimuat saat terlihat.'
            : 'Photo loads when visible.'}
      </span>
    );
  return (
    <img
      src={objectUrl}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      data-print-image="true"
    />
  );
}

/** Renders media gallery for tracking page. */
function MediaGallery({
  title,
  media,
  language,
  onSessionExpired,
  onOpen,
}: Readonly<{
  title: string;
  media: PublicReportMedia[];
  language: LandingLanguage;
  onSessionExpired: () => void;
  onOpen: (value: { media: PublicReportMedia; alt: string }) => void;
}>) {
  if (media.length === 0) return null;
  const headingId = `${title.replaceAll(' ', '-').toLowerCase()}-title`;
  return (
    <section
      className="public-media-gallery tracking-section"
      aria-labelledby={headingId}
    >
      <div className="tracking-section-heading">
        <p className="eyebrow">
          {language === 'id' ? 'Bukti foto' : 'Photo evidence'}
        </p>
        <h3 id={headingId}>{title}</h3>
      </div>
      <div className="public-media-grid">
        {media.map((item) => {
          const alt = `${title} ${item.mediaId.slice(0, 8)}`;
          return (
            <article
              className="public-media-card"
              key={item.mediaId}
            >
              <button
                className="evidence-media"
                type="button"
                onClick={() => onOpen({ media: item, alt })}
                aria-label={language === 'id'
                  ? `Buka ${title}`
                  : `Open ${title}`}
              >
                <AuthorizedMediaImage
                  sourceUrl={item.thumbnailUrl}
                  alt={alt}
                  onSessionExpired={onSessionExpired}
                  language={language}
                  eager
                />
              </button>
              <a
                className="public-media-download"
                href={item.downloadUrl}
              >
                {language === 'id' ? 'Unduh foto' : 'Download photo'}
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** Renders public report detail panel for tracking page. */
export function PublicReportDetailPanel({
  report,
  language,
  onSessionExpired,
  feedbackAction,
  afterFinalMedia,
}: Readonly<{
  report: PublicReport;
  language: LandingLanguage;
  onSessionExpired: () => void;
  feedbackAction?: ReactNode;
  afterFinalMedia?: ReactNode;
}>) {
  const [lightbox, setLightbox] = useState<{
    media: PublicReportMedia;
    alt: string;
  } | null>(null);
  const [printing, setPrinting] = useState(false);
  const lightboxRef = useRef<HTMLDialogElement>(null);
  const isId = language === 'id';
  const milestones = report.milestones ?? [];
  useEffect(() => {
    const dialog = lightboxRef.current;
    if (!lightbox || !dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [lightbox]);
  useEffect(() => {
    const detail = document.querySelector<HTMLElement>(
      '.public-report-detail',
    );
    detail?.setAttribute(
      'data-printed-at',
      new Intl.DateTimeFormat(language === 'id' ? 'id-ID' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date()),
    );
  }, [language, report.reportId]);
  /** Prints report. */
  async function printReport() {
    setPrinting(true);
    const images = [
      ...document.querySelectorAll<HTMLImageElement>(
        '.public-report-detail img[data-print-image="true"]',
      ),
    ];
    await Promise.all(
      images.map(async (image) => {
        if (image.complete) return;
        await new Promise<void>((resolve) => {
          image.addEventListener(
            'load',
            () => resolve(),
            { once: true },
          );
          image.addEventListener(
            'error',
            () => resolve(),
            { once: true },
          );
          window.setTimeout(resolve, 2500);
        });
      }),
    );
    window.print();
    setPrinting(false);
  }
  return (
    <>
      <article
        className="public-report-detail"
        aria-labelledby="public-report-detail-title"
      >
        <header className="tracking-result-header">
          <div>
            <p
              className="eyebrow"
            >{isId ? 'Nomor laporan' : 'Report number'}</p>
            <h2
              id="public-report-detail-title"
            >{report.reportNumber}</h2>
          </div>
          <span
            className="status-chip status-progress"
            aria-label={localizedStatus(report.status, language)}
          >
            {localizedStatus(report.status, language)}
          </span>
        </header>
        <PublicNotificationFeed
          notifications={report.notifications ?? []}
          language={language}
        />
        <div className="review-list public-frozen-info">
          <div>
            <strong>{isId ? 'Kategori' : 'Category'}</strong>
            <span>{getReportCategoryLabel(
              report.categoryId,
              language,
            )}</span>
          </div>
          <div>
            <strong>{isId ? 'Dibuat' : 'Created'}</strong>
            <span>{dateLabel(report.createdAt, language)}</span>
          </div>
          <div>
            <strong>{isId ? 'Alamat' : 'Address'}</strong>
            <span>
              {report.address ??
                (isId
                  ? 'Alamat belum tersedia'
                  : 'Address unavailable')}
            </span>
          </div>
          <div>
            <strong>{isId ? 'Deskripsi' : 'Description'}</strong>
            <span>{report.description}</span>
          </div>
        </div>
        <MediaGallery
          title={isId ? 'Foto laporan awal' : 'Initial report photos'}
          media={report.initialMedia ?? []}
          language={language}
          onSessionExpired={onSessionExpired}
          onOpen={setLightbox}
        />
        <section
          className="tracking-section public-milestones"
          aria-labelledby="public-milestones-title"
        >
          <div className="tracking-section-heading">
            <p className="eyebrow">
              {isId ? 'Status penanganan' : 'Handling status'}
            </p>
            <h3 id="public-milestones-title">
              {isId ? 'Perjalanan laporan' : 'Report journey'}
            </h3>
          </div>
          <div className="public-milestone-list">
            {milestones.map((milestone) => {
              const label =
                milestoneLabels[milestone.code]?.[language] ??
                  milestone.label;
              return (
                <div
                  className={`public-milestone${milestone.occurredAt
                    ? ' is-complete'
                    : ''}`}
                  key={milestone.code}
                >
                  <span className="public-milestone-dot" />
                  <div>
                    <strong>{label}</strong>
                    {milestone.occurredAt ? (
                      <time dateTime={milestone.occurredAt}>
                        {dateLabel(milestone.occurredAt, language)}
                      </time>
                    ) : (
                      <small>{isId
                        ? 'Belum tersedia'
                        : 'Not yet available'}</small>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        {(report.exceptions ?? []).length > 0 && (
          <section
            className="public-exception-banner"
            aria-label={isId
              ? 'Pengecualian status'
              : 'Status exception'}
          >
            {(report.exceptions ?? []).map((exception) => (
              <div key={exception.type}>
                <strong>{exception.label}</strong>
                {exception.reason && <p>{exception.reason}</p>}
              </div>
            ))}
          </section>
        )}
        <MediaGallery
          title={isId
            ? 'Foto setelah diperbaiki'
            : 'Post-repair photos'}
          media={report.finalRepairMedia ?? []}
          language={language}
          onSessionExpired={onSessionExpired}
          onOpen={setLightbox}
        />
        {feedbackAction}
        <div className="print-actions">
          <button
            className="button button-outline print-report-button"
            type="button"
            onClick={() => void printReport()}
            disabled={printing}
          >
            {printing
              ? isId
                ? 'Menyiapkan print...'
                : 'Preparing print...'
              : isId
                ? 'Cetak ringkasan'
                : 'Print summary'}
          </button>
        </div>
        {afterFinalMedia}
      </article>
      {lightbox && (
        <dialog
          ref={lightboxRef}
          className="tracking-lightbox"
          aria-label={isId ? 'Foto laporan' : 'Report photo'}
          onCancel={(event) => {
            event.preventDefault();
            setLightbox(null);
          }}
          onClick={(event) => {
            if (
              event.target === lightboxRef.current
            ) setLightbox(null);
          }}
        >
          <button
            type="button"
            className="lightbox-close"
            aria-label={isId ? 'Tutup foto' : 'Close photo'}
            onClick={() => setLightbox(null)}
          >
            ×
          </button>
          <AuthorizedMediaImage
            sourceUrl={lightbox.media.viewUrl}
            alt={lightbox.alt}
            onSessionExpired={onSessionExpired}
            language={language}
            eager
          />
          <a
            className="button button-outline lightbox-download"
            href={lightbox.media.downloadUrl}
          >
            {isId ? 'Unduh foto' : 'Download photo'}
          </a>
        </dialog>
      )}
    </>
  );
}

/** Renders public notification feed for tracking page. */
function PublicNotificationFeed({
  notifications,
  language,
}: Readonly<{
  notifications: PublicReport['notifications'];
  language: LandingLanguage;
}>) {
  if (notifications.length === 0) return null;
  const isId = language === 'id';
  return (
    <section
      className="public-notification-feed"
      aria-live="polite"
      aria-labelledby="public-notifications-title"
    >
      <div className="tracking-section-heading">
        <p
          className="eyebrow"
        >{isId ? 'Pemberitahuan' : 'Notifications'}</p>
        <h3 id="public-notifications-title">
          {isId ? 'Pembaruan laporan' : 'Report updates'}
        </h3>
      </div>
      <div className="public-notification-list">
        {notifications.slice(0, 5).map((notification) => (
          <article
            className={`public-notification-item${
              notification.type === 'REPORT_INFORMATION_REQUESTED'
                ? ' is-attention'
                : ''
            }`}
            key={notification.id}
          >
            <span
              className="public-notification-icon"
              aria-hidden="true"
            >
              {notification.type === 'REPORT_INFORMATION_REQUESTED'
                ? '!'
                : '✓'}
            </span>
            <div>
              <strong>{notification.title}</strong>
              <p>{notification.message}</p>
              {notification.reason &&
                <small>{notification.reason}</small>}
              <time dateTime={notification.occurredAt}>
                {dateLabel(notification.occurredAt, language)}
              </time>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

type RecoveryLinkInput = { challengeId: string; token: string };

/** Renders tracking recovery panel for tracking page. */
function TrackingRecoveryPanel({
  language,
  recoveryLink,
  onRecoveryLinkResolved,
  onRecovered,
}: Readonly<{
  language: LandingLanguage;
  recoveryLink: RecoveryLinkInput | null;
  onRecoveryLinkResolved: () => void;
  onRecovered: (
    report: PublicReport,
    ticket?: string,
  ) => void;
}>) {
  const [channel, setChannel] = useState<'EMAIL' | 'PHONE'>('EMAIL');
  const [contact, setContact] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [consuming, setConsuming] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grantId, setGrantId] = useState<string | null>(null);
  const [
    candidateMode,
    setCandidateMode,
  ] = useState<'contact' | 'link' | null>(
    null,
  );
  const [
    candidates,
    setCandidates,
  ] = useState<TrackingRecoveryCandidate[]>([]);
  const [
    recoveredTicket,
    setRecoveredTicket,
  ] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const isId = language === 'id';
  const directContactAccess = import.meta.env.DEV;

  /** Requests recovery. */
  async function requestRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequesting(true);
    setError(null);
    setMessage(null);
    setCandidates([]);
    setGrantId(null);
    setRecoveredTicket(null);
    setCandidateMode(null);
    try {
      if (directContactAccess) {
        const result = await openTrackingReportByContact({
          channel,
          contact: contact.trim(),
        });
        if (result.data.report) {
          setMessage(
            isId ? 'Laporan berhasil dibuka.' : 'The report is open.',
          );
          onRecovered(result.data.report);
        } else if (result.data.candidates?.length) {
          setCandidates(result.data.candidates);
          setCandidateMode('contact');
          setMessage(
            isId
              ? 'Pilih laporan yang ingin dibuka.'
              : 'Choose the report you want to open.',
          );
        } else {
          setError(
            isId
              ? 'Laporan tidak ditemukan atau kontak tidak cocok.'
              : 'The report was not found for this contact.',
          );
        }
      } else {
        const result = await startTrackingRecoveryLink({
          channel,
          contact: contact.trim(),
        });
        setMessage(result.data.message);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : isId
            ? 'Laporan tidak dapat dibuka.'
            : 'The report could not be opened.',
      );
    } finally {
      setRequesting(false);
    }
  }

  /** Opens recovery link. */
  async function openRecoveryLink() {
    if (!recoveryLink) return;
    setConsuming(true);
    setError(null);
    setMessage(null);
    try {
      const result = await consumeTrackingRecoveryLink(
        recoveryLink.challengeId,
        recoveryLink.token,
      );
      const data = result.data;
      if (data.report && data.trackingTicket) {
        setRecoveredTicket(data.trackingTicket);
        setMessage(
          isId
            ? 'Akses dipulihkan. Kode tracking baru Anda ditampilkan di bawah.'
            : 'Access restored. Your new tracking code is shown below.',
        );
        onRecovered(data.report, data.trackingTicket);
        onRecoveryLinkResolved();
      } else if (data.recoveryGrantId && data.candidates?.length) {
        setGrantId(data.recoveryGrantId);
        setCandidates(data.candidates);
        setCandidateMode('link');
        setMessage(
          isId
            ? 'Pilih laporan yang ingin dibuka.'
            : 'Choose the report you want to open.',
        );
        onRecoveryLinkResolved();
      } else {
        setError(
          isId
            ? 'Tautan pemulihan tidak valid atau sudah kedaluwarsa.'
            : 'This recovery link is invalid or has expired.',
        );
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : isId
            ? 'Tautan pemulihan tidak valid atau sudah kedaluwarsa.'
            : 'This recovery link is invalid or has expired.',
      );
    } finally {
      setConsuming(false);
    }
  }

  /** Opens candidate. */
  async function openCandidate(candidate: TrackingRecoveryCandidate) {
    setSelectingId(candidate.selectionId);
    setError(null);
    try {
      if (candidateMode === 'contact') {
        const result = await openTrackingReportByContact({
          channel,
          contact: contact.trim(),
          reportNumber: candidate.reportNumber,
        });
        if (!result.data.report) {
          setError(
            isId
              ? 'Laporan tidak ditemukan atau kontak tidak cocok.'
              : 'The report was not found for this contact.',
          );
          return;
        }
        setCandidates([]);
        setContact('');
        setMessage(
          isId ? 'Laporan berhasil dibuka.' : 'The report is open.',
        );
        onRecovered(result.data.report);
      } else {
        if (!grantId) return;
        const result = await selectTrackingRecovery(
          grantId,
          candidate.selectionId,
        );
        setRecoveredTicket(result.data.trackingTicket);
        setCandidates([]);
        setGrantId(null);
        setMessage(
          isId
            ? (
              "Laporan berhasil dibuka. Kode tracking baru Anda " +
              "ditampilkan di bawah."
            )
            : 'The report is open. Your new tracking code is shown below.',
        );
        onRecovered(result.data.report, result.data.trackingTicket);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : isId
            ? 'Laporan tidak dapat dibuka.'
            : 'The report could not be opened.',
      );
    } finally {
      setSelectingId(null);
    }
  }

  /** Copies recovered ticket. */
  async function copyRecoveredTicket() {
    if (!recoveredTicket || !navigator.clipboard) {
      setError(
        isId
          ? 'Kode tidak dapat disalin dari browser ini.'
          : 'This browser cannot copy the code.',
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(recoveredTicket);
      setCopied(true);
    } catch {
      setError(
        isId
          ? 'Kode tidak dapat disalin. Pilih dan salin kodenya.'
          : 'The code could not be copied. Select and copy it instead.',
      );
    }
  }

  return (
    <section className="tracking-access-card recovery-card">
      <div className="tracking-section-heading">
        <p
          className="eyebrow"
        >{isId ? 'Lupa kode?' : 'Lost your code?'}</p>
        <h2>{isId
          ? 'Pulihkan akses tiket'
          : 'Recover ticket access'}</h2>
      </div>
      <p>
        {directContactAccess
          ? isId
            ? (
              "Masukkan email atau nomor telepon yang dicantumkan saat " +
              "membuat "
            ) +
              'laporan untuk membuka informasi tiket dan progres laporan.'
            : 'Enter the email or phone number provided with your report to ' +
              'view your ticket and report progress.'
          : isId
            ? 'Masukkan kontak yang dicantumkan saat membuat laporan. Tautan ' +
              'verifikasi dikirim melalui kanal pemulihan yang tersedia.'
            : 'Enter the contact provided with your report. A verification ' +
              'link will be sent through the available recovery channel.'}
      </p>
      <form
        className="recovery-form"
        onSubmit={(event) => void requestRecovery(event)}
      >
        <label className="form-field">
          <span>{isId
            ? 'Cari menggunakan'
            : 'Find report using'}</span>
          <select
            value={channel}
            disabled={requesting || selectingId !== null}
            onChange={(event) => {
              setChannel(event.target.value as 'EMAIL' | 'PHONE');
              setCandidates([]);
              setMessage(null);
              setError(null);
            }}
          >
            <option value="EMAIL">Email</option>
            <option
              value="PHONE"
            >{isId ? 'Nomor telepon' : 'Phone number'}</option>
          </select>
        </label>
        <label className="form-field">
          <span>
            {channel === 'EMAIL'
              ? 'Email'
              : isId
                ? 'Nomor telepon atau WhatsApp'
                : 'Phone or WhatsApp number'}
          </span>
          <input
            value={contact}
            disabled={requesting || selectingId !== null}
            onChange={(event) => {
              setContact(event.target.value);
              setCandidates([]);
              setMessage(null);
              setError(null);
            }}
            type={channel === 'EMAIL' ? 'email' : 'tel'}
            inputMode={channel === 'PHONE' ? 'tel' : undefined}
            autoComplete={channel === 'EMAIL' ? 'email' : 'tel'}
            maxLength={254}
            required
          />
        </label>
        <button
          className="button button-outline"
          type="submit"
          disabled={requesting || selectingId !== null ||
            !contact.trim()}
        >
          {requesting
            ? isId
              ? 'Mencari laporan...'
              : 'Searching...'
            : directContactAccess
              ? isId
                ? 'Buka laporan saya'
                : 'Open my report'
              : isId
                ? 'Kirim tautan pemulihan'
                : 'Send recovery link'}
        </button>
      </form>
      {recoveryLink && (
        <div
          className="recovery-link-prompt"
          role="status"
        >
          <p>
            {isId
              ? (
                "Tautan pemulihan terbuka. Tekan tombol ini untuk masuk " +
                "ke tiket."
              )
              : (
                "The recovery link is ready. Select this button to open " +
                "your ticket."
              )}
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={() => void openRecoveryLink()}
            disabled={consuming}
          >
            {consuming
              ? isId
                ? 'Membuka laporan...'
                : 'Opening report...'
              : isId
                ? 'Buka laporan saya'
                : 'Open my report'}
          </button>
        </div>
      )}
      {message && (
        <p
          className="follow-up-success"
          role="status"
        >
          {message}
        </p>
      )}
      {error && (
        <p
          className="flow-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {candidates.length > 0 && (
        <div
          className="recovery-candidates"
          aria-label={isId ? 'Pilih laporan' : 'Choose a report'}
        >
          {candidates.map((candidate) => (
            <button
              className="recovery-candidate"
              key={candidate.selectionId}
              type="button"
              onClick={() => void openCandidate(candidate)}
              disabled={selectingId !== null}
            >
              <span>
                <strong>{candidate.reportNumber}</strong>
                <small>
                  {getReportCategoryLabel(
                    candidate.categoryId,
                    language,
                  )}
                  {' · '}
                  {dateLabel(candidate.createdAt, language)}
                </small>
              </span>
              <span>
                {selectingId === candidate.selectionId
                  ? isId
                    ? 'Membuka...'
                    : 'Opening...'
                  : candidate.status.replaceAll('_', ' ')}
              </span>
            </button>
          ))}
        </div>
      )}
      {recoveredTicket && (
        <div className="recovered-ticket">
          <span>{isId
            ? 'Kode tracking baru'
            : 'New tracking code'}</span>
          <strong>{recoveredTicket}</strong>
          <small>
            {isId
              ? (
                "Kode lama sudah dinonaktifkan. Simpan kode ini untuk " +
                "akses berikutnya."
              )
              : (
                "Your old code has been revoked. Keep this new code for " +
                "future access."
              )}
          </small>
          <button
            className="button button-outline button-small"
            type="button"
            onClick={() => void copyRecoveredTicket()}
          >
            {copied
              ? isId
                ? 'Tersalin'
                : 'Copied'
              : isId
                ? 'Salin kode'
                : 'Copy code'}
          </button>
        </div>
      )}
    </section>
  );
}

type TrackingPageProps = {
  ticket: string;
  setTicket: (value: string) => void;
  report: PublicReport | null;
  setReport: (value: PublicReport | null) => void;
  error: string | null;
  setError: (value: string | null) => void;
  loading: boolean;
  lookup: (event: FormEvent) => void;
  goHome: () => void;
  language: LandingLanguage;
  themeToggle: ReactNode;
  recoveryLink: RecoveryLinkInput | null;
  onRecoveryLinkResolved: () => void;
};

/** Renders the tracking page. */
export function TrackingPage({
  ticket,
  setTicket,
  report,
  setReport,
  error,
  setError,
  loading,
  lookup,
  goHome,
  language,
  themeToggle,
  recoveryLink,
  onRecoveryLinkResolved,
}: Readonly<TrackingPageProps>) {
  useEffect(() => {
    if (report)
      document
        .querySelector('.public-report-detail')
        ?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'start',
        });
  }, [report?.reportId]);
  const [
    eligibility,
    setEligibility,
  ] = useState<FollowUpEligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [
    eligibilityError,
    setEligibilityError,
  ] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [countdownTick, setCountdownTick] = useState(Date.now());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState(false);
  const [reason, setReason] = useState<PublicFollowUpReason | ''>('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [
    successMessage,
    setSuccessMessage,
  ] = useState<string | null>(null);
  const [
    feedbackRating,
    setFeedbackRating,
  ] = useState<PublicFeedbackRating | null>(
    null,
  );
  const [feedbackComment, setFeedbackComment] = useState('');
  const [
    feedbackPhoto,
    setFeedbackPhoto,
  ] = useState<File | null>(null);
  const [feedbackConsent, setFeedbackConsent] = useState(false);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [
    feedbackError,
    setFeedbackError,
  ] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const feedbackDialogRef = useRef<HTMLDialogElement>(null);
  const handleSessionExpired = useCallback(() => {
    setReport(null);
    setTicket('');
    setEligibility(null);
    setDialogOpen(false);
    setFeedbackDialogOpen(false);
    setEligibilityError(null);
    setSuccessMessage(null);
    setFeedbackRating(null);
    setFeedbackComment('');
    setFeedbackPhoto(null);
    setFeedbackConsent(false);
    setFeedbackError(null);
    setError(
      language === 'id'
        ? 'Sesi tracking telah berakhir. Cari laporan kembali menggunakan ' +
            'kode tracking atau kontak pelapor.'
        : 'Your tracking session has ended. Search again with your ' +
            'tracking code or reporter contact.',
    );
  }, [
    language,
    setError,
    setReport,
    setTicket,
  ]);
  const refreshEligibility = useCallback(async () => {
    setEligibilityLoading(true);
    setEligibilityError(null);
    try {
      const result = await getFollowUpEligibility();
      setEligibility(result.data);
      setServerOffsetMs(
        Date.parse(result.data.serverNow) - Date.now(),
      );
      setCountdownTick(Date.now());
      return result.data;
    } catch (loadError) {
      if (
        loadError instanceof ApiRequestError && loadError.status === 401
      )
        handleSessionExpired();
      setEligibilityError(
        loadError instanceof Error
          ? loadError.message
          : 'Kelayakan tindak lanjut tidak dapat diperiksa.',
      );
      return null;
    } finally {
      setEligibilityLoading(false);
    }
  }, [handleSessionExpired]);
  const refreshReport = useCallback(async () => {
    try {
      const result = await getTrackingReport();
      setReport(result.report);
    } catch (loadError) {
      if (
        loadError instanceof ApiRequestError && loadError.status === 401
      )
        handleSessionExpired();
      throw loadError;
    }
  }, [handleSessionExpired, setReport]);
  useEffect(() => {
    if (report) void refreshEligibility();
  }, [report?.reportId, refreshEligibility]);
  useEffect(() => {
    const existing = report?.feedback;
    setFeedbackRating(existing?.rating ?? null);
    setFeedbackComment(existing?.comment ?? '');
    setFeedbackPhoto(null);
    setFeedbackConsent(existing?.allowPublicDisplay ?? false);
    setFeedbackError(null);
    setFeedbackDialogOpen(false);
  }, [report?.reportId, report?.feedback?.feedbackId]);
  useEffect(() => {
    if (
      !eligibility || eligibility.allowed ||
        eligibility.reason !== 'COOLDOWN'
    )
      return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setCountdownTick(now);
      if (
        getRemainingSeconds(
          eligibility.nextEligibleAt,
          serverOffsetMs,
          now,
        ) <= 0
      )
        void refreshEligibility();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [eligibility, refreshEligibility, serverOffsetMs]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialogOpen || !dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [dialogOpen]);
  useEffect(() => {
    const dialog = feedbackDialogRef.current;
    if (!feedbackDialogOpen || !dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [feedbackDialogOpen]);
  useEffect(() => {
    const meta =
      document.querySelector('meta[name="robots"]') ??
      document.createElement('meta');
    const wasExisting = meta.parentElement !== null;
    const previous = meta.getAttribute('content');
    meta.setAttribute('name', 'robots');
    meta.setAttribute('content', 'noindex, nofollow');
    if (!wasExisting) document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title =
      language === 'id'
        ? 'Cek Laporan | SIPFAS'
        : 'Track Report | SIPFAS';
    return () => {
      document.title = previousTitle;
      if (wasExisting && previous !== null) meta.setAttribute(
        'content',
        previous,
      );
      else if (meta.parentElement) meta.remove();
    };
  }, [language]);
  const remainingSeconds = useMemo(
    () =>
      getRemainingSeconds(
        eligibility?.nextEligibleAt ?? null,
        serverOffsetMs,
        countdownTick,
      ),
    [countdownTick, eligibility?.nextEligibleAt, serverOffsetMs],
  );
  const isTerminal = report?.status === 'SELESAI' ||
    report?.status === 'DITOLAK';
  const noteLength = note.trim().length;
  const formValid = Boolean(reason) && noteLength >= 10 &&
    noteLength <= 500;
  const cooldownActive = eligibility?.reason === 'COOLDOWN' &&
    remainingSeconds > 0;
  const submitDisabled =
    submitting || !formValid || !eligibility?.allowed || Boolean(
      eligibilityError,
    );
  /** Opens follow up. */
  function openFollowUp() {
    setReason('');
    setNote('');
    setFormError(null);
    setEligibilityError(null);
    setSuccessMessage(null);
    setDialogOpen(true);
    if (!eligibility) void refreshEligibility();
  }
  /** Submits follow up. */
  async function submitFollowUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!reason) {
      setFormError(
        language === 'id'
          ? 'Pilih alasan tindak lanjut.'
          : 'Choose a follow-up reason.',
      );
      return;
    }
    if (noteLength < 10 || noteLength > 500) {
      setFormError(
        language === 'id'
          ? 'Keterangan harus berisi 10 sampai 500 karakter.'
          : 'The note must contain 10 to 500 characters.',
      );
      return;
    }
    if (!eligibility?.allowed) {
      setFormError(
        language === 'id'
          ? 'Tindak lanjut belum dapat dikirim.'
          : 'The follow-up cannot be submitted yet.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const result = await submitPublicFollowUp(
        { reason, note: note.trim() },
      );
      setEligibility({
        allowed: false,
        cooldownHours: 24,
        lastSubmittedAt: result.data.submittedAt,
        nextEligibleAt: result.data.nextEligibleAt,
        serverNow: result.data.submittedAt,
        reason: 'COOLDOWN',
      });
      setServerOffsetMs(
        Date.parse(result.data.submittedAt) - Date.now(),
      );
      setDialogOpen(false);
      setReason('');
      setNote('');
      setSuccessMessage(
        language === 'id'
          ? 'Tindak lanjut berhasil dikirim.'
          : 'Your follow-up was submitted.',
      );
      await refreshReport().catch(() => undefined);
      await refreshEligibility();
    } catch (submitError) {
      if (
        submitError instanceof ApiRequestError &&
          submitError.status === 401
      )
        handleSessionExpired();
      setFormError(
        submitError instanceof Error
          ? submitError.message
          : 'Tindak lanjut tidak dapat dikirim.',
      );
    } finally {
      setSubmitting(false);
    }
  }
  /** Submits feedback. */
  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedbackError(null);
    const comment = feedbackComment.trim();
    if (!feedbackRating) {
      setFeedbackError(
        language === 'id'
          ? 'Pilih penilaian 1 sampai 5.'
          : 'Choose a rating from 1 to 5.',
      );
      return;
    }
    if (comment && (comment.length < 5 || comment.length > 500)) {
      setFeedbackError(
        language === 'id'
          ? 'Komentar harus berisi 5 sampai 500 karakter.'
          : 'The comment must contain 5 to 500 characters.',
      );
      return;
    }
    if (feedbackPhoto && !feedbackConsent) {
      setFeedbackError(
        language === 'id'
          ? (
            "Aktifkan izin publik agar foto kondisi perbaikan dapat " +
            "ditampilkan."
          )
          : 'Enable public display consent to show the repair photo.',
      );
      return;
    }
    if (!report?.feedbackEligibility.allowed) {
      setFeedbackError(
        language === 'id'
          ? 'Penilaian belum dapat dikirim.'
          : 'This rating cannot be submitted yet.',
      );
      return;
    }
    setFeedbackSubmitting(true);
    try {
      const photo = feedbackPhoto
        ? await uploadPublicFeedbackPhoto(feedbackPhoto)
        : null;
      const result = await submitPublicFeedback({
        rating: feedbackRating,
        comment: comment || null,
        allowPublicDisplay: feedbackConsent,
        photoMediaId: photo?.mediaId ?? null,
      });
      if (report)
        setReport({
          ...report,
          feedback: result.data,
          feedbackEligibility: {
            allowed: false,
            reason: 'ALREADY_SUBMITTED',
            existingFeedback: result.data,
          },
        });
      setFeedbackPhoto(null);
      setFeedbackDialogOpen(false);
    } catch (submitError) {
      if (
        submitError instanceof ApiRequestError &&
          submitError.status === 401
      )
        handleSessionExpired();
      setFeedbackError(
        submitError instanceof Error
          ? submitError.message
          : 'Penilaian tidak dapat dikirim.',
      );
    } finally {
      setFeedbackSubmitting(false);
    }
  }
  const feedbackAction =
    report?.status === 'SELESAI' ? (
      report.feedback ? (
        <FeedbackReadOnly
          feedback={report.feedback}
          language={language}
        />
      ) : report.feedbackEligibility.allowed ? (
        <button
          className="button button-primary public-feedback-open-button"
          type="button"
          onClick={() => {
            setFeedbackError(null);
            setFeedbackDialogOpen(true);
          }}
        >
          {language === 'id'
            ? 'Beri rating untuk pengerjaan ini'
            : 'Rate this work'}
        </button>
      ) : null
    ) : null;
  const afterFinalMedia = report && !isTerminal && (
    <button
      className="button button-primary follow-up-open-button"
      type="button"
      onClick={openFollowUp}
    >
      {language === 'id'
        ? 'Ajukan tindak lanjut'
        : 'Submit a follow-up'}
    </button>
  );
  return (
    <section className="public-flow">
      <header className="flow-header container">
        <button
          className="text-button"
          type="button"
          onClick={goHome}
        >
          ← SIPFAS
        </button>
        <div className="flow-header-actions">
          <span>{language === 'id'
            ? 'Cek laporan'
            : 'Track a report'}</span>
          {themeToggle}
        </div>
      </header>
      <main className="flow-main container">
        <div className="section-heading">
          <p className="eyebrow">
            {language === 'id'
              ? 'Transparansi penanganan'
              : 'Service progress'}
          </p>
          <h1>
            {language === 'id'
              ? 'Cek progres laporan.'
              : 'Track report progress.'}
          </h1>
          <p>
            {language === 'id'
              ? (
                "Masukkan kode tracking atau email/nomor telepon yang " +
                "digunakan "
              ) +
                'saat membuat laporan.'
              : 'Enter your tracking code or the email/phone number ' +
                'used to create the report.'}
          </p>
        </div>
        <div className="tracking-access-grid">
          <section className="tracking-access-card">
            <div className="tracking-section-heading">
              <p className="eyebrow">
                {language === 'id'
                  ? 'Akses langsung'
                  : 'Direct access'}
              </p>
              <h2>
                {language === 'id'
                  ? 'Gunakan kode tracking'
                  : 'Use tracking code'}
              </h2>
            </div>
            <form
              className="tracking-form"
              onSubmit={lookup}
            >
              <label className="form-field">
                <span>{language === 'id'
                  ? 'Kode tracking'
                  : 'Tracking code'}</span>
                <input
                  value={ticket}
                  onChange={(event) => setTicket(
                    event.target.value.toUpperCase(),
                  )}
                  placeholder="SPF-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
                  autoComplete="off"
                  required
                />
              </label>
              <p className="form-help">
                {language === 'id'
                  ? 'Kode bersifat rahasia dan tidak disimpan di browser.'
                  : 'The code is private and is not stored in the browser.'}
              </p>
              <button
                className="button button-primary"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? language === 'id'
                    ? 'Memeriksa...'
                    : 'Checking...'
                  : language === 'id'
                    ? 'Lihat laporan'
                    : 'View report'}
              </button>
            </form>
          </section>
          <TrackingRecoveryPanel
            language={language}
            recoveryLink={recoveryLink}
            onRecoveryLinkResolved={onRecoveryLinkResolved}
            onRecovered={(
              recoveredReport,
              recoveredTicket,
            ) => {
              setReport(recoveredReport);
              setTicket(recoveredTicket ?? '');
              setError(null);
            }}
          />
        </div>
        {error && (
          <p
            className="flow-error"
            role="alert"
          >
            {error}
          </p>
        )}
        {successMessage && (
          <p
            className="follow-up-success"
            role="status"
          >
            {successMessage}
          </p>
        )}
        {eligibilityError && report && (
          <p
            className="flow-error"
            role="alert"
          >
            {eligibilityError}
          </p>
        )}
        {report && (
          <PublicReportDetailPanel
            report={report}
            language={language}
            onSessionExpired={handleSessionExpired}
            feedbackAction={feedbackAction}
            afterFinalMedia={afterFinalMedia}
          />
        )}
      </main>
      {feedbackDialogOpen && (
        <dialog
          ref={feedbackDialogRef}
          className="public-feedback-dialog"
          aria-labelledby="public-feedback-dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            setFeedbackDialogOpen(false);
          }}
          onClick={(event) => {
            if (event.target === feedbackDialogRef.current)
              setFeedbackDialogOpen(false);
          }}
        >
          <div className="public-feedback-dialog-heading">
            <div>
              <p className="eyebrow">
                {language === 'id'
                  ? 'Evaluasi hasil'
                  : 'Result evaluation'}
              </p>
              <h2 id="public-feedback-dialog-title">
                {language === 'id'
                  ? 'Beri rating untuk pengerjaan ini'
                  : 'Rate this work'}
              </h2>
              <p>
                {language === 'id'
                  ? (
                    "Bagikan penilaian Anda. Komentar dan foto boleh " +
                    "dikosongkan."
                  )
                  : 'Share your rating. A comment and photo are optional.'}
              </p>
            </div>
            <button
              type="button"
              className="follow-up-close"
              aria-label={language === 'id' ? 'Tutup' : 'Close'}
              onClick={() => setFeedbackDialogOpen(false)}
            >
              ×
            </button>
          </div>
          <FeedbackForm
            rating={feedbackRating}
            setRating={setFeedbackRating}
            comment={feedbackComment}
            setComment={setFeedbackComment}
            photo={feedbackPhoto}
            onPhotoChange={(file) => {
              setFeedbackPhoto(file);
              setFeedbackError(null);
            }}
            consent={feedbackConsent}
            setConsent={setFeedbackConsent}
            submitting={feedbackSubmitting}
            error={feedbackError}
            submit={submitFeedback}
            language={language}
          />
        </dialog>
      )}
      {dialogOpen && (
        <dialog
          ref={dialogRef}
          className="follow-up-dialog"
          aria-labelledby="follow-up-title"
          aria-describedby="follow-up-description"
          onCancel={(event) => {
            event.preventDefault();
            setDialogOpen(false);
          }}
          onClick={(event) => {
            if (event.target === dialogRef.current)
              setDialogOpen(false);
          }}
        >
          <div className="follow-up-dialog-heading">
            <div>
              <h2 id="follow-up-title">
                {language === 'id'
                  ? 'Ajukan tindak lanjut'
                  : 'Submit a follow-up'}
              </h2>
              <p id="follow-up-description">
                {language === 'id'
                  ? 'Berikan informasi terbaru tentang kondisi di lokasi.'
                  : 'Share the latest information about the location.'}
              </p>
            </div>
            <button
              type="button"
              className="follow-up-close"
              aria-label={language === 'id' ? 'Tutup' : 'Close'}
              onClick={() => setDialogOpen(false)}
            >
              ×
            </button>
          </div>
          <form
            className="follow-up-form"
            onSubmit={(event) => void submitFollowUp(event)}
          >
            <label className="form-field">
              <span>{language === 'id' ? 'Alasan' : 'Reason'}</span>
              <select
                value={reason}
                onChange={(event) =>
                  setReason(
                    event.target.value as PublicFollowUpReason | '',
                  )
                }
                required
              >
                <option value="">
                  {language === 'id'
                    ? 'Pilih alasan'
                    : 'Choose a reason'}
                </option>
                {reasons.map((item) => (
                  <option
                    key={item.code}
                    value={item.code}
                  >
                    {language === 'id' ? item.id : item.en}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>{language === 'id' ? 'Keterangan' : 'Note'}</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                minLength={10}
                maxLength={500}
                rows={5}
                required
                aria-invalid={Boolean(formError)}
              />
            </label>
            <div
              className="follow-up-helper"
              aria-live="polite"
            >
              {eligibilityLoading && !eligibility
                ? language === 'id'
                  ? 'Memeriksa kelayakan...'
                  : 'Checking eligibility...'
                : cooldownActive
                  ? formatFollowUpCountdown(
                    remainingSeconds,
                    language,
                  )
                  : eligibility?.reason === 'REPORT_TERMINAL'
                    ? language === 'id'
                      ? 'Laporan ini tidak menerima tindak lanjut baru.'
                      : 'This report does not accept new follow-ups.'
                    : language === 'id'
                      ? 'Cooldown tindak lanjut: 24 jam.'
                      : 'Follow-up cooldown: 24 hours.'}
            </div>
            <div
              className="follow-up-note-counter"
            >{noteLength}/500</div>
            {formError && (
              <p
                className="flow-error"
                role="alert"
              >
                {formError}
              </p>
            )}
            <div className="follow-up-actions">
              <button
                className="button button-outline"
                type="button"
                onClick={() => setDialogOpen(false)}
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                className="button button-primary"
                type="submit"
                disabled={submitDisabled}
              >
                {submitting
                  ? language === 'id'
                    ? 'Mengirim...'
                    : 'Submitting...'
                  : language === 'id'
                    ? 'Kirim tindak lanjut'
                    : 'Submit follow-up'}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}

const feedbackRatings: ReadonlyArray<{
  value: PublicFeedbackRating;
  id: string;
  en: string;
}> = [
  {
    value: 1,
    id: 'Sangat tidak puas',
    en: 'Very dissatisfied',
  },
  {
    value: 2,
    id: 'Tidak puas',
    en: 'Dissatisfied',
  },
  {
    value: 3,
    id: 'Cukup',
    en: 'Fair',
  },
  {
    value: 4,
    id: 'Puas',
    en: 'Satisfied',
  },
  {
    value: 5,
    id: 'Sangat puas',
    en: 'Very satisfied',
  },
];
type FeedbackFormProps = {
  rating: PublicFeedbackRating | null;
  setRating: (value: PublicFeedbackRating | null) => void;
  comment: string;
  setComment: (value: string) => void;
  photo: File | null;
  onPhotoChange: (file: File | null) => void;
  consent: boolean;
  setConsent: (value: boolean) => void;
  submitting: boolean;
  error: string | null;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  language: LandingLanguage;
};
/** Renders feedback form for tracking page. */
function FeedbackForm({
  rating,
  setRating,
  comment,
  setComment,
  photo,
  onPhotoChange,
  consent,
  setConsent,
  submitting,
  error,
  submit,
  language,
}: Readonly<FeedbackFormProps>) {
  const [photoError, setPhotoError] = useState<string | null>(null);
  const isId = language === 'id';
  const trimmedComment = comment.trim();
  return (
    <form
      className="public-feedback-form"
      onSubmit={submit}
    >
      <fieldset className="feedback-rating-fieldset">
        <legend>
          {isId ? 'Penilaian Anda' : 'Your rating'}{' '}
          <span aria-hidden="true">*</span>
        </legend>
        <RatingStars
          rating={rating}
          setRating={setRating}
          language={language}
        />
      </fieldset>
      <label className="form-field feedback-comment-field">
        <span>{isId
          ? 'Komentar (opsional)'
          : 'Comment (optional)'}</span>
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={500}
          rows={5}
          placeholder={
            isId
              ? 'Ceritakan pengalaman Anda (opsional).'
              : 'Tell us about your experience (optional).'
          }
        />
        <span className="feedback-comment-counter">
          {trimmedComment.length}/500
        </span>
      </label>
      <label className="form-field feedback-photo-field">
        <span>
          {isId
            ? 'Foto setelah perbaikan (opsional)'
            : 'Photo after repair (optional)'}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const selected = event.target.files?.[0] ?? null;
            if (
              selected &&
              ![
                'image/jpeg',
                'image/png',
                'image/webp',
              ].includes(selected.type)
            ) {
              setPhotoError(
                isId
                  ? 'Pilih foto JPG, PNG, atau WebP.'
                  : 'Choose a JPG, PNG, or WebP image.',
              );
              event.target.value = '';
              onPhotoChange(null);
              return;
            }
            if (selected && selected.size > 5 * 1024 * 1024) {
              setPhotoError(
                isId
                  ? 'Ukuran foto maksimal 5 MB.'
                  : 'The photo must be 5 MB or smaller.',
              );
              event.target.value = '';
              onPhotoChange(null);
              return;
            }
            setPhotoError(null);
            onPhotoChange(selected);
          }}
        />
        <span className="form-help">
          {photo
            ? photo.name
            : isId
              ? 'JPG, PNG, atau WebP; maksimal 5 MB.'
              : 'JPG, PNG, or WebP; up to 5 MB.'}
        </span>
      </label>
      {photoError && (
        <p
          className="flow-error"
          role="alert"
        >
          {photoError}
        </p>
      )}
      <label className="feedback-consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        <span>
          {isId
            ? 'Izinkan rating, komentar anonim, dan foto (jika diunggah) ' +
              'tampil di halaman utama setelah disetujui admin.'
            : (
              "Allow the anonymous rating, comment, and photo (if " +
              "uploaded) to "
            ) +
              'appear on the homepage after admin review.'}
        </span>
      </label>
      {photo && !consent && (
        <p className="feedback-privacy-copy">
          {isId
            ? 'Aktifkan izin publik agar foto dapat ditampilkan.'
            : 'Enable public display consent to show the photo.'}
        </p>
      )}
      <p className="feedback-privacy-copy">
        {isId
          ? 'Nama dan kontak Anda tidak ditampilkan.'
          : 'Your name and contact details are not shown.'}
      </p>
      {error && (
        <p
          className="flow-error"
          role="alert"
        >
          {error}
        </p>
      )}
      <button
        className="button button-primary"
        type="submit"
        disabled={submitting || !rating}
      >
        {submitting
          ? isId
            ? 'Mengirim...'
            : 'Submitting...'
          : isId
            ? 'Kirim penilaian'
            : 'Submit rating'}
      </button>
    </form>
  );
}

/** Renders rating stars for tracking page. */
function RatingStars({
  rating,
  setRating,
  language,
}: Readonly<{
  rating: PublicFeedbackRating | null;
  setRating: (value: PublicFeedbackRating | null) => void;
  language: LandingLanguage;
}>) {
  const [
    hovered,
    setHovered,
  ] = useState<PublicFeedbackRating | null>(null);
  const displayed = hovered ?? rating;
  const isId = language === 'id';
  return (
    <div className="feedback-rating-control">
      <div
        className="feedback-star-buttons"
        role="radiogroup"
        aria-label={isId
          ? 'Pilih rating bintang'
          : 'Choose a star rating'}
        onMouseLeave={() => setHovered(null)}
      >
        {feedbackRatings.map((item) => {
          const active = Boolean(
            displayed && item.value <= displayed,
          );
          return (
            <button
              className={`feedback-star-button${
                active ? ' is-active' : ''
              }${
                rating === item.value ? ' is-current' : ''
              }`}
              key={item.value}
              type="button"
              role="radio"
              aria-checked={rating === item.value}
              aria-label={`${
                item.value
              } ${
                isId ? 'dari 5' : 'out of 5'
              } — ${
                isId ? item.id : item.en
              }`}
              onMouseEnter={() => setHovered(item.value)}
              onFocus={() => setHovered(item.value)}
              onBlur={() => setHovered(null)}
              onClick={() => setRating(item.value)}
            >
              <span aria-hidden="true">★</span>
            </button>
          );
        })}
      </div>
      <output
        className="feedback-rating-value"
        aria-live="polite"
      >
        {displayed ? (
          <>
            <strong key={displayed}>{displayed}</strong>
            <span>/5</span>
          </>
        ) : (
          <span>—/5</span>
        )}
      </output>
      <span className="feedback-rating-caption">
        {displayed
          ? isId
            ? feedbackRatings[displayed - 1]!.id
            : feedbackRatings[displayed - 1]!.en
          : isId
            ? 'Belum dipilih'
            : 'Not selected'}
      </span>
    </div>
  );
}
/** Renders feedback read only for tracking page. */
function FeedbackReadOnly({
  feedback,
  language,
}: Readonly<{
  feedback: PublicReportFeedbackDto;
  language: LandingLanguage
}>) {
  const isId = language === 'id';
  return (
    <section
      className="tracking-section public-feedback-readonly"
      aria-labelledby="public-feedback-readonly-title"
    >
      <div className="tracking-section-heading">
        <p
          className="eyebrow"
        >{isId ? 'Feedback tersimpan' : 'Feedback saved'}</p>
        <h3 id="public-feedback-readonly-title">
          {isId ? 'Penilaian Anda' : 'Your rating'}
        </h3>
      </div>
      <div className="feedback-readonly-summary">
        <strong
          className="feedback-readonly-stars"
          aria-label={`${feedback.rating} ${isId
            ? 'dari 5'
            : 'out of 5'}`}
        >
          {'★'.repeat(feedback.rating)}
        </strong>
        <strong>
          {feedback.rating} {isId ? 'dari 5' : 'out of 5'}
        </strong>
      </div>
      {feedback.comment && (
        <div className="feedback-readonly-comment">
          <strong>{isId ? 'Komentar' : 'Comment'}</strong>
          <p>{feedback.comment}</p>
        </div>
      )}
      {feedback.photoUrl && (
        <img
          className="public-feedback-photo"
          src={feedback.photoUrl}
          alt={
            isId
              ? 'Foto kondisi setelah perbaikan'
              : 'Photo of the completed repair'
          }
          loading="lazy"
        />
      )}
      <p
        className="feedback-readonly-success"
        role="status"
      >
        {feedback.allowPublicDisplay
          ? isId
            ? 'Terima kasih. Feedback tersimpan dan akan ditinjau sebelum ' +
              'ditampilkan kepada publik.'
            : (
              "Thank you. Your feedback is saved and will be reviewed " +
              "before public display."
            )
          : isId
            ? 'Terima kasih. Penilaian Anda telah tersimpan secara privat.'
            : 'Thank you. Your rating has been saved privately.'}
      </p>
    </section>
  );
}
