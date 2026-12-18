import type { AdminRecapDto } from '@sipfas/shared-types';

export type RecapPeriod = { from: string; to: string };
export type RecapExportFormat = 'pdf' | 'xlsx';
/** Maps the recap data to the rows written to the export. */
export function recapRows(
  data: AdminRecapDto,
  period: RecapPeriod,
): Array<[string, string | number]> {
  return [
    [
      'Periode pengajuan (WIB)',
      `${period.from || 'Awal data'} sampai ${period.to || 'Akhir data'}`,
    ],
    ['Total laporan', data.totalReports],
    ['Selesai', data.completedReports],
    ['Terlambat', data.overdueReports],
    ['Rata-rata respons (hari)', data.averageResponseDays],
    ['Kategori', 'Jumlah'],
    ...data.categories.map((item): [string, number] => [
      item.categoryId.replaceAll('-', ' '),
      item.count,
    ]),
  ];
}

/** Creates recap export. */
export async function createRecapExport(
  data: AdminRecapDto,
  period: RecapPeriod,
  format: RecapExportFormat,
): Promise<Blob> {
  const rows = recapRows(data, period);
  if (format === 'xlsx') {
    const { default: writeExcelFile } = await import('write-excel-file/browser');
    const { meta } = await import('write-excel-file/features');
    const header = {
      fontWeight: 'bold',
      textColor: '#ffffff',
      backgroundColor: '#123f70',
    } as const;
    const title = { value: 'SIPFAS - Rekap laporan', span: 2, ...header };
    const cells = rows.map((row, index) => row.map((value) => ({
      value,
      alignVertical: 'top' as const,
      wrap: true,
      ...(index === 5 ? header : {}),
    })));
    return writeExcelFile(
      [[title], ...cells],
      {
        sheet: 'Rekap laporan',
        columns: [{ width: 52 }, { width: 44 }],
        stickyRowsCount: 1,
      },
      { features: [meta({ creator: 'SIPFAS' })] },
    ).toBlob();
  }
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setProperties(
    { title: 'SIPFAS - Rekap laporan', author: 'SIPFAS' },
  );
  let y = 30;
  /** Builds the heading shown in the exported recap. */
  const heading = () => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text(
      'SIPFAS - Rekap laporan',
      16,
      20,
    );
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
  };
  heading();
  for (const [label, value] of rows) {
    const left = pdf.splitTextToSize(label, 105) as string[];
    const right = pdf.splitTextToSize(String(value), 60) as string[];
    const height = Math.max(left.length, right.length) * 5 + 5;
    if (y + height > 275) {
      pdf.addPage();
      heading();
      y = 30;
    }
    pdf.text(left, 16, y);
    pdf.text(right, 130, y);
    y += height;
  }
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);
    pdf.setFontSize(9);
    pdf.text(
      `Halaman ${page} / ${pdf.getNumberOfPages()} | Tanggal pengajuan WIB`,
      16,
      287,
    );
  }
  return pdf.output('blob');
}

/** Downloads recap. */
export function downloadRecap(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
