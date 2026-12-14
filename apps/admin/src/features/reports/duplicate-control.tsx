import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getReportQueue,
  linkDuplicate,
} from '../../lib/api-client';

/** Renders duplicate control for the application. */
export function DuplicateControl({
  reportId,
  onSuccess,
  onError,
}: {
  reportId: string;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const [search, setSearch] = useState(''),
    [target, setTarget] = useState(''),
    [reason, setReason] = useState('');
  const candidates = useQuery({
    queryKey: ['duplicate-candidates', search],
    /** Resolves query fn for duplicate control. */
    queryFn: () => getReportQueue(1, search, 'all'),
    enabled: search.trim().length >= 3,
    retry: false,
  });
  const mutation = useMutation({
    /** Resolves mutation fn for duplicate control. */
    mutationFn: () => linkDuplicate(
      reportId,
      target,
      reason,
    ),
    /** Handles success in duplicate control. */
    onSuccess: () =>
      onSuccess(
        'Laporan duplikat ditautkan. Pelapor dapat melihat rujukan ' +
          'penanganan melalui tracking.',
      ),
    onError,
  });
  return (
    <form
      className="admin-card workflow-form"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <h2>Tautkan laporan duplikat</h2>
      <p>
        Gunakan jika masalah yang sama sudah ditangani pada laporan lain. Alasan
        dan
        status laporan utama akan terlihat oleh pelapor. Foto dan identitas
        pelapor
        lain tetap privat.
      </p>
      <label>
        Cari nomor atau lokasi laporan utama
        <input
          value={search}
          maxLength={200}
          onChange={(event) => {
            setSearch(event.target.value);
            setTarget('');
          }}
        />
      </label>
      {candidates.isError && <p
        role="alert"
      >{candidates.error.message}</p>}
      <label>
        Laporan utama
        <select
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          required
        >
          <option value="">Pilih laporan utama</option>
          {candidates.data?.items
            .filter(
              (item) => item.reportId !== reportId &&
                item.status !== 'DITOLAK',
            )
            .map((item) => (
              <option
                key={item.reportId}
                value={item.reportId}
              >
                {item.reportNumber} · {item.categoryId} · {item.status}
              </option>
            ))}
        </select>
      </label>
      <label>
        Alasan untuk pelapor
        <textarea
          value={reason}
          minLength={10}
          maxLength={500}
          required
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <button
        className="admin-button"
        disabled={mutation.isPending || !target}
      >
        Tautkan ke laporan utama
      </button>
    </form>
  );
}
