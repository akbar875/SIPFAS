import {
  IncomingReportsTable,
} from '../../../../features/reports/incoming-reports-table';

/** Renders the incoming reports page. */
export default function IncomingReportsPage() {
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Laporan layanan</h1>
          <p>
            Antrean laporan sesuai ruang kerja Anda. Gunakan filter untuk
            melihat laporan masuk,
            aktif, atau selesai.
          </p>
        </div>
      </div>
      <IncomingReportsTable />
    </>
  );
}
