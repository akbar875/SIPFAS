import {
  describe,
  expect,
  it,
} from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import {
  createRecapExport,
} from '../src/features/dashboard/recap-export';
import type { AdminRecapDto } from '@sipfas/shared-types';

const data: AdminRecapDto = {
  totalReports: 5,
  completedReports: 2,
  overdueReports: 1,
  averageResponseDays: 0.5,
  categories: [{
    categoryId: '=HYPERLINK("https://example.com")',
    count: 5,
  }],
};
const period = { from: '2026-11-01', to: '2026-11-16' };
describe('recap document exports', () => {
  it(
    'writes a genuine XLSX with numeric metrics, active dates and ' +
      'text-only category values',
    async () => {
      const blob = await createRecapExport(data, period, 'xlsx');
      const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
      const workbook = strFromU8(entries['xl/workbook.xml']!);
      const sheet = strFromU8(entries['xl/worksheets/sheet1.xml']!);
      const strings = strFromU8(entries['xl/sharedStrings.xml']!);
      const entriesByIndex = [...strings.matchAll(/<si><t>(.*?)<\/t><\/si>/g)];
      const dateCell = /<c r="B2"[^>]*t="s"><v>(\d+)<\/v><\/c>/.exec(sheet);
      const categoryCell = /<c r="A8"[^>]*t="s"><v>(\d+)<\/v><\/c>/.exec(sheet);
      expect(workbook).toContain('name="Rekap laporan"');
      expect(entriesByIndex[Number(dateCell?.[1])]?.[1])
        .toBe('2026-11-01 sampai 2026-11-16');
      expect(entriesByIndex[Number(categoryCell?.[1])]?.[1])
        .toBe(data.categories[0]!.categoryId);
      expect(sheet).toMatch(/<c r="B3" s="\d+"><v>5<\/v><\/c>/);
      expect(sheet).toMatch(/<c r="B8" s="\d+"><v>5<\/v><\/c>/);
      expect(sheet).not.toMatch(/<f[\s>]/);
    },
  );

  it(
    'writes a multi-page PDF with period and page numbers for long ' +
      'category lists',
    async () => {
      const blob = await createRecapExport(
        {
          ...data,
          categories: Array.from({
            length: 70,
          }, (_, index) => ({
            categoryId: `kategori-${index}`,
            count: 1,
          })),
        },
        period,
        'pdf',
      );
      const content = await blob.text();
      expect(content.startsWith('%PDF-')).toBe(true);
      expect(content).toContain('2026-11-01 sampai 2026-11-16');
      expect(content).toContain('Halaman 1 / 4');
      expect(content).toContain('/Count 4');
    },
  );
});
