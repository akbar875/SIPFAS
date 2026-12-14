import {
  ScopedReportTable,
} from '../../../components/prototype-ui';

/** Renders the verification page. */
export default function VerificationPage() {
  return (
    <div className="admin-report-view">
      <div className="admin-page-heading">
        <div>
          <h1>Verifikasi hasil</h1>
          <p>Hasil pekerjaan yang menunggu pemeriksaan.</p>
        </div>
      </div>
      <ScopedReportTable
        focus="verification"
        showUpdated
      />
    </div>
  );
}
