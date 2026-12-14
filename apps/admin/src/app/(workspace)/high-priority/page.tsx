import {
  ScopedReportTable,
} from '../../../components/prototype-ui';

/** Renders the high priority page. */
export default function HighPriorityPage() {
  return (
    <div className="admin-report-view">
      <div className="admin-page-heading">
        <div>
          <h1>Prioritas tinggi</h1>
          <p>Laporan yang perlu perhatian lebih cepat.</p>
        </div>
      </div>
      <ScopedReportTable
        focus="high-priority"
        showUpdated
      />
    </div>
  );
}
