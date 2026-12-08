import { ScopedReportTable } from '../../../components/prototype-ui';

export default function EscalationsPage() {
  return <div className="admin-report-view"><div className="admin-page-heading"><div><h1>Perlu eskalasi</h1><p>Laporan yang membutuhkan keputusan Supervisor.</p></div></div><ScopedReportTable focus="escalation" showUpdated /></div>;
}
