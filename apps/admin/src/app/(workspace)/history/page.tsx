import {
  ScopedReportTable,
} from '../../../components/prototype-ui';

/** Renders the history page. */
export default function HistoryPage() {
  return (
    <div className="admin-report-view">
      <div className="admin-page-heading">
        <div>
          <h1>Riwayat tugas</h1>
          <p>Pekerjaan yang sudah dikirim atau selesai.</p>
        </div>
      </div>
      <ScopedReportTable focus="history" />
    </div>
  );
}
