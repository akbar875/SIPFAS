import { useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getCatalog,
  saveCatalog,
  type CatalogData,
} from '../../../lib/api-client';

type Edit = { value: CatalogData; version: number };
/** Renders the master data page. */
export default function MasterDataPage() {
  const query = useQuery({
    queryKey: ['catalog'],
    queryFn: getCatalog,
    retry: false,
  });
  const client = useQueryClient();
  const [draft, setDraft] = useState<Edit | null>(null);
  const [message, setMessage] = useState('');
  const mutation = useMutation({
    /** Resolves mutation fn for page. */
    mutationFn: () => saveCatalog(draft!.value, draft!.version),
    /** Handles success in page. */
    onSuccess: async () => {
      setDraft(null);
      setMessage('Master data tersimpan.');
      await client.invalidateQueries({
        queryKey: ['catalog'],
      });
      await client.invalidateQueries(
        { queryKey: ['workflow-options'] },
      );
    },
  });
  if (query.isPending) return <p>Memuat master data...</p>;
  if (query.isError)
    return (
      <p
        role="alert"
        className="admin-error"
      >
        {query.error.message}
      </p>
    );
  const current = draft?.value ?? query.data.value;
  /** Updates page data for the caller. */
  const update = (value: CatalogData) =>
    setDraft({ value, version: draft!.version });
  /** Returns the category associated with this record or filter. */
  const category = (
    index: number,
    patch: Partial<CatalogData['categories'][number]>,
  ) =>
    update({
      ...current,
      categories: current.categories.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  /** Resolves department for page. */
  const department = (
    index: number,
    patch: Partial<CatalogData['departments'][number]>,
  ) =>
    update({
      ...current,
      departments: current.departments.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  return (
    <div className="admin-master-page">
      <div className="admin-page-heading">
        <div>
          <h1>Master data</h1>
          <p>Kategori, instansi, bidang, dan cakupan uji coba layanan.</p>
        </div>
        <button
          className="admin-button admin-button-primary"
          disabled={!!draft}
          onClick={() => {
            setDraft(structuredClone(query.data));
            setMessage('');
          }}
        >
          Ubah master data
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {!draft ? (
        <>
          <section className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Instansi</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {current.categories.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>
                      {
                        current.departments.find(
                          (d) => d.id === item.departmentId,
                        )
                          ?.name
                      }
                    </td>
                    <td>{item.active ? 'Aktif' : 'Nonaktif'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="admin-card">
            <h2>Cakupan layanan</h2>
            <p>
              {current.pilot
                ? `${
                  current.pilot.name
                }: ${
                  current.pilot.west
                }, ${
                  current.pilot.south
                } sampai ${
                  current.pilot.east
                }, ${
                  current.pilot.north
                }`
                : 'Seluruh wilayah. Batas uji coba belum ditetapkan.'}
            </p>
          </section>
        </>
      ) : (
        <form
          className="workflow-form"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <section className="admin-card">
            <h2>Kategori laporan</h2>
            <p>
              Pertahankan kode yang sudah digunakan. Nonaktifkan kategori untuk
              menutup pengajuan baru.
            </p>
            {current.categories.map((item, index) => (
              <div
                className="admin-form-grid"
                key={index}
              >
                <label>
                  Kode kategori
                  <input
                    value={item.id}
                    maxLength={80}
                    required
                    pattern="[a-z0-9][a-z0-9-]*"
                    disabled={query.data.value.categories.some(
                      (saved) => saved.id === item.id,
                    )}
                    onChange={(e) => category(
                      index,
                      { id: e.target.value },
                    )}
                  />
                </label>
                <label>
                  Nama kategori
                  <input
                    value={item.name}
                    maxLength={100}
                    required
                    onChange={(e) => category(
                      index,
                      { name: e.target.value },
                    )}
                  />
                </label>
                <label>
                  Instansi rujukan
                  <select
                    value={item.departmentId}
                    onChange={(e) =>
                      category(
                        index,
                        { departmentId: e.target.value },
                      )
                    }
                  >
                    {current.departments.map((d) => (
                      <option
                        value={d.id}
                        key={d.id}
                      >
                        {d.name || d.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={item.active}
                    onChange={(e) => category(
                      index,
                      { active: e.target.checked },
                    )}
                  />
                  {' Aktif'}
                </label>
              </div>
            ))}
            <button
              className="admin-button"
              type="button"
              onClick={() =>
                update({
                  ...current,
                  categories: [
                    ...current.categories,
                    {
                      id: '',
                      name: '',
                      departmentId: current.departments[0]!.id,
                      active: true,
                    },
                  ],
                })
              }
            >
              Tambah kategori
            </button>
          </section>
          <section className="admin-card">
            <h2>Instansi dan bidang</h2>
            {current.departments.map((item, index) => (
              <fieldset key={index}>
                <legend>{item.name || 'Instansi baru'}</legend>
                <div className="admin-form-grid">
                  <label>
                    Kode instansi
                    <input
                      value={item.id}
                      maxLength={80}
                      required
                      pattern="[a-z0-9][a-z0-9-]*"
                      disabled={query.data.value.departments.some(
                        (saved) => saved.id === item.id,
                      )}
                      onChange={(e) => department(
                        index,
                        { id: e.target.value },
                      )}
                    />
                  </label>
                  <label>
                    Nama instansi
                    <input
                      value={item.name}
                      maxLength={100}
                      required
                      onChange={(e) => department(
                        index,
                        { name: e.target.value },
                      )}
                    />
                  </label>
                </div>
                {item.teams.map((team, teamIndex) => (
                  <div
                    className="admin-form-grid"
                    key={teamIndex}
                  >
                    <label>
                      Kode bidang
                      <input
                        value={team.id}
                        maxLength={80}
                        required
                        pattern="[a-z0-9][a-z0-9-]*"
                        disabled={query.data.value.departments
                          .find((d) => d.id === item.id)
                          ?.teams.some((t) => t.id === team.id)}
                        onChange={(e) =>
                          department(index, {
                            teams: item.teams.map((t, i) =>
                              i === teamIndex ? {
                                ...t,
                                id: e.target.value,
                              } : t,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Nama bidang
                      <input
                        value={team.name}
                        maxLength={100}
                        required
                        onChange={(e) =>
                          department(index, {
                            teams: item.teams.map((t, i) =>
                              i === teamIndex ? {
                                ...t,
                                name: e.target.value,
                              } : t,
                            ),
                          })
                        }
                      />
                    </label>
                  </div>
                ))}
                <button
                  className="admin-button"
                  type="button"
                  onClick={() =>
                    department(index, {
                      teams: [...item.teams, {
                        id: '',
                        name: '',
                      }],
                    })
                  }
                >
                  Tambah bidang
                </button>
              </fieldset>
            ))}
            <button
              className="admin-button"
              type="button"
              onClick={() =>
                update({
                  ...current,
                  departments: [
                    ...current.departments,
                    {
                      id: '',
                      name: '',
                      teams: [{ id: '', name: '' }],
                    },
                  ],
                })
              }
            >
              Tambah instansi
            </button>
          </section>
          <section className="admin-card">
            <h2>Cakupan layanan dan uji coba</h2>
            <label>
              <input
                type="checkbox"
                checked={current.allowCustomCategories}
                onChange={(e) =>
                  update(
                    {
                      ...current,
                      allowCustomCategories: e.target.checked,
                    },
                  )
                }
              />
              {' Izinkan kategori lainnya dari warga'}
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!current.pilot}
                onChange={(e) =>
                  update({
                    ...current,
                    pilot: e.target.checked
                      ? {
                          name: '',
                          west: 106.73,
                          south: -6.48,
                          east: 106.86,
                          north: -6.3,
                          categoryIds: [],
                        }
                      : null,
                  })
                }
              />
              {' Batasi wilayah uji coba'}
            </label>
            {current.pilot && (
              <>
                <label>
                  Nama wilayah
                  <input
                    value={current.pilot.name}
                    maxLength={100}
                    required
                    onChange={(e) =>
                      update({
                        ...current,
                        pilot: {
                          ...current.pilot!,
                          name: e.target.value,
                        },
                      })
                    }
                  />
                </label>
                <p>
                  Sesuaikan batas koordinat dengan wilayah yang disetujui.
                  Lokasi di
                  luar batas akan ditolak server.
                </p>
                <div className="admin-form-grid">
                  {(
                    [
                      ['west', 'Bujur barat'],
                      ['east', 'Bujur timur'],
                      ['south', 'Lintang selatan'],
                      ['north', 'Lintang utara'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        type="number"
                        step="any"
                        value={current.pilot![key]}
                        required
                        onChange={(e) =>
                          update({
                            ...current,
                            pilot: {
                              ...current.pilot!,
                              [key]: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                <fieldset>
                  <legend>
                    Kategori uji coba (tanpa pilihan berarti semua kategori
                    aktif)
                  </legend>
                  {current.categories
                    .filter((c) => c.active)
                    .map((c) => (
                      <label key={c.id}>
                        <input
                          type="checkbox"
                          checked={current.pilot!.categoryIds.includes(c.id)}
                          onChange={(e) =>
                            update({
                              ...current,
                              pilot: {
                                ...current.pilot!,
                                categoryIds: e.target.checked
                                  ? [
                                    ...current.pilot!.categoryIds,
                                    c.id,
                                  ]
                                  : current.pilot!.categoryIds.filter(
                                      (id) => id !== c.id,
                                    ),
                              },
                            })
                          }
                        />{' '}
                        {c.name}
                      </label>
                    ))}
                </fieldset>
              </>
            )}
          </section>
          {mutation.isError && (
            <p
              className="admin-error"
              role="alert"
            >
              {mutation.error.message}
            </p>
          )}
          <div>
            <button
              className="admin-button admin-button-primary"
              disabled={mutation.isPending}
            >
              Simpan perubahan
            </button>{' '}
            <button
              className="admin-button"
              type="button"
              onClick={() => setDraft(null)}
            >
              Batal
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
