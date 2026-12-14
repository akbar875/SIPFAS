import {
  ScopedReportTable,
} from '../../../components/prototype-ui';
import { useQuery } from '@tanstack/react-query';
import { getAdminSession } from '../../../lib/api-client';

/** Renders the assignments page. */
export default function AssignmentsPage() {
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const officer = session.data?.role === 'OFFICER';
  return (
    <div className="admin-report-view">
      <div className="admin-page-heading">
        <div>
          <h1>{officer ? 'Tugas saya' : 'Penugasan laporan'}</h1>
          <p>
            {officer
              ? 'Daftar pekerjaan berdasarkan tanggung jawab akun Anda.'
              : 'Daftar laporan dan penugasan dalam ruang lingkup Anda.'}
          </p>
        </div>
      </div>
      <ScopedReportTable />
    </div>
  );
}
