import {
  ReportDetail,
} from '../../../../features/reports/report-detail';

/** Renders the admin report detail page. */
export default async function AdminReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  return (
    <>
      <div className="admin-heading">
        <div>
          <h1>Detail laporan</h1>
          <p className="admin-muted">
            Data operasional dan data pelapor sesuai permission Admin.
          </p>
        </div>
      </div>
      <ReportDetail reportId={reportId} />
    </>
  );
}
