import { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getProfile,
  saveProfile,
  type ProfileData,
} from '../../../lib/api-client';
import { roleLabels } from '../../../components/prototype-ui';
/** Renders the profile page. */
export default function ProfilePage() {
  const query = useQuery(
    {
      queryKey: ['profile'],
      queryFn: getProfile,
      retry: false,
    },
  );
  const client = useQueryClient();
  const [
    draft,
    setDraft,
  ] = useState<ProfileData['value'] | null>(null);
  const [saved, setSaved] = useState(false);
  const [editVersion, setEditVersion] = useState<number | null>(null);
  const mutation = useMutation({
    /** Resolves mutation fn for page. */
    mutationFn: () =>
      saveProfile(
        draft ?? query.data!.value,
        editVersion ?? query.data!.version,
      ),
    /** Handles success in page. */
    onSuccess: async () => {
      setDraft(null);
      setEditVersion(null);
      setSaved(true);
      await client.invalidateQueries({
        queryKey: ['profile'],
      });
    },
  });
  if (query.isPending) return <p>Memuat profil...</p>;
  if (query.isError)
    return (
      <p
        role="alert"
        className="admin-error"
      >
        {query.error.message}
      </p>
    );
  const profile = draft ?? query.data.value;
  return (
    <div className="admin-profile-page">
      <div className="admin-page-heading">
        <div>
          <h1>Profil</h1>
          <p>Informasi akun internal Anda.</p>
        </div>
      </div>
      <form
        className="admin-card workflow-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <label>
          Nama lengkap
          <input
            value={profile.displayName}
            maxLength={100}
            onChange={(e) => {
              setEditVersion(editVersion ?? query.data!.version);
              setDraft({
                ...profile,
                displayName: e.target.value,
              });
              setSaved(false);
            }}
            required
          />
        </label>
        <label>
          Email akun
          <input
            value={query.data.account.email}
            type="email"
            disabled
          />
        </label>
        <label>
          Telepon
          <input
            value={profile.phone}
            maxLength={30}
            onChange={(e) => {
              setEditVersion(editVersion ?? query.data!.version);
              setDraft({ ...profile, phone: e.target.value });
              setSaved(false);
            }}
          />
        </label>
        <label>
          Peran
          <input
            value={roleLabels[query.data.account.role]}
            disabled
          />
        </label>
        <label>
          Scope
          <input
            value={query.data.account.scope ?? 'Belum ditetapkan'}
            disabled
          />
        </label>
        <button
          className="admin-button admin-button-primary"
          disabled={mutation.isPending}
        >
          Simpan perubahan
        </button>
        {saved && <p role="status">Profil tersimpan.</p>}
        {mutation.isError && (
          <p
            className="admin-error"
            role="alert"
          >
            {mutation.error.message}
          </p>
        )}
      </form>
    </div>
  );
}
