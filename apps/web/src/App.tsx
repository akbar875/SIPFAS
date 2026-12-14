import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  createPublicReport,
  verifyTrackingTicket,
  type PublicReport,
} from './api';
import type { GeocodeStatus } from '@sipfas/shared-types';
import {
  ReportPageV2,
} from './features/reporting/location/report-page';
import {
  AnimatedHeroHeadline,
} from './features/landing/animated-hero-headline';
import {
  PracticalGuideSection,
} from './features/landing/practical-guide-section';
import {
  PublicFeedbackSection,
} from './features/landing/public-feedback-section';
import {
  landingCopy,
  publicCategories,
  type LandingLanguage,
} from './features/landing/landing-copy';
import {
  getCustomCategoryValidationError,
  getCustomCategoryValidationMessage,
  OTHER_CATEGORY_ID,
  resolveSubmittedCategoryId,
} from './features/reporting/categories/report-category-options';
import {
  TrackingPage as FollowUpTrackingPage,
} from './features/tracking/tracking-page';
import {
  PublicReportDetailPanel,
} from './features/tracking/tracking-page';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from 'motion/react';
import { SkyThemeToggle } from './components/sky-theme-toggle';

type Page = 'home' | 'report' | 'tracking' | 'success';
type Theme = 'light' | 'dark';
type ReportStep = 1 | 2 | 3 | 4 | 5 | 6;
type RecoveryLink = { challengeId: string; token: string };
const categories = publicCategories;
type ReportForm = {
  fullName: string;
  phone: string;
  email: string;
  consent: boolean;
  categoryId: string;
  customCategory: string;
  files: File[];
  mediaIds: string[];
  latitude: number;
  longitude: number;
  locationConfirmed: boolean;
  geocodeStatus: GeocodeStatus;
  address: string;
  locationDetail: string;
  description: string;
};
const emptyForm: ReportForm = {
  fullName: '',
  phone: '',
  email: '',
  consent: false,
  categoryId: '',
  customCategory: '',
  files: [],
  mediaIds: [],
  latitude: -6.4025,
  longitude: 106.7942,
  locationConfirmed: false,
  geocodeStatus: 'MANUAL',
  address: '',
  locationDetail: '',
  description: '',
};

/** Reads the user’s stored display theme. */
function readSavedTheme(): Theme {
  try {
    const savedTheme = window.localStorage.getItem('sipfas-theme');
    if (
      savedTheme === 'light' || savedTheme === 'dark'
    ) return savedTheme;
  } catch {
    // The current page can still switch themes when browser storage is
    // unavailable.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

/** Applies theme. */
function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      'content',
      theme === 'dark' ? '#071b2a' : '#123b69',
    );
  try {
    window.localStorage.setItem('sipfas-theme', theme);
  } catch {
    // Keep the in-page choice usable even when browser storage is blocked.
  }
}

/**
 * Composes the application layout and selects the page for the current
 * route.
 */
function App() {
  const reduceMotion = useReducedMotion();
  const [theme, setTheme] = useState<Theme>(readSavedTheme);
  const [page, setPage] = useState<Page>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [reportStep, setReportStep] = useState<ReportStep>(1);
  const [form, setForm] = useState<ReportForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{
    report: PublicReport;
    trackingTicket: string;
  } | null>(null);
  const [trackingTicket, setTrackingTicket] = useState('');
  const [tracking, setTracking] = useState<PublicReport | null>(null);
  const [
    trackingError,
    setTrackingError,
  ] = useState<string | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [
    recoveryLink,
    setRecoveryLink,
  ] = useState<RecoveryLink | null>(() => {
    const url = new URL(window.location.href);
    const recoveryParameters = new URLSearchParams(
      url.hash.slice(1),
    );
    const challengeId = recoveryParameters.get('recoveryChallenge');
    const token = recoveryParameters.get('recoveryToken');
    return challengeId && token ? {
      challengeId,
      token,
    } : null;
  });
  const [
    successDetailError,
    setSuccessDetailError,
  ] = useState<string | null>(null);
  const [
    successDetailLoading,
    setSuccessDetailLoading,
  ] = useState(false);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title =
      language === 'id'
        ? 'SIPFAS | Layanan Pengaduan Fasilitas Umum Depok'
        : 'SIPFAS | Depok Public Facilities Reporting';
  }, [language]);
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    if (!recoveryLink) return;
    setPage('tracking');
    const url = new URL(window.location.href);
    url.searchParams.delete('recoveryChallenge');
    url.searchParams.delete('recoveryToken');
    url.hash = '';
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [recoveryLink]);
  /** Toggles theme. */
  function toggleTheme() {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    applyTheme(nextTheme);
    setTheme(nextTheme);
  }
  /** Navigates to the requested page within the application. */
  function go(next: Page) {
    setPage(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /** Starts report. */
  function startReport() {
    setFormError(null);
    setReportStep(1);
    go('report');
  }
  /** Updates form. */
  function updateForm<K extends keyof ReportForm>(
    key: K,
    value: ReportForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setFormError(null);
  }
  /** Validates step. */
  function validateStep(step: ReportStep) {
    if (step === 1) {
      if (form.fullName.trim().length < 2)
        return 'Nama lengkap wajib diisi.';
      if (!/^[+0-9 ()-]{8,30}$/.test(form.phone.trim()))
        return 'Nomor telepon atau WhatsApp belum valid.';
      if (
        !/^\S+@\S+\.\S+$/.test(form.email.trim())
      ) return 'Email belum valid.';
      if (!form.consent)
        return 'Persetujuan penggunaan data wajib diberikan.';
    }
    if (step === 2) {
      if (!form.categoryId)
        return language === 'id'
          ? 'Pilih kategori laporan.'
          : 'Choose a report category.';
      if (form.categoryId === OTHER_CATEGORY_ID) {
        const validationError = getCustomCategoryValidationError(
          form.customCategory,
        );
        if (validationError)
          return getCustomCategoryValidationMessage(
            validationError,
            language,
          );
      }
    }
    if (step === 3 && (form.files.length < 1 || form.files.length > 5))
      return 'Tambahkan 1 sampai 5 foto.';
    if (step === 3 && form.mediaIds.length !== form.files.length)
      return 'Tunggu foto selesai diunggah.';
    if (step === 4 && form.address.trim().length < 5)
      return 'Alamat lengkap wajib diisi.';
    if (step === 5) {
      if (form.locationDetail.trim().length < 3)
        return 'Detail lokasi wajib diisi.';
      if (
        form.description.trim().length < 10 ||
        form.description.trim().length > 500
      )
        return 'Deskripsi harus berisi 10 sampai 500 karakter.';
    }
    return null;
  }
  /** Advances the reporting wizard after the current step is ready. */
  function nextStep() {
    const error = validateStep(reportStep);
    if (error) {
      setFormError(error);
      return;
    }
    setReportStep(
      (current) => Math.min(6, current + 1) as ReportStep,
    );
    setFormError(null);
  }
  /** Returns the reporting wizard to the previous step. */
  function previousStep() {
    setReportStep(
      (current) => Math.max(1, current - 1) as ReportStep,
    );
    setFormError(null);
  }
  /** Submits report. */
  async function submitReport(event: FormEvent) {
    if (reportStep !== 6 || submitting) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    const categoryError = validateStep(2);
    if (categoryError) {
      setFormError(categoryError);
      setReportStep(2);
      return;
    }
    const error = validateStep(5);
    if (error) {
      setFormError(error);
      setReportStep(5);
      return;
    }
    const resolvedCategoryId = resolveSubmittedCategoryId(
      form.categoryId,
      form.customCategory,
    );
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await createPublicReport({
        categoryId: resolvedCategoryId,
        description: form.description.trim(),
        address: form.address.trim(),
        locationDetail: form.locationDetail.trim(),
        geocodeStatus: form.geocodeStatus,
        latitude: form.latitude,
        longitude: form.longitude,
        reporter: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
        },
        mediaIds: form.mediaIds,
      });
      setSuccessDetailError(null);
      try {
        const detail = await verifyTrackingTicket(
          result.trackingTicket,
        );
        setCreated({
          report: detail.report,
          trackingTicket: result.trackingTicket,
        });
      } catch (detailError) {
        setCreated({
          report: result.report,
          trackingTicket: result.trackingTicket,
        });
        setSuccessDetailError(
          detailError instanceof Error
            ? detailError.message
            : 'Detail laporan belum dapat dimuat.',
        );
      }
      go('success');
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Laporan tidak dapat dikirim.',
      );
    } finally {
      setSubmitting(false);
    }
  }
  /** Looks up current application data for the caller. */
  async function lookup(event: FormEvent) {
    event.preventDefault();
    setTrackingLoading(true);
    setTrackingError(null);
    try {
      const result = await verifyTrackingTicket(trackingTicket);
      setTracking(result.report);
    } catch (error) {
      setTracking(null);
      setTrackingError(
        error instanceof Error
          ? error.message
          : 'Kode tracking tidak valid.',
      );
    } finally {
      setTrackingLoading(false);
    }
  }
  /** Resolves retry success detail for current application. */
  async function retrySuccessDetail() {
    if (!created) return;
    setSuccessDetailLoading(true);
    setSuccessDetailError(null);
    try {
      const result = await verifyTrackingTicket(
        created.trackingTicket,
      );
      setCreated({ ...created, report: result.report });
    } catch (error) {
      setSuccessDetailError(
        error instanceof Error
          ? error.message
          : 'Detail laporan belum dapat dimuat.',
      );
    } finally {
      setSuccessDetailLoading(false);
    }
  }

  const themeToggle = (
    <SkyThemeToggle
      theme={theme}
      onToggle={toggleTheme}
    />
  );
  const pageContent =
    page === 'home' ? (
      <LandingPage
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        language={language}
        setLanguage={setLanguage}
        startReport={startReport}
        openTracking={() => go('tracking')}
        themeToggle={themeToggle}
      />
    ) : page === 'report' ? (
      <ReportPageV2
        step={reportStep}
        form={form}
        error={formError}
        setError={setFormError}
        submitting={submitting}
        updateForm={updateForm}
        nextStep={nextStep}
        previousStep={previousStep}
        submit={submitReport}
        goHome={() => go('home')}
        language={language}
        themeToggle={themeToggle}
      />
    ) : page === 'tracking' ? (
      <FollowUpTrackingPage
        ticket={trackingTicket}
        setTicket={setTrackingTicket}
        report={tracking}
        setReport={setTracking}
        error={trackingError}
        setError={setTrackingError}
        loading={trackingLoading}
        lookup={lookup}
        goHome={() => go('home')}
        language={language}
        themeToggle={themeToggle}
        recoveryLink={recoveryLink}
        onRecoveryLinkResolved={() => setRecoveryLink(null)}
      />
    ) : created ? (
      <SuccessPage
        created={created}
        goHome={() => go('home')}
        detailError={successDetailError}
        detailLoading={successDetailLoading}
        retryDetail={() => void retrySuccessDetail()}
        language={language}
        themeToggle={themeToggle}
      />
    ) : null;

  return (
    <>
      <AnimatePresence
        mode="wait"
        initial={false}
      >
        <motion.div
          className="application-page-transition"
          key={page}
          initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
          transition={{
            duration: reduceMotion ? 0 : 0.32,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {pageContent}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

/** Renders public header for current application. */
function PublicHeader({
  menuOpen,
  setMenuOpen,
  language,
  setLanguage,
  startReport,
  openTracking,
  themeToggle,
}: Readonly<{
  menuOpen: boolean;
  setMenuOpen: (value: boolean) => void;
  language: LandingLanguage;
  setLanguage: (value: LandingLanguage) => void;
  startReport: () => void;
  openTracking: () => void;
  themeToggle: ReactNode;
}>) {
  const copy = landingCopy[language].header;
  return (
    <header className="site-header container">
      <a
        className="brand"
        href="#top"
        aria-label="SIPFAS beranda"
      >
        <img
          className="brand-mark-icon"
          src="/assets/sipfas-icon.png"
          alt=""
        />
        <span className="brand-copy">
          <img
            className="brand-wordmark"
            src="/assets/sipfas-wordmark.png"
            alt="SIPFAS"
          />
          <small>{copy.tagline}</small>
        </span>
      </a>
      <nav
        className={`public-nav${menuOpen ? ' is-open' : ''}`}
        aria-label="Navigasi utama"
      >
        <a href="#cara-kerja">{copy.howItWorks}</a>
        <a href="#kategori">{copy.categories}</a>
        <a href="#panduan-singkat">{copy.guide}</a>
        <button
          className="text-button"
          type="button"
          onClick={openTracking}
        >
          {copy.track}
        </button>
        <button
          className="button button-small button-primary"
          type="button"
          onClick={startReport}
        >
          {copy.report}
        </button>
        <div className="navbar-theme-toggle">{themeToggle}</div>
        <select
          className="language-select"
          aria-label={copy.language}
          value={language}
          onChange={(event) => setLanguage(
            event.target.value as LandingLanguage,
          )}
        >
          <option value="id">ID</option>
          <option value="en">EN</option>
        </select>
      </nav>
      <div className="mobile-theme-toggle">{themeToggle}</div>
      <button
        className="icon-button mobile-menu-button"
        type="button"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={language === 'id'
          ? 'Menu navigasi'
          : 'Navigation menu'}
        aria-expanded={menuOpen}
      >
        <span />
        <span />
        <span />
      </button>
    </header>
  );
}

/** Renders the landing page. */
function LandingPage({
  menuOpen,
  setMenuOpen,
  language,
  setLanguage,
  startReport,
  openTracking,
  themeToggle,
}: Readonly<{
  menuOpen: boolean;
  setMenuOpen: (value: boolean) => void;
  language: LandingLanguage;
  setLanguage: (value: LandingLanguage) => void;
  startReport: () => void;
  openTracking: () => void;
  themeToggle: ReactNode;
}>) {
  const copy = landingCopy[language];
  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>(
      '.motion-reveal',
    );
    document.documentElement.classList.add('motion-ready');
    if (!('IntersectionObserver' in window)) {
      targets.forEach(
        (target) => target.classList.add('is-visible'),
      );
      return;
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }),
      { threshold: 0.04, rootMargin: '0px 0px 10% 0px' },
    );
    targets.forEach((target, index) => {
      target.style.setProperty(
        '--motion-delay',
        `${Math.min(index * 45, 360)}ms`,
      );
      observer.observe(target);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="top"
      className="landing-view"
    >
      <PublicHeader
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        language={language}
        setLanguage={setLanguage}
        startReport={startReport}
        openTracking={openTracking}
        themeToggle={themeToggle}
      />
      <main id="mainContent">
        <section className="hero container">
          <div className="hero-copy motion-reveal">
            <p className="eyebrow">
              <span className="eyebrow-dot" />
              {copy.hero.eyebrow}
            </p>
            <AnimatedHeroHeadline language={language} />
            <p className="hero-description">{copy.hero.description}</p>
            <div className="hero-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={startReport}
              >
                {copy.header.report} <span aria-hidden="true">↗</span>
              </button>
              <button
                className="button button-outline"
                type="button"
                onClick={openTracking}
              >
                {copy.header.track}
              </button>
            </div>
            <div className="hero-note">
              <span className="note-mark">✓</span>
              <span>{copy.hero.note}</span>
            </div>
          </div>
          <div className="hero-visual motion-reveal">
            <div className="hero-image-wrap">
              <img
                src="/assets/balai-kota.jpg"
                alt={
                  language === 'id'
                    ? 'Gedung Balai Kota Depok'
                    : 'Depok City Hall'
                }
              />
              <div className="image-overlay" />
              <div className="hero-location-card">
                <div className="location-icon">⌖</div>
                <div>
                  <strong>{copy.hero.locationTitle}</strong>
                  <span>{copy.hero.locationDescription}</span>
                </div>
              </div>
            </div>
            <div className="service-card">
              <span className="service-status">
                <i />
                {language === 'id' ? 'Sistem aktif' : 'System active'}
              </span>
              <strong>
                {language === 'id'
                  ? 'Pelaporan publik'
                  : 'Public reporting'}
              </strong>
              <span className="service-caption">
                {language === 'id'
                  ? 'Setiap laporan memiliki kode tracking.'
                  : 'Every report has a tracking code.'}
              </span>
              <div className="mini-progress">
                <span style={{ width: '100%' }} />
              </div>
            </div>
          </div>
        </section>
        <section
          id="cara-kerja"
          className="process-section container"
        >
          <div className="section-heading motion-reveal">
            <p className="eyebrow">{copy.process.eyebrow}</p>
            <h2>{copy.process.title}</h2>
            <p>{copy.process.body}</p>
          </div>
          <div className="process-grid">
            {copy.process.items.map(([number, title, body]) => (
              <article
                className="process-card motion-reveal"
                key={number}
              >
                <span className="process-number">{number}</span>
                <div className="process-icon icon-check">✓</div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section
          id="kategori"
          className="category-section container"
        >
          <div className="section-heading row-heading motion-reveal">
            <div>
              <p className="eyebrow">{copy.categories.eyebrow}</p>
              <h2>{copy.categories.title}</h2>
            </div>
            <button
              className="text-button text-button-arrow"
              type="button"
              onClick={startReport}
            >
              {copy.categories.action} <span>→</span>
            </button>
          </div>
          <div className="category-grid">
            {categories.map(([
              id,
              label,
              image,
              englishLabel,
            ]) => (
              <button
                className="category-item motion-reveal"
                type="button"
                key={id}
                onClick={startReport}
              >
                <span
                  className="category-symbol"
                  aria-hidden="true"
                >
                  <img
                    className="category-image"
                    src={`/assets/${image}`}
                    alt=""
                    loading="lazy"
                  />
                </span>
                <span>{language === 'id'
                  ? label
                  : englishLabel}</span>
              </button>
            ))}
          </div>
        </section>
        <section
          id="tracking"
          className="tracking-story container"
        >
          <header className="tracking-story-intro motion-reveal">
            <div className="welcome-stamp">
              <img
                src="/assets/sipfas-icon.png"
                alt=""
              />
            </div>
            <div>
              <p className="eyebrow">{copy.welcome.eyebrow}</p>
              <h2>{copy.welcome.title}</h2>
              <p>{copy.welcome.body}</p>
            </div>
          </header>
          <div className="tracking-highlight motion-reveal">
            <div className="tracking-preview-card">
              <div className="tracking-preview-header">
                <strong>{copy.tracking.reportNumber}</strong>
                <span className="status-chip status-progress">
                  {copy.tracking.status}
                </span>
              </div>
              <div className="tracking-timeline">
                {copy.tracking.steps.map((
                  [title, detail],
                  index,
                ) => (
                  <div
                    className={`tracking-step${
                      index < 2
                        ? ' complete'
                        : index === 2 ? ' active' : ''
                    }`}
                    key={title}
                  >
                    <span />
                    <div>
                      <strong>{title}</strong>
                      <small>{detail}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="tracking-copy">
              <p className="eyebrow">{copy.tracking.eyebrow}</p>
              <h2>{copy.tracking.title}</h2>
              <p>{copy.tracking.body}</p>
              <button
                className="button button-outline"
                type="button"
                onClick={openTracking}
              >
                {copy.tracking.action} <span>→</span>
              </button>
            </div>
          </div>
        </section>
        <section
          id="cetak-laporan"
          className="print-awareness container motion-reveal"
        >
          <div className="print-awareness-copy">
            <p className="eyebrow">{copy.printReport.eyebrow}</p>
            <h2>{copy.printReport.title}</h2>
            <p>{copy.printReport.body}</p>
            <div className="print-awareness-steps">
              {copy.printReport.items.map(([number, title, body]) => (
                <div
                  className="print-awareness-step"
                  key={number}
                >
                  <span>{number}</span>
                  <div>
                    <strong>{title}</strong>
                    <small>{body}</small>
                  </div>
                </div>
              ))}
            </div>
            <button
              className="button button-light"
              type="button"
              onClick={openTracking}
            >
              {copy.printReport.action} <span>→</span>
            </button>
          </div>
          <div
            className="print-document"
            aria-hidden="true"
          >
            <div className="print-document-header">
              <img
                src="/assets/sipfas-icon.png"
                alt=""
              />
              <div>
                <span>SIPFAS</span>
                <strong>{copy.printReport.documentLabel}</strong>
              </div>
            </div>
            <div className="print-document-number">
              <span>{copy.tracking.reportNumber}</span>
              <b>{copy.printReport.documentStatus}</b>
            </div>
            <div className="print-document-lines">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="print-document-timeline">
              {copy.tracking.steps.slice(0, 3).map((
                [title],
                index,
              ) => (
                <div key={title}>
                  <span
                    className={index < 2
                      ? 'is-complete'
                      : 'is-active'}
                  />
                  <small>{title}</small>
                </div>
              ))}
            </div>
            <div className="print-document-footer">
              <span>✓</span>
              <small>{copy.printReport.documentStatus}</small>
            </div>
          </div>
        </section>
        <PracticalGuideSection language={language} />
        <PublicFeedbackSection language={language} />
        <section className="public-cta container motion-reveal">
          <div>
            <p className="eyebrow">{copy.cta.eyebrow}</p>
            <h2>{copy.cta.title}</h2>
          </div>
          <button
            className="button button-light"
            type="button"
            onClick={startReport}
          >
            {copy.cta.action} <span>↗</span>
          </button>
        </section>
      </main>
      <footer className="site-footer container">
        <div className="footer-brand">
          <img
            className="brand-logo-footer"
            src="/assets/sipfas-icon.png"
            alt="Logo SIPFAS"
          />
          <div className="footer-brand-copy">
            <img
              className="footer-wordmark"
              src="/assets/sipfas-wordmark.png"
              alt="SIPFAS"
            />
            <span>{copy.footer.city}</span>
          </div>
        </div>
        <p>{copy.footer.body}</p>
        <div className="footer-end">
          <a
            className="text-button footer-login"
            href="/admin/login"
          >
            {copy.footer.login}
          </a>
          <button
            className="text-button footer-login"
            type="button"
            onClick={() => window.alert(copy.footer.privacyAlert)}
          >
            {copy.footer.privacy}
          </button>
          <span>{copy.footer.copyright}</span>
        </div>
      </footer>
    </section>
  );
}

/** Renders the success page. */
function SuccessPage({
  created,
  goHome,
  detailError,
  detailLoading,
  retryDetail,
  language,
  themeToggle,
}: Readonly<{
  created: { report: PublicReport; trackingTicket: string };
  goHome: () => void;
  detailError: string | null;
  detailLoading: boolean;
  retryDetail: () => void;
  language: LandingLanguage;
  themeToggle: ReactNode;
}>) {
  const [copied, setCopied] = useState(false);
  /** Copies ticket. */
  async function copyTicket() {
    await navigator.clipboard?.writeText(created.trackingTicket);
    setCopied(true);
  }
  const isId = language === 'id';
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
          <span>{isId
            ? 'Laporan berhasil dikirim'
            : 'Report submitted'}</span>
          {themeToggle}
        </div>
      </header>
      <main className="flow-main container success-main">
        <div className="success-card">
          <p
            className="eyebrow"
          >{isId ? 'Terima kasih' : 'Thank you'}</p>
          <h1>
            {isId
              ? 'Laporan Anda sudah diterima.'
              : 'Your report has been received.'}
          </h1>
          <p>
            {isId
              ? (
                "Simpan kode tracking ini. Jika lupa, masukkan email atau " +
                "nomor "
              ) +
                'telepon yang digunakan saat membuat laporan untuk membuka ' +
                'informasinya kembali.'
              : 'Keep this tracking code. If you lose it, enter the email or ' +
                'phone number used when you submitted the report to view its ' +
                'details again.'}
          </p>
          <div className="success-report-number">
            <span>{isId ? 'Nomor laporan' : 'Report number'}</span>
            <strong>{created.report.reportNumber}</strong>
          </div>
          <div className="ticket-card">
            <span>{isId ? 'Kode tracking' : 'Tracking code'}</span>
            <strong>{created.trackingTicket}</strong>
            <button
              className="button button-outline button-small"
              type="button"
              onClick={() => void copyTicket()}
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
          <div className="flow-actions">
            <button
              className="button button-outline"
              type="button"
              onClick={goHome}
            >
              {isId ? 'Kembali ke beranda' : 'Back home'}
            </button>
          </div>
        </div>
        {detailError && (
          <div className="success-detail-message">
            <p
              className="flow-error"
              role="alert"
            >
              {detailError}
            </p>
            <button
              className="button button-outline"
              type="button"
              onClick={retryDetail}
              disabled={detailLoading}
            >
              {detailLoading
                ? isId
                  ? 'Memuat...'
                  : 'Loading...'
                : isId
                  ? 'Muat detail laporan'
                  : 'Load report details'}
            </button>
          </div>
        )}{' '}
        {!detailError && (
          <PublicReportDetailPanel
            report={created.report}
            language={language}
            onSessionExpired={() => undefined}
          />
        )}
      </main>
    </section>
  );
}

export default App;
