import { useQuery } from '@tanstack/react-query';
import { getPerformance } from '../../../lib/api-client';
/** Renders the performance page. */
export default function PerformancePage() {
  const query = useQuery(
    {
      queryKey: ['performance'],
      queryFn: getPerformance,
      retry: false,
    },
  );
  if (query.isPending) return <p>Memuat kinerja petugas...</p>;
  if (query.isError)
    return (
      <p
        role="alert"
        className="admin-error"
      >
        {query.error.message}
      </p>
    );
  return (
    <div>
      <div className="admin-page-heading">
        <div>
          <h1>Kinerja petugas</h1>
          <p>
            {"Seluruh periode, sesuai scope Anda. Diperbarui "}
            {new Date(
              query.data.generatedAt,
            ).toLocaleString('id-ID')}.
          </p>
        </div>
      </div>
      <p>
        SLA dihitung dari laporan selesai yang mempunyai target dan waktu
        penyelesaian. Tanda —
        berarti belum ada sampel.
      </p>
      <section className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Petugas</th>
              <th>Ditugaskan</th>
              <th>Aktif</th>
              <th>Selesai</th>
              <th>Terlambat</th>
              <th>SLA tepat waktu</th>
            </tr>
          </thead>
          <tbody>
            {query.data.items.map((item) => (
              <tr key={item.officerId}>
                <td>{item.officerId}</td>
                <td>{item.assigned}</td>
                <td>{item.active}</td>
                <td>{item.completed}</td>
                <td>{item.overdue}</td>
                <td>{item.onTimePercent === null
                  ? '—'
                  : `${item.onTimePercent}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!query.data.items.length && (
          <p
            className="admin-empty"
          >Belum ada penugasan dalam scope Anda.</p>
        )}
      </section>
    </div>
  );
}
