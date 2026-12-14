import {
  describe,
  expect,
  it,
} from 'vitest';
import ExcelJS from 'exceljs';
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
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await blob.arrayBuffer());
      const sheet = workbook.getWorksheet('Rekap laporan')!;
      expect(sheet.getCell('B2').value).toBe(
        '2026-11-01 sampai 2026-11-16',
      );
      expect(sheet.getCell('B3').value).toBe(5);
      expect(sheet.getCell('A8').value).toBe(
        data.categories[0]!.categoryId,
      );
      expect(sheet.getCell('A8').type).toBe(
        ExcelJS.ValueType.String,
      );
      expect(sheet.getCell('B8').value).toBe(5);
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
