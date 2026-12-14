import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  uploadPublicMedia,
  getPublicCatalog,
  type PublicCatalog,
} from '../../../api';
import {
  getCustomCategoryValidationError,
  getReportCategoryLabel,
  OTHER_CATEGORY_ID,
  reportCategoryOptions,
  type ReportCategoryOption,
} from '../categories/report-category-options';
import { LocationStep } from './components/location-step';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from 'motion/react';

export type PublicReportPageForm = {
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
  geocodeStatus: 'RESOLVED' | 'MANUAL' | 'UNAVAILABLE';
  address: string;
  locationDetail: string;
  description: string;
};

type ReportPageProps = {
  step: 1 | 2 | 3 | 4 | 5 | 6;
  form: PublicReportPageForm;
  error: string | null;
  setError: (value: string | null) => void;
  submitting: boolean;
  updateForm: <K extends keyof PublicReportPageForm>(
    key: K,
    value: PublicReportPageForm[K],
  ) => void;
  nextStep: () => void;
  previousStep: () => void;
  submit: (event: FormEvent) => void;
  goHome: () => void;
  language: 'id' | 'en';
  themeToggle: ReactNode;
};

const translations = {
  id: {
    report: 'Buat laporan',
    instruction:
      'Lengkapi informasi agar laporan dapat ditindaklanjuti dengan cepat.',
    personal: 'Data diri',
    category: 'Kategori laporan',
    photos: 'Foto kondisi',
    description: 'Deskripsi',
    review: 'Review laporan',
    fullName: 'Nama lengkap',
    phone: 'Nomor telepon atau WhatsApp',
    email: 'Email',
    consent:
      'Saya menyetujui data kontak digunakan untuk komunikasi terkait laporan.',
    chooseCategory: 'Pilih kategori laporan',
    photosHelp:
      (
        "Tambahkan 1 sampai 5 foto. Format JPG, PNG, atau WEBP, maksimal " +
        "5 MB per foto."
      ),
    choosePhotos: 'Pilih foto kondisi',
    location: 'Lokasi laporan',
    descriptionHelp:
      'Jelaskan kondisi fasilitas dan dampaknya secara singkat.',
    locationDetail: 'Detail lokasi',
    locationDetailPlaceholder: 'Contoh: di depan halte arah Jakarta',
    damage: 'Deskripsi kerusakan',
    back: 'Kembali',
    next: 'Lanjut',
    send: 'Kirim laporan',
    sending: 'Mengirim laporan...',
    selected: 'Dipilih',
    otherCategory: 'Kategori lainnya',
    customCategoryLabel: 'Tuliskan kategori fasilitas',
    customCategoryPlaceholder: 'Contoh: keran air umum rusak',
    customCategoryHelp:
      'Gunakan nama singkat yang menjelaskan jenis fasilitas atau ' +
      'kerusakan yang belum tersedia pada pilihan di atas.',
  },
  en: {
    report: 'Create report',
    instruction:
      'Complete the information so the report can be handled quickly.',
    personal: 'Personal details',
    category: 'Report category',
    photos: 'Condition photos',
    description: 'Description',
    review: 'Review report',
    fullName: 'Full name',
    phone: 'Phone or WhatsApp number',
    email: 'Email',
    consent:
      (
        "I agree that my contact data may be used for report-related " +
        "communication."
      ),
    chooseCategory: 'Choose a report category',
    photosHelp:
      'Add 1 to 5 photos. JPG, PNG, or WEBP, maximum 5 MB per photo.',
    choosePhotos: 'Choose condition photos',
    location: 'Report location',
    descriptionHelp:
      'Briefly describe the facility condition and its impact.',
    locationDetail: 'Location detail',
    locationDetailPlaceholder:
      'Example: in front of the bus stop toward Jakarta',
    damage: 'Damage description',
    back: 'Back',
    next: 'Continue',
    send: 'Submit report',
    sending: 'Submitting report...',
    selected: 'Selected',
    otherCategory: 'Other category',
    customCategoryLabel: 'Enter the facility category',
    customCategoryPlaceholder: 'Example: damaged public water tap',
    customCategoryHelp:
      'Use a short name that describes the facility or issue that is ' +
      'not available in the options above.',
  },
} as const;

/** Renders report page v2 for report page. */
export function ReportPageV2({
  step,
  form,
  error,
  setError,
  submitting,
  updateForm,
  nextStep,
  previousStep,
  submit,
  goHome,
  language,
  themeToggle,
}: Readonly<ReportPageProps>) {
  const reduceMotion = useReducedMotion();
  const labels = translations[language];
  const customCategoryInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  useEffect(() => {
    let active = true;
    getPublicCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        if (active) setCatalogError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const availableCategories: ReportCategoryOption[] = catalog
    ? [
        ...catalog.categories.map((item): ReportCategoryOption => {
          const original = reportCategoryOptions.find(
            (option) => option.id === item.id,
          );
          return {
            id: item.id,
            labelId: item.name,
            labelEn: original?.labelEn ?? item.name,
            image: original?.image ?? null,
            kind: 'PREDEFINED',
          };
        }),
        ...(catalog.allowCustomCategories
          ? [reportCategoryOptions[reportCategoryOptions.length - 1]!]
          : []),
      ]
    : [];
  const categoryLabel = useMemo(
    () => getReportCategoryLabel(
      form.categoryId,
      language,
      form.customCategory,
    ),
    [form.categoryId, form.customCategory, language],
  );
  const customCategoryValidationError =
    form.categoryId === OTHER_CATEGORY_ID
      ? getCustomCategoryValidationError(form.customCategory)
      : null;
  const showInlineCategoryError =
    step === 2 &&
    form.categoryId === OTHER_CATEGORY_ID &&
    Boolean(error) &&
    customCategoryValidationError !== null;
  /** Updates location form. */
  const updateLocationForm = (
    key:
      | 'latitude'
      | 'longitude'
      | 'address'
      | 'locationDetail'
      | 'locationConfirmed'
      | 'geocodeStatus',
    value: number | string | boolean,
  ) => updateForm(key, value as never);

  useEffect(() => {
    if (form.categoryId === OTHER_CATEGORY_ID)
      customCategoryInputRef.current?.focus();
  }, [form.categoryId]);

  /** Selects category. */
  const selectCategory = (categoryId: string) => {
    updateForm('categoryId', categoryId);
    updateForm('customCategory', '');
  };

  /** Selects files. */
  async function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = [...(event.target.files ?? [])]
      .filter(
        (file) =>
          [
            'image/jpeg',
            'image/png',
            'image/webp',
          ].includes(file.type) &&
          file.size <= 5 * 1024 * 1024,
      )
      .slice(0, 5);
    updateForm('files', files);
    updateForm('mediaIds', []);
    if (files.length === 0) {
      setError(labels.photosHelp);
      input.value = '';
      return;
    }
    setUploadingPhotos(true);
    try {
      const uploaded = await Promise.all(
        files.map(uploadPublicMedia),
      );
      updateForm(
        'mediaIds',
        uploaded.map((media) => media.mediaId),
      );
    } catch (uploadError) {
      updateForm('mediaIds', []);
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : 'Foto tidak dapat diunggah.',
      );
    } finally {
      setUploadingPhotos(false);
      input.value = '';
    }
  }

  /** Removes photo. */
  function removePhoto(index: number) {
    updateForm(
      'files',
      form.files.filter((
        _file,
        fileIndex,
      ) => fileIndex !== index),
    );
    updateForm(
      'mediaIds',
      form.mediaIds.filter(
        (_mediaId, mediaIndex) => mediaIndex !== index,
      ),
    );
    setError(null);
  }

  const stepLabels = [
    labels.personal,
    labels.category,
    labels.photos,
    labels.location,
    labels.description,
    labels.review,
  ];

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
          <span>
            {language === 'id' ? 'Langkah' : 'Step'} {step}{' '}
            {language === 'id' ? 'dari' : 'of'}
            {' 6'}
          </span>
          {themeToggle}
        </div>
      </header>
      <main className="flow-main container">
        <div className="section-heading">
          <p className="eyebrow">{labels.report}</p>
          <h1>{stepLabels[step - 1]}</h1>
          <p>{labels.instruction}</p>
        </div>
        <div
          className="flow-progress"
          aria-label={`${step} ${language === 'id'
            ? 'dari'
            : 'of'} 6`}
        >
          {stepLabels.map((label, index) => (
            <span
              className={index + 1 <= step ? 'is-active' : ''}
              key={label}
            >
              {index + 1}. {label}
            </span>
          ))}
        </div>
        <form
          className="public-form"
          onSubmit={(event) => {
            if (step !== 6) {
              event.preventDefault();
              nextStep();
              return;
            }
            submit(event);
          }}
        >
          <AnimatePresence
            mode="wait"
            initial={false}
          >
            <motion.div
              className="report-step-panel"
              key={step}
              initial={{
                opacity: 0,
                x: reduceMotion ? 0 : 22,
              }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduceMotion ? 0 : -14 }}
              transition={{
                duration: reduceMotion ? 0 : 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {step === 1 && (
                <fieldset>
                  <legend>{labels.personal}</legend>
                  <div className="form-grid">
                    <label className="form-field">
                      <span>{labels.fullName}</span>
                      <input
                        value={form.fullName}
                        onChange={(event) =>
                          updateForm('fullName', event.target.value)
                        }
                        autoComplete="name"
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>{labels.phone}</span>
                      <input
                        value={form.phone}
                        onChange={(event) =>
                          updateForm('phone', event.target.value)
                        }
                        inputMode="tel"
                        autoComplete="tel"
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>{labels.email}</span>
                      <input
                        value={form.email}
                        onChange={(event) =>
                          updateForm('email', event.target.value)
                        }
                        type="email"
                        autoComplete="email"
                        required
                      />
                    </label>
                  </div>
                  <label className="consent-field">
                    <input
                      checked={form.consent}
                      onChange={(event) =>
                        updateForm('consent', event.target.checked)
                      }
                      type="checkbox"
                    />{' '}
                    {labels.consent}
                  </label>
                </fieldset>
              )}
              {step === 2 && (
                <fieldset>
                  <legend>{labels.category}</legend>
                  <p className="form-help">{labels.chooseCategory}</p>
                  {!catalog && (
                    <p role="status">
                      {catalogError
                        ? (
                          "Kategori tidak dapat dimuat. Muat ulang " +
                          "halaman untuk mencoba lagi."
                        )
                        : 'Memuat kategori layanan...'}
                    </p>
                  )}
                  {catalog?.pilot && (
                    <p className="form-help">
                      Wilayah uji coba: {catalog.pilot.name}
                    </p>
                  )}
                  <div className="category-choice-grid">
                    {availableCategories.map((
                      option,
                      index,
                    ) => {
                      const label =
                        language === 'id'
                          ? option.labelId
                          : option.labelEn;
                      return (
                        <label
                          className={`category-choice${
                            form.categoryId === option.id
                              ? ' is-selected'
                              : ''
                          }`}
                          key={option.id}
                        >
                          <input
                            type="radio"
                            name="category"
                            value={option.id}
                            checked={form.categoryId === option.id}
                            onChange={() => selectCategory(option.id)}
                          />
                          {option.image ? (
                            <span className="category-choice__media">
                              <img
                                src={`/assets/categories/${option.image}`}
                                alt=""
                                loading={index < 3 ? 'eager' : 'lazy'}
                                decoding="async"
                              />
                            </span>
                          ) : (
                            <span className="category-choice__other">
                              <strong>{label}</strong>
                            </span>
                          )}
                          {option.image && <strong>{label}</strong>}
                        </label>
                      );
                    })}
                  </div>
                  {form.categoryId === OTHER_CATEGORY_ID && (
                    <div className="custom-category-panel">
                      <h3>{labels.otherCategory}</h3>
                      <label className="form-field">
                        <span>{labels.customCategoryLabel}</span>
                        <input
                          ref={customCategoryInputRef}
                          value={form.customCategory}
                          onChange={(event) =>
                            updateForm(
                              'customCategory',
                              event.target.value,
                            )
                          }
                          placeholder={labels.customCategoryPlaceholder}
                          minLength={3}
                          maxLength={80}
                          autoComplete="off"
                          required
                          aria-describedby="custom-category-help"
                          aria-invalid={showInlineCategoryError}
                        />
                      </label>
                      <p
                        id="custom-category-help"
                        className="form-help"
                      >
                        {labels.customCategoryHelp}
                      </p>
                      {showInlineCategoryError && (
                        <p
                          className="custom-category-error"
                          role="alert"
                        >
                          {error}
                        </p>
                      )}
                    </div>
                  )}
                </fieldset>
              )}
              {step === 3 && (
                <fieldset>
                  <legend>{labels.photos}</legend>
                  <p className="form-help">{labels.photosHelp}</p>
                  <label className="upload-field">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={selectFiles}
                    />
                    <span>{labels.choosePhotos}</span>
                  </label>
                  {uploadingPhotos && (
                    <p
                      className="form-help"
                      role="status"
                    >
                      {language === 'id'
                        ? 'Mengunggah foto...'
                        : 'Uploading photos...'}
                    </p>
                  )}
                  <DraftPhotoGallery
                    files={form.files}
                    language={language}
                    onRemove={removePhoto}
                  />
                </fieldset>
              )}
              {step === 4 && (
                <LocationStep
                  form={form}
                  updateForm={updateLocationForm}
                  language={language}
                  onNext={nextStep}
                  onBack={previousStep}
                />
              )}
              {step === 5 && (
                <fieldset>
                  <legend>{labels.description}</legend>
                  <p className="form-help">{labels.descriptionHelp}</p>
                  <label className="form-field">
                    <span>{labels.locationDetail}</span>
                    <input
                      value={form.locationDetail}
                      onChange={(event) =>
                        updateForm(
                          'locationDetail',
                          event.target.value,
                        )
                      }
                      placeholder={labels.locationDetailPlaceholder}
                      minLength={5}
                      maxLength={500}
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>{labels.damage}</span>
                    <textarea
                      value={form.description}
                      onChange={(event) =>
                        updateForm('description', event.target.value)
                      }
                      minLength={10}
                      maxLength={500}
                      rows={7}
                      required
                    />
                  </label>
                </fieldset>
              )}
              {step === 6 && (
                <fieldset>
                  <legend>{labels.review}</legend>
                  <div className="review-list">
                    <div>
                      <strong>{labels.fullName}</strong>
                      <span>
                        {form.fullName} | {form.phone} | {form.email}
                      </span>
                    </div>
                    <div>
                      <strong>{labels.category}</strong>
                      <span>{categoryLabel}</span>
                    </div>
                    <div>
                      <strong>{labels.photos}</strong>
                      <span>
                        {form.files.length} {language === 'id'
                          ? 'foto'
                          : 'photos'}
                      </span>
                      <DraftPhotoGallery
                        files={form.files}
                        language={language}
                        onRemove={removePhoto}
                      />
                    </div>
                    <div>
                      <strong>{labels.location}</strong>
                      <span>
                        {form.latitude.toFixed(6)}{', '}
                        {form.longitude.toFixed(6)}{' | '}
                        {form.address}
                        {' | '}
                        {form.locationDetail}
                      </span>
                    </div>
                    <div>
                      <strong>{labels.description}</strong>
                      <span>{form.description}</span>
                    </div>
                  </div>
                </fieldset>
              )}
            </motion.div>
          </AnimatePresence>
          {error && !showInlineCategoryError && (
            <p
              className="flow-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {step !== 4 && (
            <div className="flow-actions">
              {step > 1 && (
                <button
                  className="button button-outline"
                  type="button"
                  onClick={previousStep}
                >
                  {labels.back}
                </button>
              )}
              {step < 6 ? (
                <button
                  key="next-step"
                  className="button button-primary"
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    nextStep();
                  }}
                >
                  {labels.next}
                </button>
              ) : (
                <button
                  key="submit-report"
                  className="button button-primary"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? labels.sending : labels.send}
                </button>
              )}
            </div>
          )}
        </form>
      </main>
    </section>
  );
}

/** Renders draft photo gallery for report page. */
function DraftPhotoGallery({
  files,
  language,
  onRemove,
}: Readonly<{
  files: File[];
  language: 'id' | 'en';
  onRemove?: (index: number) => void;
}>) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const previews = useMemo(
    () => files.map(
      (file) => ({ file, url: URL.createObjectURL(file) }),
    ),
    [files],
  );

  useEffect(
    () => () => previews.forEach(
      (preview) => URL.revokeObjectURL(preview.url),
    ),
    [previews],
  );
  useEffect(() => {
    if (
      openIndex !== null && openIndex >= previews.length
    ) setOpenIndex(null);
  }, [openIndex, previews.length]);
  useEffect(() => {
    if (openIndex === null) return undefined;
    /** Closes on escape. */
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenIndex(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener(
      'keydown',
      closeOnEscape,
    );
  }, [openIndex]);

  if (previews.length === 0) return null;
  const openPreview = openIndex === null ? null : previews[openIndex];
  return (
    <>
      <div
        className="draft-photo-grid"
        aria-label={
          language === 'id'
            ? 'Preview foto laporan'
            : 'Report photo preview'
        }
      >
        {previews.map((preview, index) => (
          <article
            className="draft-photo-card"
            key={`${preview.file.name}-${preview.file.lastModified}-${index}`}
          >
            <button
              className="draft-photo-open"
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={`${language === 'id'
                ? 'Lihat foto'
                : 'Inspect photo'} ${index + 1}`}
            >
              <img
                src={preview.url}
                alt={preview.file.name}
              />
              <span>{index + 1}</span>
            </button>
            {onRemove && (
              <button
                className="draft-photo-remove"
                type="button"
                onClick={() => onRemove(index)}
                aria-label={`${
                  language === 'id' ? 'Hapus foto' : 'Remove photo'
                } ${index + 1}`}
              >
                ×
              </button>
            )}
          </article>
        ))}
      </div>
      {openPreview && (
        <div
          className="draft-photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={
            language === 'id'
              ? 'Inspect foto laporan'
              : 'Inspect report photo'
          }
          onClick={(event) => {
            if (
              event.target === event.currentTarget
            ) setOpenIndex(null);
          }}
        >
          <button
            className="draft-photo-lightbox-close"
            type="button"
            onClick={() => setOpenIndex(null)}
            aria-label={
              language === 'id'
                ? 'Tutup preview foto'
                : 'Close photo preview'
            }
          >
            ×
          </button>
          <img
            src={openPreview.url}
            alt={openPreview.file.name}
          />
          <p>{openPreview.file.name}</p>
        </div>
      )}
    </>
  );
}
