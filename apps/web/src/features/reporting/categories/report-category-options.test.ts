import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  landingFeaturedCategoryIds,
  landingFeaturedCategories,
} from '../../landing/featured-categories';
import {
  getCustomCategoryValidationError,
  getReportCategoryLabel,
  normalizeCustomCategory,
  OTHER_CATEGORY_ID,
  reportCategoryOptions,
  resolveSubmittedCategoryId,
} from './report-category-options';

const categoryAssetsDirectory = fileURLToPath(
  new URL('../../../../public/assets/categories/', import.meta.url),
);

describe('report category contract', () => {
  it(
    'contains exactly 18 photo options and one image-less Other option',
    () => {
      expect(reportCategoryOptions).toHaveLength(19);
      expect(
        reportCategoryOptions.filter(
          (option) => option.image !== null,
        ),
      ).toHaveLength(18);
      expect(
        reportCategoryOptions.filter(
          (option) => option.image === null,
        ),
      ).toHaveLength(1);
      expect(reportCategoryOptions.at(-1)).toMatchObject({
        id: OTHER_CATEGORY_ID,
        labelId: 'Lainnya...',
        image: null,
        kind: 'OTHER',
      });
    },
  );

  it('keeps stable IDs and local asset files unique and present', () => {
    const ids = reportCategoryOptions.map((option) => option.id);
    const imageNames = reportCategoryOptions.flatMap(
      (option) => option.image ?? [],
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(imageNames).size).toBe(imageNames.length);
    for (const imageName of imageNames)
      expect(
        existsSync(resolve(categoryAssetsDirectory, imageName)),
      ).toBe(true);
  });

  it('keeps the exact six landing IDs and order', () => {
    expect(landingFeaturedCategoryIds).toEqual([
      'jalan-berlubang',
      'drainase-tersumbat',
      'lampu-jalan',
      'taman-kota',
      'rambu-halte',
      'jembatan',
    ]);
    expect(landingFeaturedCategories).toHaveLength(6);
    expect(
      landingFeaturedCategories.every(
        (option) => option.kind === 'PREDEFINED' &&
          option.image !== null,
      ),
    ).toBe(true);
  });
});

describe('manual category behavior', () => {
  it(
    'normalizes whitespace only at resolution time and never submits ' +
      'the Other sentinel',
    () => {
      expect(
        normalizeCustomCategory('  Keran    air umum rusak  '),
      ).toBe(
        'Keran air umum rusak',
      );
      expect(
        resolveSubmittedCategoryId('lampu-jalan', ''),
      ).toBe('lampu-jalan');
      expect(
        resolveSubmittedCategoryId(
          OTHER_CATEGORY_ID,
          '  Keran    air umum rusak  ',
        ),
      ).toBe('Keran air umum rusak');
    },
  );

  it('validates the manual category boundaries', () => {
    expect(getCustomCategoryValidationError('')).toBe('EMPTY');
    expect(getCustomCategoryValidationError('ab')).toBe('TOO_SHORT');
    expect(
      getCustomCategoryValidationError('a'.repeat(81)),
    ).toBe('TOO_LONG');
    expect(getCustomCategoryValidationError('baris\nbaru')).toBe(
      'CONTROL_CHARACTER',
    );
    expect(
      getCustomCategoryValidationError('Keran air umum rusak'),
    ).toBeNull();
  });

  it('resolves predefined labels and manual text for review/tracking', () => {
    expect(getReportCategoryLabel('jalan-rusak-retak', 'id')).toBe(
      'Jalan rusak atau retak',
    );
    expect(
      getReportCategoryLabel(
        OTHER_CATEGORY_ID,
        'id',
        'Keran air umum rusak',
      ),
    ).toBe('Keran air umum rusak');
    expect(getReportCategoryLabel('unknown-category', 'id')).toBe(
      'unknown-category',
    );
  });
});
