import { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getSecurity,
  saveSecurity,
  getSecuritySessions,
  revokeSecuritySessions,
  type SecurityEntry,
} from '../../../lib/api-client';
/** Resolves initial entry for page. */
const initialEntry = (): Omit<SecurityEntry, 'updatedAt'> => ({
  id: crypto.randomUUID(),
  kind: 'FINDING',
  title: '',
  severity: 'MEDIUM',
  status: 'OPEN',
  owner: '',
  evidence: '',
  expiresAt: null,
});
/** Renders the security page. */
export default function SecurityPage() {
  const client = useQueryClient();
  const query = useQuery(
    {
      queryKey: ['security'],
      queryFn: getSecurity,
      retry: false,
    },
  );
  const [
    draft,
    setDraft,
  ] = useState<ReturnType<typeof initialEntry> | null>(null);
  const [editVersion, setEditVersion] = useState(0);
  /** Edits page data for the caller. */
  function edit(entry: ReturnType<typeof initialEntry> | null) {
    setEditVersion(query.data?.version ?? 0);
    setDraft(entry);
  }
  const mutation = useMutation({
    /** Resolves mutation fn for page. */
    mutationFn: () => saveSecurity(draft!, editVersion),
    /** Handles success in page. */
    onSuccess: async () => {
      setDraft(null);
      await client.invalidateQueries({
        queryKey: ['security'],
      });
    },
  });
  if (query.isPending) return <p>Memuat keamanan dan rilis...</p>;
  if (query.isError)
    return (
      <p
        className="admin-error"
        role="alert"
      >
        {query.error.message}
      </p>
    );
  const data = query.data;
  return (
    <div>
      <div className="admin-page-heading">
        <div>
          <h1>Keamanan dan rilis</h1>
          <p>
            Register temuan, insiden, dan bukti pengujian. Bukti harus
            diperbarui untuk setiap
            kandidat rilis.
          </p>
        </div>
        {data.canManage && (
          <button
            className="admin-button admin-button-primary"
            onClick={() => edit(initialEntry())}
          >
            Catat temuan atau insiden
          </button>
        )}
      </div>
      <section className="admin-card">
        <h2>{data.releaseReady
          ? 'Bukti gate tersedia'
          : 'Rilis belum memenuhi gate'}</h2>
        <p>
          Environment: {data.runtime.environment}{" · Database: "}
          {data.runtime.database
            ? 'tersambung'
            : 'belum siap'}{" · Media: "}
          {data.runtime.storage ? 'tersambung' : 'belum siap'}
        </p>
        <p>
          Register diisi pengelola berdasarkan hasil pemeriksaan; status ini
          bukan sertifikasi
          keamanan otomatis.
        </p>
        <div className="admin-security-lines">
          {data.gates.map((gate) => (
            <div key={gate.id}>
              <strong>{gate.id}</strong>
              <span>
                {gate.passed
                  ? 'Bukti berlaku'
                  : 'Bukti belum tersedia atau kedaluwarsa'}
              </span>
              {data.canManage && (
                <button
                  className="admin-link-button"
                  onClick={() =>
                    edit(
                      data.value.entries.find(
                        (entry) => entry.id === gate.id,
                      ) ?? {
                        ...initialEntry(),
                        id: gate.id,
                        kind: 'GATE',
                        title: gate.id,
                      },
                    )
                  }
                >
                  Perbarui bukti
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Jenis</th>
              <th>Temuan / insiden / gate</th>
              <th>Severity</th>
              <th>Status</th>
              <th>Penanggung jawab</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.value.entries.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.kind}</td>
                <td>
                  {entry.title}
                  <small> {entry.id}</small>
                </td>
                <td>{entry.severity}</td>
                <td>{entry.status}</td>
                <td>{entry.owner}</td>
                <td>
                  {data.canManage && (
                    <button
                      className="admin-link-button"
                      onClick={() => edit(entry)}
                    >
                      Ubah
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.value.entries.length && (
          <p
            className="admin-empty"
          >Belum ada register. Hasil pemeriksaan belum dinilai.</p>
        )}
      </section>
      {data.canManage && <SecuritySessions />}
      {draft && (
        <form
          className="admin-card workflow-form"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <h2>Catatan keamanan</h2>
          <label>
            ID
            <input
              value={draft.id}
              disabled
            />
          </label>
          <label>
            Jenis
            <select
              disabled={
                draft.kind === 'GATE' ||
                data.value.entries.some(
                  (entry) => entry.id === draft.id,
                )
              }
              value={draft.kind}
              onChange={(e) =>
                setDraft(
                  {
                    ...draft,
                    kind: e.target.value as SecurityEntry['kind'],
                  },
                )
              }
            >
              <option>FINDING</option>
              <option>INCIDENT</option>
              <option>GATE</option>
            </select>
          </label>
          <label>
            Judul
            <input
              value={draft.title}
              maxLength={200}
              onChange={(e) => setDraft(
                { ...draft, title: e.target.value },
              )}
              required
            />
          </label>
          <label>
            Severity
            <select
              value={draft.severity}
              onChange={(e) =>
                setDraft(
                  {
                    ...draft,
                    severity: e.target.value as SecurityEntry['severity'],
                  },
                )
              }
            >
              {[
                'CRITICAL',
                'HIGH',
                'MEDIUM',
                'LOW',
              ].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={draft.status}
              onChange={(e) =>
                setDraft(
                  {
                    ...draft,
                    status: e.target.value as SecurityEntry['status'],
                  },
                )
              }
            >
              {[
                'OPEN',
                'IN_PROGRESS',
                'VERIFIED',
                'CLOSED',
              ].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Penanggung jawab
            <input
              value={draft.owner}
              maxLength={100}
              onChange={(e) => setDraft(
                { ...draft, owner: e.target.value },
              )}
              required
            />
          </label>
          <label>
            Bukti pemeriksaan, kandidat rilis, dan referensi hasil
            <textarea
              value={draft.evidence}
              maxLength={2000}
              onChange={(e) => setDraft(
                { ...draft, evidence: e.target.value },
              )}
            />
          </label>
          <label>
            Bukti berlaku sampai
            <input
              type="date"
              value={draft.expiresAt?.slice(0, 10) ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  expiresAt: e.target.value
                    ? `${e.target.value}T23:59:59+07:00`
                    : null,
                })
              }
            />
          </label>
          <div>
            <button
              className="admin-button admin-button-primary"
              disabled={mutation.isPending}
            >
              Simpan
            </button>{' '}
            <button
              className="admin-button"
              type="button"
              onClick={() => edit(null)}
            >
              Batal
            </button>
          </div>
          {mutation.isError && (
            <p
              className="admin-error"
              role="alert"
            >
              {mutation.error.message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

/** Renders security sessions for page. */
function SecuritySessions() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['security-sessions'],
    queryFn: getSecuritySessions,
    retry: false,
  });
  const revoke = useMutation({
    mutationFn: revokeSecuritySessions,
    /** Handles success in page. */
    onSuccess: async () => {
      await client.invalidateQueries(
        { queryKey: ['security-sessions'] },
      );
    },
  });
  return (
    <section className="admin-card">
      <h2>Sesi akun aktif</h2>
      {query.isPending ? (
        <p>Memuat sesi...</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Akun</th>
              <th>Peran</th>
              <th>Berakhir</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {query.data.items.map((session, index) => (
              <tr key={index}>
                <td>{session.userId}</td>
                <td>{session.role}</td>
                <td>{new Date(
                  session.expiresAt,
                ).toLocaleString('id-ID')}</td>
                <td>
                  <button
                    className="admin-button"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(session.userId)}
                  >
                    Cabut seluruh sesi akun
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {revoke.isError && (
        <p
          role="alert"
          className="admin-error"
        >
          {revoke.error.message}
        </p>
      )}
      {revoke.isSuccess && <p role="status">Sesi akun dicabut.</p>}
    </section>
  );
}
