import {
  ScopedReportTable,
} from '../../../components/prototype-ui';

/** Renders the overdue reports page. */
export default function OverdueReportsPage() {
  return (
    <div className="admin-report-view">
      <div className="admin-page-heading">
        <div>
          <h1>Laporan terlambat</h1>
          <p>Laporan yang melewati target penyelesaian.</p>
        </div>
      </div>
      <ScopedReportTable
        initialFilter="overdue"
        showUpdated
      />
    </div>
  );
}
