import {
  getReportCategoryOption,
  reportCategoryOptions,
  type ReportCategoryOption,
} from '../reporting/categories/report-category-options';

export const landingFeaturedCategoryIds = [
  'jalan-berlubang',
  'drainase-tersumbat',
  'lampu-jalan',
  'taman-kota',
  'rambu-halte',
  'jembatan',
] as const;

/** Returns featured category. */
function getFeaturedCategory(categoryId: string): ReportCategoryOption {
  const option = getReportCategoryOption(categoryId);
  if (
    !option || option.kind !== 'PREDEFINED' || option.image === null
  ) {
    throw new Error(`Invalid landing category: ${categoryId}`);
  }
  return option;
}

export const landingFeaturedCategories = landingFeaturedCategoryIds.map(
  getFeaturedCategory,
);

if (
  landingFeaturedCategories.length !== 6 ||
    reportCategoryOptions.length !== 19
) {
  throw new Error(
    'Landing and report category counts do not match the category contract.',
  );
}
