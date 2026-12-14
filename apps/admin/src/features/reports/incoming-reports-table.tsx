import { ReportQueue } from '../../components/report-queue';
import { useQuery } from '@tanstack/react-query';
import { getAdminSession } from '../../lib/api-client';
/** Renders incoming reports table for the application. */
export function IncomingReportsTable() {
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  if (!session.data) return null;
  return <ReportQueue
    initialFilter={session.data.role === 'ADMIN' ? 'incoming' : 'all'}
  />;
}
