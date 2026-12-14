export const OTHER_CATEGORY_ID = '__OTHER__' as const;

export type ReportCategoryKind = 'PREDEFINED' | 'OTHER';

export interface ReportCategoryOption {
  readonly id: string;
  readonly labelId: string;
  readonly labelEn: string;
  readonly image: string | null;
  readonly kind: ReportCategoryKind;
}

export const reportCategoryOptions = [
  {
    id: 'jalan-berlubang',
    labelId: 'Jalan berlubang',
    labelEn: 'Pothole',
    image: 'category-pothole.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'jalan-rusak-retak',
    labelId: 'Jalan rusak atau retak',
    labelEn: 'Damaged or cracked road',
    image: 'category-road-damage.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'trotoar-rusak',
    labelId: 'Trotoar rusak',
    labelEn: 'Damaged sidewalk',
    image: 'category-sidewalk-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'drainase-tersumbat',
    labelId: 'Drainase tersumbat',
    labelEn: 'Blocked drainage',
    image: 'category-drainage-blocked.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'drainase-rusak-terbuka',
    labelId: 'Drainase rusak atau terbuka',
    labelEn: 'Damaged or open drainage',
    image: 'category-drainage-open-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'jembatan',
    labelId: 'Jembatan rusak',
    labelEn: 'Damaged bridge',
    image: 'category-bridge-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'lampu-jalan',
    labelId: 'Lampu jalan rusak',
    labelEn: 'Damaged streetlight',
    image: 'category-streetlight-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'lampu-lalu-lintas',
    labelId: 'Lampu lalu lintas rusak',
    labelEn: 'Damaged traffic light',
    image: 'category-traffic-light-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'rambu-halte',
    labelId: 'Rambu dan halte rusak',
    labelEn: 'Damaged signs and bus stop',
    image: 'category-signs-bus-stop-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'marka-zebra-cross',
    labelId: 'Marka jalan dan zebra cross rusak',
    labelEn: 'Damaged road markings and crossing',
    image: 'category-road-marking-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'pagar-pengaman-jalan',
    labelId: 'Pagar atau pengaman jalan rusak',
    labelEn: 'Damaged road safety barrier',
    image: 'category-road-barrier-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'taman-kota',
    labelId: 'Fasilitas taman kota rusak',
    labelEn: 'Damaged city park facilities',
    image: 'category-city-park-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'fasilitas-bermain',
    labelId: 'Fasilitas bermain rusak',
    labelEn: 'Damaged playground facilities',
    image: 'category-playground-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'tempat-sampah-umum',
    labelId: 'Tempat sampah umum rusak',
    labelEn: 'Damaged public waste bin',
    image: 'category-public-bin-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'toilet-umum',
    labelId: 'Toilet umum rusak',
    labelEn: 'Damaged public toilet',
    image: 'category-public-toilet-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'fasilitas-difabel',
    labelId: 'Fasilitas difabel rusak',
    labelEn: 'Damaged accessibility facilities',
    image: 'category-accessibility-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'fasilitas-parkir-umum',
    labelId: 'Fasilitas parkir umum rusak',
    labelEn: 'Damaged public parking facilities',
    image: 'category-public-parking-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: 'pohon-ruang-hijau',
    labelId: 'Pohon atau ruang hijau bermasalah',
    labelEn: 'Problematic tree or green space',
    image: 'category-green-space-damaged.png',
    kind: 'PREDEFINED',
  },
  {
    id: OTHER_CATEGORY_ID,
    labelId: 'Lainnya...',
    labelEn: 'Other...',
    image: null,
    kind: 'OTHER',
  },
] as const satisfies readonly ReportCategoryOption[];

export type CustomCategoryValidationError =
  | 'EMPTY'
  | 'CONTROL_CHARACTER'
  | 'TOO_SHORT'
  | 'TOO_LONG';

const controlCharacterPattern = /\p{Cc}/u;

/** Returns report category option. */
export function getReportCategoryOption(
  categoryId: string,
): ReportCategoryOption | undefined {
  return reportCategoryOptions.find(
    (option) => option.id === categoryId,
  );
}

/** Normalizes custom category. */
export function normalizeCustomCategory(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Returns custom category validation error. */
export function getCustomCategoryValidationError(
  value: string,
): CustomCategoryValidationError | null {
  if (controlCharacterPattern.test(value))
    return 'CONTROL_CHARACTER';
  const normalized = normalizeCustomCategory(value);
  if (!normalized) return 'EMPTY';
  if (normalized.length < 3) return 'TOO_SHORT';
  if (normalized.length > 80) return 'TOO_LONG';
  return null;
}

/** Returns custom category validation message. */
export function getCustomCategoryValidationMessage(
  error: CustomCategoryValidationError,
  language: 'id' | 'en',
): string {
  const messages = {
    id: {
      EMPTY: 'Tuliskan kategori fasilitas terlebih dahulu.',
      CONTROL_CHARACTER: 'Gunakan satu baris tanpa karakter kontrol.',
      TOO_SHORT: 'Kategori harus berisi minimal 3 karakter.',
      TOO_LONG: 'Kategori maksimal 80 karakter.',
    },
    en: {
      EMPTY: 'Enter the facility category first.',
      CONTROL_CHARACTER: 'Use one line without control characters.',
      TOO_SHORT: 'Category must contain at least 3 characters.',
      TOO_LONG: 'Category can be up to 80 characters.',
    },
  } as const;
  return messages[language][error];
}

/** Resolves submitted category ID. */
export function resolveSubmittedCategoryId(
  selectedCategoryId: string,
  customCategory: string,
): string {
  if (
    selectedCategoryId !== OTHER_CATEGORY_ID
  ) return selectedCategoryId;
  return normalizeCustomCategory(customCategory);
}

/** Formats get report category for display. */
export function getReportCategoryLabel(
  categoryId: string,
  language: 'id' | 'en',
  customCategory = '',
): string {
  const option = getReportCategoryOption(categoryId);
  if (option) {
    if (option.kind === 'OTHER') {
      const normalizedCustomCategory = normalizeCustomCategory(
        customCategory,
      );
      if (normalizedCustomCategory)
        return normalizedCustomCategory;
    }
    return language === 'id' ? option.labelId : option.labelEn;
  }
  return categoryId;
}
