import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getReportQueue,
  getServiceOperations,
  saveServiceOperations,
  type ServiceOperationsData,
} from '../../lib/api-client';

/** Renders the service operations page. */
export default function ServiceOperationsPage() {
  const query = useQuery({
    queryKey: ['service-operations'],
    queryFn: getServiceOperations,
    retry: false,
  });
  const [department, setDepartment] = useState(''),
    [draft, setDraft] = useState<{
      value: ServiceOperationsData;
      version: number;
    } | null>(null),
    [message, setMessage] = useState(''),
    [search, setSearch] = useState('');
  const reports = useQuery({
    queryKey: ['maintenance-report-search', search],
    /** Resolves query fn for service operations page. */
    queryFn: () => getReportQueue(1, search, 'all'),
    enabled: Boolean(draft && search.trim().length >= 3),
    retry: false,
  });
  const selected =
    query.data?.items.find(
      (item) => item.department.id === department,
    ) ??
    query.data?.items[0];
  const mutation = useMutation({
    /** Resolves mutation fn for service operations page. */
    mutationFn: () =>
      saveServiceOperations(
        selected!.department.id,
        draft!.value,
        draft!.version,
      ),
    /** Handles success in service operations page. */
    onSuccess: async () => {
      setMessage('Rencana operasional tersimpan.');
      setDraft(null);
      await query.refetch();
    },
    /** Handles error in service operations page. */
    onError: (error: Error) => setMessage(error.message),
  });
  if (query.isPending)
    return <p>Memuat kapasitas dan pemeliharaan...</p>;
  if (query.isError)
    return (
      <p
        className="admin-error"
        role="alert"
      >
        {query.error.message}
      </p>
    );
  if (!selected)
    return <p>Belum ada dinas dalam cakupan Anda.</p>;
  const value = draft?.value ?? selected.value;
  /** Changes service operations page data for the caller. */
  const change = (value: ServiceOperationsData) =>
    setDraft({
      value,
      version: draft?.version ?? selected.version,
    });
  /**
   * Updates the planned field resource changes in the service operations
   * view.
   */
  const planChange = (
    index: number,
    patch: Partial<ServiceOperationsData['plans'][number]>,
  ) =>
    change({
      ...value,
      plans: value.plans.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });
  return (
    <div>
      <div className="admin-page-heading">
        <div>
          <h1>Kapasitas dan pemeliharaan</h1>
          <p>
            Minggu mulai {query.data.week} WIB. Satu unit kapasitas berarti satu
            penugasan anggota crew, bukan jam kerja atau anggaran.
          </p>
        </div>
      </div>
      <label>
        Dinas
        <select
          value={selected.department.id}
          disabled={Boolean(draft)}
          onChange={(event) => {
            setDepartment(event.target.value);
            setMessage('');
          }}
        >
          {query.data.items.map((item) => (
            <option
              key={item.department.id}
              value={item.department.id}
            >
              {item.department.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        {"Terpakai minggu ini: "}
        {selected.usage.reduce((
          sum,
          item,
        ) => sum + item.units, 0)}
        {' unit. P3: '}
        {selected.usage
          .filter((item) => item.priority === 'SEDANG')
          .reduce((sum, item) => sum + item.units, 0)}
        {'; P4: '}
        {selected.usage
          .filter((item) => item.priority === 'RENDAH')
          .reduce((sum, item) => sum + item.units, 0)}
        .
      </p>
      {message && <p role="status">{message}</p>}
      {!draft ? (
        <>
          <section className="admin-card">
            <h2>Kapasitas mingguan</h2>
            {value.capacity ? (
              <p>
                Kapasitas {value.capacity.weeklyUnits}
                {' unit; cadangan P3 '}
                {value.capacity.reserveP3}; P4 {value.capacity.reserveP4}
                {'. Tambahan '}
                {value.capacity.surgeUnits}
                {' unit sampai '}
                {value.capacity.surgeUntil
                  ? new Date(
                    value.capacity.surgeUntil,
                  ).toLocaleString('id-ID')
                  : '—'}
                . Rujukan: {value.capacity.approvalReference}.
              </p>
            ) : (
              <p>
                Belum ditetapkan. Pada produksi, pembentukan crew menunggu
                kebijakan
                kapasitas.
              </p>
            )}
          </section>
          <section className="admin-card">
            <h2>Rencana pemeliharaan</h2>
            {value.plans.map((plan) => (
              <article key={plan.id}>
                <h3>{plan.title}</h3>
                <p>
                  {plan.targetDate}
                  {' · '}
                  {
                    {
                      PLANNED: 'Direncanakan',
                      ACTIVE: 'Dikerjakan',
                      COMPLETED: 'Selesai',
                      CANCELLED: 'Dibatalkan',
                    }[plan.status]
                  }
                  {' · '}
                  {plan.reportIds.length} laporan terkait
                </p>
                <p>{plan.evidence}</p>
              </article>
            ))}
            {!value.plans.length &&
              <p>Belum ada rencana pemeliharaan.</p>}
          </section>
          <button
            className="admin-button"
            onClick={() =>
              setDraft(
                {
                  value: structuredClone(value),
                  version: selected.version,
                },
              )
            }
          >
            Ubah rencana operasional
          </button>
        </>
      ) : (
        <form
          className="workflow-form"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          <section className="admin-card">
            <h2>Kapasitas mingguan</h2>
            {!value.capacity ? (
              <button
                type="button"
                className="admin-button"
                onClick={() =>
                  change({
                    ...value,
                    capacity: {
                      weeklyUnits: 10,
                      reserveP3: 2,
                      reserveP4: 2,
                      surgeUnits: 0,
                      surgeUntil: null,
                      approvalReference: '',
                    },
                  })
                }
              >
                Tetapkan kebijakan kapasitas
              </button>
            ) : (
              <>
                {(
                  [
                    ['weeklyUnits', 'Kapasitas dasar'],
                    ['reserveP3', 'Cadangan minimum P3'],
                    ['reserveP4', 'Cadangan minimum P4'],
                    ['surgeUnits', 'Tambahan kapasitas disetujui'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="number"
                      min={key === 'surgeUnits' ? 0 : 1}
                      max={10000}
                      required
                      value={value.capacity![key]}
                      disabled={key === 'surgeUnits' &&
                        !query.data.canApproveSurge}
                      onChange={(event) =>
                        change({
                          ...value,
                          capacity: {
                            ...value.capacity!,
                            [key]: Number(event.target.value),
                          },
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Berlaku tambahan sampai
                  <input
                    type="datetime-local"
                    value={
                      value.capacity.surgeUntil
                        ? new Date(
                            Date.parse(
                              value.capacity.surgeUntil,
                            ) + 7 * 3600000,
                          )
                            .toISOString()
                            .slice(0, 16)
                        : ''
                    }
                    disabled={!query.data.canApproveSurge}
                    onChange={(event) =>
                      change({
                        ...value,
                        capacity: {
                          ...value.capacity!,
                          surgeUntil: event.target.value
                            ? new Date(
                              `${event.target.value}+07:00`,
                            ).toISOString()
                            : null,
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Rujukan persetujuan dan rencana bantuan
                  <textarea
                    required
                    maxLength={200}
                    value={value.capacity.approvalReference}
                    onChange={(event) =>
                      change({
                        ...value,
                        capacity: {
                          ...value.capacity!,
                          approvalReference: event.target.value,
                        },
                      })
                    }
                  />
                </label>
                <p>
                  Cadangan P3/P4 dilindungi saat pembentukan crew. Tambahan
                  hanya
                  diaktifkan admin utama dengan persetujuan resmi; dokumen ini
                  tidak
                  menggantikan persetujuan kepegawaian/pengadaan.
                </p>
              </>
            )}
          </section>
          <section className="admin-card">
            <h2>Pemeliharaan</h2>
            <label>
              Cari nomor atau lokasi untuk rujukan laporan
              <input
                maxLength={200}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {reports.isError && <p
              role="alert"
            >{reports.error.message}</p>}
            {value.plans.map((plan, index) => (
              <fieldset key={plan.id}>
                <legend>Rencana {index + 1}</legend>
                <label>
                  Judul
                  <input
                    required
                    maxLength={160}
                    value={plan.title}
                    onChange={(event) =>
                      planChange(
                        index,
                        { title: event.target.value },
                      )
                    }
                  />
                </label>
                <label>
                  Target tanggal
                  <input
                    type="date"
                    required
                    value={plan.targetDate}
                    onChange={(event) =>
                      planChange(
                        index,
                        { targetDate: event.target.value },
                      )
                    }
                  />
                </label>
                <label>
                  Penanggung jawab
                  <select
                    required
                    value={plan.ownerUserId}
                    onChange={(event) =>
                      planChange(
                        index,
                        { ownerUserId: event.target.value },
                      )
                    }
                  >
                    <option value="">Pilih petugas</option>
                    {selected.officers.map((officer) => (
                      <option
                        key={officer.id}
                        value={officer.id}
                      >
                        {officer.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Status
                  <select
                    value={plan.status}
                    onChange={(event) =>
                      planChange(index, {
                        status: event.target.value as typeof plan.status,
                      })
                    }
                  >
                    {([
                      'PLANNED',
                      'ACTIVE',
                      'COMPLETED',
                      'CANCELLED',
                    ] as const).map(
                      (status) => (
                        <option
                          value={status}
                          key={status}
                        >
                          {
                            {
                              PLANNED: 'Direncanakan',
                              ACTIVE: 'Dikerjakan',
                              COMPLETED: 'Selesai',
                              CANCELLED: 'Dibatalkan',
                            }[status]
                          }
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Laporan terkait (pilih beberapa)
                  <select
                    multiple
                    value={plan.reportIds}
                    onChange={(event) =>
                      planChange(index, {
                        reportIds: Array.from(
                          event.target.selectedOptions,
                          (option) => option.value,
                        ),
                      })
                    }
                  >
                    {plan.reportIds
                      .filter(
                        (id) =>
                          !reports.data?.items.some(
                            (item) => item.reportId === id,
                          ),
                      )
                      .map((id, i) => (
                        <option
                          key={id}
                          value={id}
                        >
                          Rujukan tersimpan {i + 1}
                        </option>
                      ))}
                    {reports.data?.items
                      .filter(
                        (item) => item.departmentId === selected.department.id,
                      )
                      .map((item) => (
                        <option
                          key={item.reportId}
                          value={item.reportId}
                        >
                          {item.reportNumber} · {item.categoryId}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Bukti hasil atau alasan pembatalan
                  <textarea
                    maxLength={1000}
                    required={[
                      'COMPLETED',
                      'CANCELLED',
                    ].includes(plan.status)}
                    value={plan.evidence}
                    onChange={(event) =>
                      planChange(
                        index,
                        { evidence: event.target.value },
                      )
                    }
                  />
                </label>
              </fieldset>
            ))}
            <button
              type="button"
              className="admin-button"
              onClick={() =>
                change({
                  ...value,
                  plans: [
                    ...value.plans,
                    {
                      id: crypto.randomUUID(),
                      title: '',
                      reportIds: [],
                      targetDate: '',
                      ownerUserId: selected.officers[0]?.id ?? '',
                      status: 'PLANNED',
                      evidence: '',
                    },
                  ],
                })
              }
            >
              Tambah rencana
            </button>
          </section>
          <button
            className="admin-button admin-button-primary"
            disabled={mutation.isPending}
          >
            Simpan rencana
          </button>
          <button
            type="button"
            className="admin-button"
            onClick={() => setDraft(null)}
          >
            Batal
          </button>
        </form>
      )}
    </div>
  );
}
