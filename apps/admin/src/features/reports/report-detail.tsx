import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import {
  ResourceSkillCatalog,
  type AdminReportDto,
  type CrewCandidateDto,
  type CrewRecommendationResponseDto,
  type DynamicWorkstreamDto,
  type FieldResourceDto,
  type ReportPriority,
  type WorkEvidencePhase,
  type WorkSubmissionDto,
} from '@sipfas/shared-types';
import {
  getEscalation,
  changeEscalation,
  ApiClientError,
  acknowledgeDynamicCrew,
  assignInspectionResources,
  completeDynamicWork,
  formDynamicCrew,
  getAdminSession,
  getCrewRecommendations,
  getDynamicWorkstreams,
  getInspectionCandidates,
  getInternalMedia,
  getInternalReport,
  getWorkflowOptions,
  rejectReport,
  reviewDynamicWork,
  requestReportInformation,
  reviewWorkResult,
  routeMultiAgency,
  startHandling,
  startDynamicInspection,
  startDynamicParticipation,
  startDynamicWork,
  startInspection,
  submitFieldAssessment,
  submitWorkResult,
  updateDynamicProcessSlot,
  uploadWorkMedia,
  verifyReport,
} from '../../lib/api-client';
import {
  reportPriorityLabel,
  reportStatusLabel,
} from '../../components/prototype-ui';
import { DuplicateControl } from './duplicate-control';

type VerificationDecision = 'VERIFY' | 'REQUEST_INFORMATION' | 'REJECT';
type InternalReport = Awaited<ReturnType<typeof getInternalReport>>;
const MAX_PROCESS_PHOTOS = 3;

/** Renders report detail for the application. */
export function ReportDetail({
  reportId,
}: Readonly<{ reportId: string }>) {
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ['admin-session'],
    queryFn: getAdminSession,
    retry: false,
  });
  const report = useQuery({
    queryKey: ['admin-report', session.data?.role, reportId],
    /** Resolves query fn for report detail. */
    queryFn: () => getInternalReport(reportId, session.data!.role),
    enabled: Boolean(session.data?.role),
    retry: false,
  });
  const dynamicWorkstreams = useQuery({
    queryKey: ['dynamic-workstreams', reportId],
    /** Resolves query fn for report detail. */
    queryFn: () => getDynamicWorkstreams(reportId),
    enabled: Boolean(session.data?.role),
    retry: false,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Refreshes report detail data for the caller. */
  async function refresh(message: string) {
    setNotice(message);
    setError(null);
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['admin-report', session.data?.role, reportId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['dynamic-workstreams', reportId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['dashboard'],
      }),
      queryClient.invalidateQueries(
        { queryKey: ['scoped-reports'] },
      ),
      queryClient.invalidateQueries({
        queryKey: ['admin-reports'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['report-queue'],
      }),
    ]);
  }

  /** Shows error. */
  function showError(value: unknown) {
    const message =
      value instanceof ApiClientError && value.status === 409
        ? 'Status laporan sudah berubah. Data terbaru sedang dimuat.'
        : value instanceof Error
          ? value.message
          : 'Aksi tidak dapat diproses.';
    setError(message);
    setNotice(null);
    if (value instanceof ApiClientError && value.status === 409)
      void report.refetch();
  }

  if (session.isPending || report.isPending)
    return <p className="admin-muted">Memuat detail laporan...</p>;
  if (
    session.isError || report.isError || !report.data || !session.data
  )
    return <p
      className="admin-error"
    >Detail laporan tidak dapat dimuat.</p>;
  const current = report.data;
  return (
    <div className="admin-detail-grid">
      <section className="admin-card admin-report-summary">
        <div className="admin-detail-title">
          <div>
            <small>{current.reportNumber}</small>
            <h2>{current.categoryId.replaceAll('-', ' ')}</h2>
          </div>
          <span className="admin-status admin-status-menunggu">
            {reportStatusLabel(current.status)}
          </span>
        </div>
        <p>{current.description}</p>
        <dl className="admin-detail-list">
          <dt>Prioritas</dt>
          <dd>{reportPriorityLabel(current.priority)}</dd>
          <dt>Alamat</dt>
          <dd>{current.address ?? 'Belum tersedia'}</dd>
          <dt>Detail lokasi</dt>
          <dd>{current.locationDetail ||
            'Tidak ada catatan lokasi'}</dd>
          <dt>Instansi</dt>
          <dd>{current.departmentId ?? 'Belum diarahkan'}</dd>
          <dt>Bidang</dt>
          <dd>{current.divisionId ?? 'Belum ditentukan'}</dd>
          <dt>Petugas</dt>
          <dd>{current.assignedOfficerId ?? 'Belum ditugaskan'}</dd>
          <dt>Target</dt>
          <dd>
            {current.targetCompletionAt
              ? formatDateTime(current.targetCompletionAt)
              : 'Belum ditentukan'}
          </dd>
          <dt>Instruksi</dt>
          <dd>{current.instructionNote ??
            'Tidak ada instruksi khusus'}</dd>
        </dl>
        <RoleActions
          role={session.data.role}
          report={current}
          reportId={reportId}
          hasDynamicWorkstreams={Boolean(
            dynamicWorkstreams.data?.items.length,
          )}
          onSuccess={refresh}
          onError={showError}
        />
        {error && (
          <p
            className="admin-error"
            role="alert"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            className="admin-demo-note"
            role="status"
          >
            {notice}
          </p>
        )}
      </section>
      {session.data.role !== 'OFFICER' && (
        <EscalationControl
          reportId={reportId}
          terminal={current.status === 'SELESAI' ||
            current.status === 'DITOLAK'}
          onSuccess={refresh}
          onError={showError}
        />
      )}
      {session.data.role === 'ADMIN' &&
        [
          'MENUNGGU_VERIFIKASI',
          'MENUNGGU_INFORMASI',
        ].includes(current.status) && (
          <DuplicateControl
            reportId={reportId}
            onSuccess={refresh}
            onError={showError}
          />
        )}
      {isAdminReport(current) && (
        <section className="admin-card admin-detail-section">
          <h2>Data pelapor</h2>
          <dl className="admin-detail-list">
            <dt>Nama</dt>
            <dd>{current.reporter.fullName}</dd>
            <dt>Telepon</dt>
            <dd>{current.reporter.phone}</dd>
            <dt>Email</dt>
            <dd>{current.reporter.email}</dd>
          </dl>
        </section>
      )}
      <section className="admin-card admin-detail-section">
        <h2>Foto laporan awal</h2>
        <div className="workflow-media-grid">
          {current.mediaIds.map((mediaId) => (
            <PrivateReportImage
              key={mediaId}
              reportId={reportId}
              mediaId={mediaId}
            />
          ))}
        </div>
      </section>
      <WorkHistory
        reportId={reportId}
        submissions={current.workSubmissions}
      />
      {dynamicWorkstreams.data?.items.length ? (
        <DynamicWorkstreamPanel
          role={session.data.role}
          userId={session.data.userId}
          workstreams={dynamicWorkstreams.data.items}
          onSuccess={refresh}
          onError={showError}
        />
      ) : null}
      <section className="admin-card admin-detail-section">
        <h2>Timeline</h2>
        <ol className="workflow-timeline">
          {current.timeline.map((event) => (
            <li key={event.eventId}>
              <span>{event.sequenceNo}</span>
              <div>
                <strong>{event.label}</strong>
                <time dateTime={event.occurredAt}>
                  {formatDateTime(event.occurredAt)}
                </time>
                {event.note && <p>{event.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Renders escalation control for report detail. */
function EscalationControl({
  reportId,
  terminal,
  onSuccess,
  onError,
}: {
  reportId: string;
  terminal: boolean;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const client = useQueryClient();
  const [note, setNote] = useState('');
  const query = useQuery({
    queryKey: ['report-escalation', reportId],
    /** Resolves query fn for report detail. */
    queryFn: () => getEscalation(reportId),
    retry: false,
  });
  const active = !!query.data?.escalation &&
    !query.data.escalation.resolvedAt;
  const mutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () => changeEscalation(
      reportId,
      note,
      active,
    ),
    /** Handles success in report detail. */
    onSuccess: async () => {
      setNote('');
      await client.invalidateQueries(
        { queryKey: ['report-escalation', reportId] },
      );
      await onSuccess(
        active
          ? 'Keputusan eskalasi tersimpan.'
          : 'Eskalasi laporan diajukan.',
      );
    },
    onError,
  });
  return (
    <section className="admin-card workflow-form">
      <h2>Eskalasi penanganan</h2>
      {query.isPending ? (
        <p>Memuat eskalasi...</p>
      ) : query.isError ? (
        <p
          className="admin-error"
          role="alert"
        >
          {query.error.message}
        </p>
      ) : (
        <>
          {query.data.escalation && (
            <div>
              <strong>{active
                ? 'Eskalasi aktif'
                : 'Eskalasi diselesaikan'}</strong>
              <p>{query.data.escalation.reason}</p>
              {query.data.escalation.resolution && (
                <p>Keputusan: {query.data.escalation.resolution}</p>
              )}
            </div>
          )}
          {((!active && !terminal) ||
            (active && query.data.canResolve)) && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                mutation.mutate();
              }}
            >
              <label>
                {active
                  ? 'Keputusan dan tindak lanjut'
                  : 'Alasan memerlukan keputusan atau koordinasi'}
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  minLength={10}
                  maxLength={500}
                  required
                />
              </label>
              <button
                className="admin-button admin-button-secondary"
                disabled={mutation.isPending}
              >
                {active ? 'Selesaikan eskalasi' : 'Ajukan eskalasi'}
              </button>
            </form>
          )}
          {active && !query.data.canResolve && (
            <p>Keputusan dicatat oleh dinas pengaju atau Admin global.</p>
          )}
        </>
      )}
    </section>
  );
}

/** Renders role actions for report detail. */
function RoleActions({
  role,
  report,
  reportId,
  hasDynamicWorkstreams,
  onSuccess,
  onError,
}: Readonly<{
  role: string;
  report: InternalReport;
  reportId: string;
  hasDynamicWorkstreams: boolean;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  // Visibilitas tombol membantu UX; server tetap memeriksa role dan state
  // setiap mutasi.
  const latest = report.workSubmissions.at(-1);
  if (role === 'ADMIN')
    return (
      <AdminActions
        report={report}
        reportId={reportId}
        hasDynamicWorkstreams={hasDynamicWorkstreams}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  if (role === 'OFFICER')
    return (
      <OfficerActions
        status={report.status}
        reportId={reportId}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  if (
    role === 'SUPERVISOR' &&
    report.status === 'MENUNGGU_VERIFIKASI_HASIL' &&
    latest
  )
    return (
      <SupervisorActions
        submission={latest}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  return null;
}

/** Renders admin actions for report detail. */
function AdminActions({
  report,
  reportId,
  hasDynamicWorkstreams,
  onSuccess,
  onError,
}: Readonly<{
  report: InternalReport;
  reportId: string;
  hasDynamicWorkstreams: boolean;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const options = useQuery({
    queryKey: ['workflow-options'],
    queryFn: getWorkflowOptions,
    enabled:
      report.status === 'TERVERIFIKASI' ||
      report.status === 'DIALIHKAN_KE_INSTANSI',
    retry: false,
  });
  const [
    decision,
    setDecision,
  ] = useState<VerificationDecision>('VERIFY');
  const [categoryId, setCategoryId] = useState(report.categoryId);
  const [priority, setPriority] = useState<ReportPriority>(
    report.priority ?? 'SEDANG',
  );
  const [note, setNote] = useState('');
  const verification = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () =>
      decision === 'VERIFY'
        ? verifyReport(
          reportId,
          categoryId,
          priority,
          note,
        )
        : decision === 'REQUEST_INFORMATION'
          ? requestReportInformation(reportId, note)
          : rejectReport(reportId, note),
    /** Handles success in report detail. */
    onSuccess: () =>
      onSuccess(
        decision === 'VERIFY'
          ? 'Laporan berhasil diverifikasi.'
          : decision === 'REJECT'
            ? 'Laporan ditolak.'
            : 'Permintaan informasi sudah dicatat.',
      ),
    onError,
  });

  if (
    [
      'MENUNGGU_VERIFIKASI',
      'MENUNGGU_INFORMASI',
    ].includes(report.status)
  )
    return (
      <form
        className="workflow-form"
        onSubmit={(event) => {
          event.preventDefault();
          verification.mutate();
        }}
      >
        <h3>Verifikasi laporan</h3>
        <label>
          Keputusan
          <select
            value={decision}
            onChange={(event) =>
              setDecision(event.target.value as VerificationDecision)
            }
          >
            <option value="VERIFY">Verifikasi laporan</option>
            <option
              value="REQUEST_INFORMATION"
              disabled={report.status === 'MENUNGGU_INFORMASI'}
            >
              Minta informasi
            </option>
            <option value="REJECT">Tolak laporan</option>
          </select>
        </label>
        {decision === 'VERIFY' && (
          <>
            <label>
              Kategori
              <input
                value={categoryId}
                onChange={(event) => setCategoryId(
                  event.target.value,
                )}
                required
              />
            </label>
            <label>
              Prioritas
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as ReportPriority)
                }
              >
                <option value="RENDAH">Rendah</option>
                <option value="SEDANG">Sedang</option>
                <option value="TINGGI">Tinggi</option>
                <option value="DARURAT">Darurat</option>
              </select>
            </label>
          </>
        )}
        <label>
          Catatan / alasan
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            required={decision !== 'VERIFY'}
          />
        </label>
        <button
          className="admin-button admin-button-primary"
          disabled={verification.isPending}
        >
          {verification.isPending
            ? 'Menyimpan...'
            : 'Simpan keputusan'}
        </button>
      </form>
    );
  if (report.status === 'TERVERIFIKASI')
    return (
      <MultiAgencyRoutingForm
        options={options.data}
        loading={options.isPending}
        failed={options.isError}
        reportId={reportId}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  if (
    report.status === 'DIALIHKAN_KE_INSTANSI' && hasDynamicWorkstreams
  )
    return (
      <p className="admin-demo-note">
        Routing tersimpan. Setiap workstream sudah masuk ke Supervisor Dinas
        terkait
        untuk penentuan petugas inspeksi.
      </p>
    );
  if (report.status === 'DIALIHKAN_KE_INSTANSI')
    return (
      <MultiAgencyRoutingForm
        options={options.data}
        loading={options.isPending}
        failed={options.isError}
        reportId={reportId}
        {...(report.departmentId && report.divisionId
          ? {
              initialRows: [
                {
                  departmentId: report.departmentId,
                  divisionId: report.divisionId,
                },
              ],
            }
          : {})}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  return null;
}

interface WorkflowOptionsView {
  departments: Array<{
    id: string;
    name: string;
    teams: Array<{ id: string; name: string }>;
  }>;
}

/** Renders multi agency routing form for report detail. */
function MultiAgencyRoutingForm({
  options,
  loading,
  failed,
  reportId,
  initialRows,
  onSuccess,
  onError,
}: Readonly<{
  options: WorkflowOptionsView | undefined;
  loading: boolean;
  failed: boolean;
  reportId: string;
  initialRows?: Array<{ departmentId: string; divisionId: string }>;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const [rows, setRows] = useState(
    initialRows?.length ? initialRows : [{
      departmentId: '',
      divisionId: '',
    }],
  );
  const routing = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () =>
      routeMultiAgency(
        reportId,
        rows.map((row) => {
          const department = options?.departments.find(
            (item) => item.id === row.departmentId,
          );
          return {
            agencyId: row.departmentId,
            agencyName: department?.name ?? row.departmentId,
            divisionId: row.divisionId,
          };
        }),
      ),
    /** Handles success in report detail. */
    onSuccess: () =>
      void onSuccess(
        'Routing berhasil dikirim ke Supervisor setiap Dinas.',
      ),
    onError,
  });
  const selected = new Set(
    rows.map((row) => row.departmentId).filter(Boolean),
  );
  const canAdd = Boolean(
    options && rows.length < options.departments.length,
  );
  return (
    <form
      className="workflow-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!rows.every((row) => row.departmentId && row.divisionId))
          return onError(
            new Error('Semua Dinas dan bidang wajib dipilih.'),
          );
        routing.mutate();
      }}
    >
      <h3>Routing ke Supervisor Dinas</h3>
      <p>
        Pilih satu atau beberapa Dinas. Setelah disimpan, Supervisor pada
        masing-masing Dinas menentukan petugas inspeksi.
      </p>
      {loading && <p>Memuat pilihan Dinas...</p>}
      {failed && <p
        className="admin-error"
      >Pilihan Dinas tidak tersedia.</p>}
      {rows.map((row, index) => {
        const department = options?.departments.find(
          (item) => item.id === row.departmentId,
        );
        return (
          <div
            className="dynamic-routing-row"
            key={index}
          >
            <label>
              Dinas
              <select
                value={row.departmentId}
                onChange={(event) =>
                  setRows((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? {
                          departmentId: event.target.value,
                          divisionId: '',
                        }
                        : item,
                    ),
                  )
                }
                required
              >
                <option value="">Pilih Dinas</option>
                {options?.departments
                  .filter(
                    (item) =>
                      !selected.has(item.id) ||
                        item.id === row.departmentId,
                  )
                  .map((item) => (
                    <option
                      value={item.id}
                      key={item.id}
                    >
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Bidang
              <select
                value={row.divisionId}
                onChange={(event) =>
                  setRows((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? {
                          ...item,
                          divisionId: event.target.value,
                        }
                        : item,
                    ),
                  )
                }
                required
                disabled={!department}
              >
                <option value="">Pilih bidang</option>
                {department?.teams.map((team) => (
                  <option
                    value={team.id}
                    key={team.id}
                  >
                    {team.name}
                  </option>
                ))}
              </select>
            </label>
            {rows.length > 1 && (
              <button
                className="admin-button admin-button-secondary"
                type="button"
                onClick={() =>
                  setRows((current) =>
                    current.filter(
                      (
                        _item,
                        itemIndex,
                      ) => itemIndex !== index,
                    ),
                  )
                }
              >
                Hapus
              </button>
            )}
          </div>
        );
      })}
      <div className="admin-detail-actions">
        <button
          className="admin-button admin-button-secondary"
          type="button"
          disabled={!canAdd}
          onClick={() =>
            setRows(
              (current) => [
                ...current,
                { departmentId: '', divisionId: '' },
              ],
            )
          }
        >
          + Tambah Dinas
        </button>
        <button
          className="admin-button admin-button-primary"
          disabled={routing.isPending || loading || !options}
        >
          {routing.isPending ? 'Mengirim...' : 'Kirim ke Supervisor'}
        </button>
      </div>
    </form>
  );
}

/** Renders dynamic workstream panel for report detail. */
function DynamicWorkstreamPanel({
  role,
  userId,
  workstreams,
  onSuccess,
  onError,
}: Readonly<{
  role: 'ADMIN' | 'SUPERVISOR' | 'OFFICER';
  userId: string;
  workstreams: DynamicWorkstreamDto[];
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  return (
    <section
      className="admin-card admin-detail-section dynamic-workstream-panel"
    >
      <div className="admin-detail-title">
        <div>
          <small>PRD V2.1</small>
          <h2>
            {role === 'OFFICER'
              ? 'Alur tugas lapangan'
              : 'Workstream multi-Dinas'}
          </h2>
        </div>
        <span className="admin-status admin-status-menunggu">
          {workstreams.length} Dinas
        </span>
      </div>
      <div className="dynamic-workstream-grid">
        {workstreams.map((workstream) => (
          <DynamicWorkstreamCard
            key={workstream.workstreamId}
            role={role}
            userId={userId}
            workstream={workstream}
            onSuccess={onSuccess}
            onError={onError}
          />
        ))}
      </div>
    </section>
  );
}

/** Renders dynamic workstream card for report detail. */
function DynamicWorkstreamCard({
  role,
  userId,
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  role: 'ADMIN' | 'SUPERVISOR' | 'OFFICER';
  userId: string;
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  return (
    <article className="dynamic-workstream-card">
      <header>
        <div>
          <strong>{workstream.agencyName}</strong>
          <small>{workstream.divisionId}</small>
        </div>
        <span className="admin-status admin-status-menunggu">
          {workstream.phase}
        </span>
      </header>
      <p className="admin-muted">
        {workstream.resourceRequirement
          ? `${workstream.resourceRequirement.requiredHeadcount}` +
            ' petugas · estimasi selesai ' +
            `${
              estimatedCompletionLabel(
                workstream.resourceRequirement.submittedAt,
                workstream.resourceRequirement.estimatedDurationMinutes,
              )
            }`
          : 'Menunggu assignment inspeksi'}
      </p>
      {workstream.resourceRequirement?.equipmentNote && (
        <p>
          <strong>Laporan kondisi:</strong>{' '}
          {workstream.resourceRequirement.equipmentNote}
        </p>
      )}
      {role === 'SUPERVISOR' &&
        (workstream.phase === 'WAITING_INSPECTION_ASSIGNMENT' ||
          workstream.phase === 'INSPECTION_ASSIGNED') && (
          <InspectionAssignmentControl
            workstream={workstream}
            onSuccess={onSuccess}
            onError={onError}
          />
        )}
      {role === 'SUPERVISOR' &&
        workstream.phase === 'WAITING_REPAIR_CREW' && (
        <CrewFormationControl
          workstream={workstream}
          onSuccess={onSuccess}
          onError={onError}
        />
      )}
      {role === 'SUPERVISOR' &&
        workstream.phase === 'WAITING_RESULT_REVIEW' && (
        <DynamicReviewControl
          workstream={workstream}
          onSuccess={onSuccess}
          onError={onError}
        />
      )}
      {role === 'OFFICER' && (
        <OfficerDynamicControl
          userId={userId}
          workstream={workstream}
          onSuccess={onSuccess}
          onError={onError}
        />
      )}
      {workstream.crew?.processSlots.some(
        (slot) => slot.mediaIds.length > 0,
      ) && (
        <div className="dynamic-crew-summary">
          <strong>Dokumentasi progres</strong>
          {workstream.crew.processSlots.map(
            (slot) =>
              slot.mediaIds.length > 0 && (
                <div key={slot.slot}>
                  <small>Tahap {slot.slot}</small>
                  <div className="workflow-media-grid">
                    {slot.mediaIds.map((mediaId) => (
                      <PrivateReportImage
                        key={mediaId}
                        reportId={workstream.reportId}
                        mediaId={mediaId}
                      />
                    ))}
                  </div>
                </div>
              ),
          )}
        </div>
      )}
      {workstream.crew && (
        <div className="dynamic-crew-summary">
          <strong>Tim penanganan</strong>
          {workstream.crew.members
            .filter((member) => member.membershipStatus === 'ACTIVE')
            .map((member) => (
              <div
                className="dynamic-member-row"
                key={member.membershipId}
              >
                <span>
                  {member.displayName}
                  {member.crewRole === 'PIC' ? ' · PIC' : ''}
                </span>
                <small>{member.participation.status}</small>
              </div>
            ))}
        </div>
      )}
    </article>
  );
}

/** Renders inspection assignment control for report detail. */
function InspectionAssignmentControl({
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const candidates = useQuery({
    queryKey: ['inspection-candidates', workstream.workstreamId],
    /** Resolves query fn for report detail. */
    queryFn: () => getInspectionCandidates(workstream.workstreamId),
    retry: false,
  });
  const [selected, setSelected] = useState<string[]>(
    workstream.inspectionAssignments.map(
      (assignment) => assignment.resourceId,
    ),
  );
  const [saved, setSaved] = useState(false);
  const mutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () => assignInspectionResources(
      workstream.workstreamId,
      selected,
    ),
    /** Handles success in report detail. */
    onSuccess: async () => {
      setSaved(true);
      await onSuccess('Petugas inspeksi berhasil dikonfirmasi.');
    },
    onError,
  });
  /** Toggles report detail data for the caller. */
  function toggle(resourceId: string, checked: boolean) {
    setSaved(false);
    setSelected((current) =>
      checked
        ? [...current, resourceId]
        : current.filter((id) => id !== resourceId),
    );
  }
  return (
    <div className="dynamic-control">
      <strong>Assignment inspeksi</strong>
      {candidates.isPending && <small>Memuat kandidat...</small>}
      {candidates.isError && (
        <small
          className="admin-error"
          role="alert"
        >
          Daftar petugas tidak dapat dimuat.
        </small>
      )}
      {groupResourcesByDivision(candidates.data?.items ?? []).map(
        ([divisionId, resources]) => (
          <div
            className="dynamic-resource-group"
            key={divisionId}
          >
            <span className="dynamic-resource-group-title">
              {divisionLabel(divisionId)}
            </span>
            {resources.map((candidate) => (
              <label
                className="dynamic-check-row"
                key={candidate.resourceId}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(candidate.resourceId)}
                  onChange={(event) =>
                    toggle(
                      candidate.resourceId,
                      event.target.checked,
                    )
                  }
                />
                <span>{candidate.displayName}</span>
                <small>
                  {candidate.availabilityStatus}{' · '}
                  {candidate.activeAssignmentCount}{' tugas'}
                </small>
              </label>
            ))}
          </div>
        ),
      )}
      {candidates.data?.items.length === 0 && (
        <small>Tidak ada petugas aktif yang tersedia pada Dinas ini.</small>
      )}
      <button
        className="admin-button admin-button-primary"
        type="button"
        disabled={
          mutation.isPending || candidates.isPending ||
            selected.length === 0
        }
        onClick={() => mutation.mutate()}
      >
        {mutation.isPending
          ? 'Menyimpan...'
          : workstream.phase === 'INSPECTION_ASSIGNED'
            ? 'Perbarui inspector'
            : 'Konfirmasi inspector'}
      </button>
      {saved && (
        <small role="status">
          Assignment inspector tersimpan dan tugas sudah diteruskan ke petugas.
        </small>
      )}
    </div>
  );
}

/** Renders officer dynamic control for report detail. */
function OfficerDynamicControl({
  userId,
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  userId: string;
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const inspection = workstream.inspectionAssignments.find(
    (item) => item.userId === userId,
  );
  const crewMember = workstream.crew?.members.find(
    (item) => item.userId === userId &&
      item.membershipStatus === 'ACTIVE',
  );
  const startInspectionMutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () => startDynamicInspection(
      workstream.workstreamId,
    ),
    /** Handles success in report detail. */
    onSuccess: () =>
      onSuccess(
        'Inspeksi dimulai. Silakan laporkan kondisi kerusakan.',
      ),
    onError,
  });
  const acknowledge = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () => acknowledgeDynamicCrew(
      workstream.crew!.crewId,
    ),
    /** Handles success in report detail. */
    onSuccess: () => onSuccess('Tugas penanganan diterima.'),
    onError,
  });
  const participate = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () => startDynamicParticipation(
      workstream.crew!.crewId,
    ),
    /** Handles success in report detail. */
    onSuccess: () => onSuccess('Partisipasi kerja dimulai.'),
    onError,
  });
  const startWork = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () => startDynamicWork(workstream.workstreamId),
    /** Handles success in report detail. */
    onSuccess: () => onSuccess('Pekerjaan dimulai.'),
    onError,
  });

  if (workstream.phase === 'INSPECTION_ASSIGNED' && inspection)
    return (
      <div className="dynamic-control">
        <strong>Tugas inspeksi lapangan</strong>
        <p>
          Periksa kondisi fasilitas di lokasi dan kirim hasil inspeksi kepada
          Supervisor.
        </p>
        <button
          className="admin-button admin-button-primary"
          type="button"
          disabled={startInspectionMutation.isPending}
          onClick={() => startInspectionMutation.mutate()}
        >
          {startInspectionMutation.isPending
            ? 'Memulai...'
            : 'Mulai inspeksi'}
        </button>
      </div>
    );
  if (
    workstream.phase === 'INSPECTION_IN_PROGRESS' &&
      inspection?.role === 'LEAD'
  )
    return (
      <FieldAssessmentForm
        workstream={workstream}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  if (workstream.phase === 'INSPECTION_IN_PROGRESS' && inspection)
    return (
      <p className="admin-demo-note">
        Inspeksi sedang berjalan. Lead inspector akan mengirim laporan kondisi
        kepada Supervisor.
      </p>
    );
  if (workstream.phase === 'WAITING_REPAIR_CREW' && inspection)
    return (
      <p className="admin-demo-note">
        Hasil inspeksi sudah dikirim. Menunggu Supervisor menentukan tim
        penanganan.
      </p>
    );
  if (
    (workstream.phase === 'REPAIR_CREW_ASSIGNED' ||
      workstream.phase === 'REPAIR_REQUIRED') &&
    crewMember
  ) {
    if (crewMember.participation.status === 'ASSIGNED')
      return (
        <div className="dynamic-control">
          <strong>Tugas penanganan</strong>
          <p>
            {workstream.crew?.instructionNote ??
              'Supervisor telah meminta tim memulai penanganan.'}
          </p>
          <button
            className="admin-button admin-button-primary"
            type="button"
            disabled={acknowledge.isPending}
            onClick={() => acknowledge.mutate()}
          >
            {acknowledge.isPending ? 'Menyimpan...' : 'Terima tugas'}
          </button>
        </div>
      );
    if (crewMember.participation.status === 'ACKNOWLEDGED')
      return (
        <div className="dynamic-control">
          <strong>Tugas sudah diterima</strong>
          <button
            className="admin-button admin-button-primary"
            type="button"
            disabled={participate.isPending}
            onClick={() => participate.mutate()}
          >
            {participate.isPending
              ? 'Memulai...'
              : 'Mulai partisipasi'}
          </button>
        </div>
      );
    if (
      crewMember.participation.status === 'ACTIVE' &&
      crewMember.crewRole === 'PIC'
    )
      return (
        <div className="dynamic-control">
          <strong>Siap dikerjakan</strong>
          <button
            className="admin-button admin-button-primary"
            type="button"
            disabled={startWork.isPending}
            onClick={() => startWork.mutate()}
          >
            {startWork.isPending ? 'Memulai...' : 'Mulai pekerjaan'}
          </button>
        </div>
      );
    if (crewMember.participation.status === 'ACTIVE')
      return (
        <p className="admin-demo-note">
          Partisipasi aktif. Menunggu PIC memulai pekerjaan.
        </p>
      );
  }
  if (
    workstream.phase === 'WORK_IN_PROGRESS' &&
      crewMember?.crewRole === 'PIC'
  )
    return (
      <DynamicWorkProgressControl
        workstream={workstream}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  if (workstream.phase === 'WORK_IN_PROGRESS' && crewMember)
    return (
      <p className="admin-demo-note">
        Pekerjaan sedang berlangsung. PIC mencatat progres pekerjaan.
      </p>
    );
  if (workstream.phase === 'WAITING_RESULT_REVIEW' && crewMember)
    return (
      <p className="admin-demo-note">
        Hasil pekerjaan sudah dikirim dan menunggu verifikasi Supervisor.
      </p>
    );
  if (workstream.phase === 'APPROVED')
    return (
      <p
        className="admin-demo-note"
      >Hasil pekerjaan telah disetujui Supervisor.</p>
    );
  return null;
}

/** Renders field assessment form for report detail. */
function FieldAssessmentForm({
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const requiresSkill =
    workstream.priority !== 'SEDANG' &&
      workstream.priority !== 'RENDAH';
  const [condition, setCondition] = useState('');
  const [headcount, setHeadcount] = useState(1);
  const [estimatedCompletion, setEstimatedCompletion] = useState(() =>
    localDateTimeValue(new Date(Date.now() + 2 * 60 * 60 * 1000)),
  );
  const [skillId, setSkillId] = useState('');
  const mutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () =>
      submitFieldAssessment(workstream.workstreamId, {
        requiredHeadcount: headcount,
        estimatedDurationMinutes: Math.ceil(
          (Date.parse(estimatedCompletion) - Date.now()) / 60_000,
        ),
        workZone: 'depok',
        equipmentNote: condition.trim(),
        requiredSkills: skillId
          ? [
              {
                skillId,
                minimumLevel: 'QUALIFIED',
                requiredCount: headcount,
                required: requiresSkill,
              },
            ]
          : [],
      }),
    /** Handles success in report detail. */
    onSuccess: () => onSuccess(
      'Laporan inspeksi dikirim kepada Supervisor.',
    ),
    onError,
  });
  return (
    <form
      className="workflow-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (condition.trim().length < 10)
          return onError(
            new Error('Laporan kondisi minimal 10 karakter.'),
          );
        if (Date.parse(estimatedCompletion) <= Date.now())
          return onError(
            new Error(
              'Estimasi selesai harus berada setelah waktu sekarang.',
            ),
          );
        mutation.mutate();
      }}
    >
      <h3>Laporan hasil inspeksi</h3>
      <label>
        Kondisi dan kerusakan
        <textarea
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
          minLength={10}
          required
        />
      </label>
      <label>
        Jumlah petugas yang dibutuhkan
        <input
          type="number"
          min="1"
          value={headcount}
          onChange={(event) => setHeadcount(
            Number(event.target.value),
          )}
          required
        />
      </label>
      <label>
        Estimasi selesai
        <input
          type="datetime-local"
          min={localDateTimeValue(new Date())}
          value={estimatedCompletion}
          onChange={(event) => setEstimatedCompletion(
            event.target.value,
          )}
          required
        />
      </label>
      <label>
        {requiresSkill
          ? 'Keahlian yang dibutuhkan (wajib)'
          : 'Keahlian yang dibutuhkan (opsional)'}
        <select
          value={skillId}
          onChange={(event) => setSkillId(event.target.value)}
          required={requiresSkill}
        >
          <option value="">
            {requiresSkill
              ? 'Pilih keahlian yang sesuai'
              : 'Tanpa keahlian khusus'}
          </option>
          {ResourceSkillCatalog.map((skill) => (
            <option
              value={skill.id}
              key={skill.id}
            >
              {skill.label}
            </option>
          ))}
        </select>
        <small>
          {requiresSkill
            ? (
              "Untuk laporan Darurat atau Tinggi, tim penanganan harus " +
              "memiliki keahlian ini."
            )
            : (
              "Untuk prioritas Sedang atau Rendah, keahlian boleh " +
              "dikosongkan. "
            ) +
              'Petugas dari divisi lain tetap dapat membantu.'}
        </small>
      </label>
      <button
        className="admin-button admin-button-primary"
        disabled={mutation.isPending}
      >
        {mutation.isPending ? 'Mengirim...' : 'Kirim hasil inspeksi'}
      </button>
    </form>
  );
}

/** Renders dynamic work progress control for report detail. */
function DynamicWorkProgressControl({
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const [lateReason, setLateReason] = useState('');
  const slotMutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: async (
      { slot, files }: { slot: 1 | 2 | 3; files: File[] },
    ) => {
      const phase: WorkEvidencePhase =
        slot === 1 ? 'BEFORE' : slot === 2 ? 'PROCESS' : 'AFTER';
      const mediaIds: string[] = [];
      for (const file of files)
        mediaIds.push((await uploadWorkMedia(file, phase)).mediaId);
      return updateDynamicProcessSlot(
        workstream.workstreamId,
        slot,
        mediaIds,
      );
    },
    /** Handles success in report detail. */
    onSuccess: () => onSuccess('Foto progres pekerjaan tersimpan.'),
    onError,
  });
  const complete = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () =>
      completeDynamicWork(
        workstream.workstreamId,
        lateReason.trim() || null,
      ),
    /** Handles success in report detail. */
    onSuccess: () => onSuccess(
      'Hasil pekerjaan dikirim kepada Supervisor.',
    ),
    onError,
  });
  const slots = workstream.crew?.processSlots ?? [];
  const completeSlots = slots.filter(
    (slot) => slot.evidenceCount > 0,
  ).length;
  return (
    <div className="dynamic-control">
      <strong>Dokumentasi pekerjaan</strong>
      <p>
        Unggah foto sebelum, proses, dan sesudah pekerjaan sebelum mengirim
        hasil.
      </p>
      {slots.map((slot) => (
        <label key={slot.slot}>
          {slot.slot === 1
            ? 'Foto sebelum'
            : slot.slot === 2
              ? 'Foto proses'
              : 'Foto sesudah'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={slotMutation.isPending}
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length) slotMutation.mutate(
                { slot: slot.slot, files },
              );
            }}
          />
          <small>
            {slot.evidenceCount > 0
              ? `${slot.evidenceCount} foto tersimpan`
              : 'Minimal satu foto'}
          </small>
        </label>
      ))}
      <label>
        Alasan keterlambatan (jika ada)
        <textarea
          value={lateReason}
          onChange={(event) => setLateReason(event.target.value)}
        />
      </label>
      <button
        className="admin-button admin-button-primary"
        type="button"
        disabled={complete.isPending || completeSlots < 3}
        onClick={() => complete.mutate()}
      >
        {complete.isPending ? 'Mengirim...' : 'Kirim hasil pekerjaan'}
      </button>
    </div>
  );
}

/** Renders dynamic review control for report detail. */
function DynamicReviewControl({
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const [note, setNote] = useState('');
  const mutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: (decision: 'APPROVE' | 'REQUEST_REPAIR') =>
      reviewDynamicWork(
        workstream.workstreamId,
        decision,
        note.trim() || null,
      ),
    /** Handles success in report detail. */
    onSuccess: (_result, decision) =>
      onSuccess(
        decision === 'APPROVE'
          ? 'Hasil pekerjaan disetujui.'
          : 'Perbaikan dikirim kepada petugas.',
      ),
    onError,
  });
  return (
    <div className="dynamic-control">
      <strong>Verifikasi hasil pekerjaan</strong>
      <label>
        Catatan Supervisor
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <div className="admin-detail-actions">
        <button
          className="admin-button admin-button-primary"
          type="button"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate('APPROVE')}
        >
          Setujui hasil
        </button>
        <button
          className="admin-button admin-button-secondary"
          type="button"
          disabled={mutation.isPending}
          onClick={() => {
            if (!note.trim())
              return onError(
                new Error('Alasan perbaikan wajib diisi.'),
              );
            mutation.mutate('REQUEST_REPAIR');
          }}
        >
          Minta perbaikan
        </button>
      </div>
    </div>
  );
}

/** Renders crew formation control for report detail. */
function CrewFormationControl({
  workstream,
  onSuccess,
  onError,
}: Readonly<{
  workstream: DynamicWorkstreamDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const recommendation = useQuery({
    queryKey: ['crew-recommendations', workstream.workstreamId],
    /** Resolves query fn for report detail. */
    queryFn: () => getCrewRecommendations(workstream.workstreamId),
    retry: false,
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [pic, setPic] = useState('');
  const [instruction, setInstruction] = useState('');
  const [underStaffingReason, setUnderStaffingReason] = useState('');
  const requiredHeadcount = workstream.resourceRequirement?.requiredHeadcount ??
    0;
  const isUnderStaffed = selected.length < requiredHeadcount;
  const skillShortfalls = getSkillCoverageShortfalls(
    selected,
    recommendation.data,
    workstream,
  );
  const needsStaffingException = isUnderStaffed ||
    skillShortfalls.length > 0;
  useEffect(() => {
    if (recommendation.data) {
      setSelected(recommendation.data.recommendedResourceIds);
      setPic(
        recommendation.data.picRecommendation?.resourceId ??
          recommendation.data.recommendedResourceIds[0] ??
          '',
      );
    }
  }, [recommendation.data]);
  const mutation = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () =>
      formDynamicCrew(
        workstream.workstreamId,
        selected,
        pic,
        instruction,
        needsStaffingException ? underStaffingReason : null,
      ),
    /** Handles success in report detail. */
    onSuccess: () =>
      void onSuccess(
        'Perintah pengerjaan dikirim kepada tim petugas.',
      ),
    onError,
  });
  /** Toggles resource. */
  function toggleResource(
    resourceId: string,
    checked: boolean,
  ) {
    setSelected((current) =>
      checked
        ? [...current, resourceId]
        : current.filter((id) => id !== resourceId),
    );
    if (!checked && pic === resourceId) setPic('');
  }
  const submitDisabled =
    mutation.isPending ||
    selected.length === 0 ||
    !pic ||
    !instruction.trim() ||
    (needsStaffingException && !underStaffingReason.trim());
  return (
    <div className="dynamic-control">
      <strong>Tentukan tim penanganan</strong>
      {recommendation.isPending && (
        <small>Menghitung kandidat yang memenuhi syarat...</small>
      )}
      {groupCandidatesByDivision(
        recommendation.data?.candidates ?? [],
      ).map(
        ([divisionId, candidates]) => (
          <div
            className="dynamic-resource-group"
            key={divisionId}
          >
            <span className="dynamic-resource-group-title">
              {divisionLabel(divisionId)}
            </span>
            {candidates.map((candidate) => (
              <label
                className={`dynamic-check-row${candidate.eligible
                  ? ''
                  : ' is-ineligible'}`}
                key={candidate.resource.resourceId}
              >
                <input
                  type="checkbox"
                  disabled={!candidate.eligible}
                  checked={selected.includes(
                    candidate.resource.resourceId,
                  )}
                  onChange={(event) =>
                    toggleResource(
                      candidate.resource.resourceId,
                      event.target.checked,
                    )
                  }
                />
                <span>{candidate.resource.displayName}</span>
                <small>
                  {candidate.eligible
                    ? `${
                      candidate.recommended
                        ? 'Direkomendasikan'
                        : 'Alternatif'
                    } · ${
                      candidate.resource.activeAssignmentCount
                    } tugas`
                    : candidate.eligibilityReasons.join(', ')}
                </small>
              </label>
            ))}
          </div>
        ),
      )}
      {needsStaffingException && (
        <div className="dynamic-staffing-warning">
          <strong>Tim belum memenuhi kebutuhan inspeksi</strong>
          {isUnderStaffed && (
            <span>
              Jumlah tim: {selected.length} dari {requiredHeadcount} petugas.
            </span>
          )}
          {skillShortfalls.map((item) => (
            <span key={item.skillId}>
              Skill {item.skillId.replaceAll('_', ' ')}{': '}
              {item.covered}{' dari '}
              {item.required}
              {' petugas.'}
            </span>
          ))}
          <small>
            Isi alasan pengecualian untuk melanjutkan dengan personel yang
            tersedia.
          </small>
        </div>
      )}
      <div className="dynamic-crew-fields">
        <label>
          <span>PIC</span>
          <select
            value={pic}
            onChange={(event) => setPic(event.target.value)}
            required
          >
            <option value="">Pilih PIC</option>
            {recommendation.data?.candidates
              .filter(
                (candidate) =>
                  selected.includes(candidate.resource.resourceId) &&
                  candidate.resource.picEligible,
              )
              .map((candidate) => (
                <option
                  value={candidate.resource.resourceId}
                  key={candidate.resource.resourceId}
                >
                  {candidate.resource.displayName}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>Instruksi kerja</span>
          <textarea
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            required
            placeholder="Tuliskan arahan pekerjaan untuk tim"
          />
        </label>
        {needsStaffingException && (
          <label>
            <span>Alasan kekurangan petugas / skill</span>
            <textarea
              value={underStaffingReason}
              onChange={(event) => setUnderStaffingReason(
                event.target.value,
              )}
              required
              placeholder={(
                "Contoh: petugas lain sedang menangani laporan prioritas " +
                "tinggi"
              )}
            />
          </label>
        )}
      </div>
      <button
        className="admin-button admin-button-primary"
        type="button"
        disabled={submitDisabled}
        onClick={() => mutation.mutate()}
      >
        {mutation.isPending
          ? 'Mengirim...'
          : 'Perintahkan pengerjaan'}
      </button>
    </div>
  );
}

/** Groups resources by division. */
function groupResourcesByDivision(
  resources: FieldResourceDto[],
): Array<[string, FieldResourceDto[]]> {
  const groups = new Map<string, FieldResourceDto[]>();
  for (const resource of resources)
    groups.set(resource.organizationalUnitId, [
      ...(groups.get(resource.organizationalUnitId) ?? []),
      resource,
    ]);
  return [...groups.entries()];
}

/** Groups candidates by division. */
function groupCandidatesByDivision(
  candidates: CrewCandidateDto[],
): Array<[string, CrewCandidateDto[]]> {
  const groups = new Map<string, CrewCandidateDto[]>();
  for (const candidate of candidates)
    groups.set(candidate.resource.organizationalUnitId, [
      ...(groups.get(candidate.resource.organizationalUnitId) ?? []),
      candidate,
    ]);
  return [...groups.entries()];
}

/** Formats division for display. */
function divisionLabel(divisionId: string): string {
  const labels: Record<string, string> = {
    jalan: 'Pemeliharaan jalan',
    drainase: 'Drainase',
    penerangan: 'Penerangan jalan',
    rambu: 'Rambu dan lalu lintas',
    taman: 'Pertamanan',
    kebersihan: 'Kebersihan',
    darurat: 'Penanganan darurat',
  };
  return labels[divisionId] ?? divisionId;
}

/** Returns skill coverage shortfalls. */
function getSkillCoverageShortfalls(
  selected: string[],
  recommendation: CrewRecommendationResponseDto | undefined,
  workstream: DynamicWorkstreamDto,
) {
  const selectedResources =
    recommendation?.candidates
      .filter(
        (candidate) => selected.includes(
          candidate.resource.resourceId,
        ),
      )
      .map((candidate) => candidate.resource) ?? [];
  return (workstream.resourceRequirement?.requiredSkills ?? [])
    .filter((requirement) => requirement.required)
    .map((requirement) => {
      const minimumRank = requirement.minimumLevel === 'EXPERT'
        ? 2
        : 1;
      const covered = selectedResources.filter((resource) =>
        resource.skills.some(
          (skill) =>
            skill.skillId === requirement.skillId &&
            (skill.qualificationStatus === 'QUALIFIED' ||
              skill.qualificationStatus === 'EXPERT') &&
            (skill.skillLevel === 'EXPERT' ? 2 : 1) >= minimumRank &&
            (!skill.validUntil || Date.parse(
              skill.validUntil,
            ) >= Date.now()),
        ),
      ).length;
      return {
        skillId: requirement.skillId,
        covered,
        required: requirement.requiredCount,
      };
    })
    .filter((item) => item.covered < item.required);
}

/** Renders officer actions for report detail. */
function OfficerActions({
  status,
  reportId,
  onSuccess,
  onError,
}: Readonly<{
  status: string;
  reportId: string;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const transition = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: () =>
      status === 'DIJADWALKAN'
        ? startInspection(reportId)
        : startHandling(reportId),
    /** Handles success in report detail. */
    onSuccess: () =>
      onSuccess(
        status === 'DIJADWALKAN'
          ? 'Pemeriksaan dimulai.'
          : 'Penanganan dimulai.',
      ),
    onError,
  });
  if (status === 'DIJADWALKAN' || status === 'PEMERIKSAAN_LAPANGAN')
    return (
      <div className="admin-detail-actions">
        <button
          className="admin-button admin-button-primary"
          disabled={transition.isPending}
          onClick={() => transition.mutate()}
        >
          {transition.isPending
            ? 'Memproses...'
            : status === 'DIJADWALKAN'
              ? 'Mulai pemeriksaan'
              : 'Mulai penanganan'}
        </button>
      </div>
    );
  if (status === 'SEDANG_DITANGANI' || status === 'PERLU_PERBAIKAN')
    return (
      <WorkSubmissionForm
        reportId={reportId}
        revision={status === 'PERLU_PERBAIKAN'}
        onSuccess={onSuccess}
        onError={onError}
      />
    );
  return null;
}

/** Renders work submission form for report detail. */
function WorkSubmissionForm({
  reportId,
  revision,
  onSuccess,
  onError,
}: Readonly<{
  reportId: string;
  revision: boolean;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  // Berkas diunggah sebagai object privat sebelum ID-nya dipakai dalam
  // submission versi baru.
  const [note, setNote] = useState('');
  const [
    files,
    setFiles,
  ] = useState<Record<WorkEvidencePhase, File[]>>({
    BEFORE: [],
    PROCESS: [],
    AFTER: [],
  });
  const submit = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: async () => {
      const uploaded = [];
      for (const phase of ['BEFORE', 'PROCESS', 'AFTER'] as const)
        for (const [index, file] of files[phase].entries()) {
          const media = await uploadWorkMedia(file, phase);
          uploaded.push(
            {
              mediaId: media.mediaId,
              phase,
              sortOrder: index + 1,
            },
          );
        }
      return submitWorkResult(
        reportId,
        note,
        uploaded,
      );
    },
    /** Handles success in report detail. */
    onSuccess: () =>
      onSuccess(
        revision
          ? 'Hasil perbaikan berhasil dikirim.'
          : 'Hasil pekerjaan berhasil dikirim.',
      ),
    onError,
  });
  /** Resolves choose for report detail. */
  function choose(
    phase: WorkEvidencePhase,
    list: FileList | null,
  ) {
    const selected = list ? Array.from(list) : [];
    if (phase === 'PROCESS' && selected.length > MAX_PROCESS_PHOTOS) {
      onError(
        new Error(
          `Maksimal ${MAX_PROCESS_PHOTOS} foto proses dapat dipilih.`,
        ),
      );
    }
    setFiles((current) => ({
      ...current,
      [phase]: selected.slice(
        0,
        phase === 'PROCESS' ? MAX_PROCESS_PHOTOS : selected.length,
      ),
    }));
  }
  return (
    <form
      className="workflow-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (files.AFTER.length === 0)
          return onError(
            new Error(
              'Minimal satu foto sesudah pekerjaan wajib dipilih.',
            ),
          );
        submit.mutate();
      }}
    >
      <h3>{revision
        ? 'Kirim ulang hasil perbaikan'
        : 'Dokumentasi pekerjaan'}</h3>
      {(['BEFORE', 'PROCESS', 'AFTER'] as const).map((phase) => (
        <label key={phase}>
          {phase === 'BEFORE'
            ? 'Sebelum'
            : phase === 'PROCESS'
              ? 'Proses (maks. 3)'
              : 'Sesudah *'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => choose(phase, event.target.files)}
            required={phase === 'AFTER'}
          />
          <small>
            {files[phase].length
              ? `${files[phase].length} foto dipilih`
              : phase === 'AFTER'
                ? 'Minimal satu foto'
                : phase === 'PROCESS'
                  ? 'Opsional, maksimal 3 foto'
                  : 'Opsional'}
          </small>
        </label>
      ))}
      <label>
        Catatan hasil
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          required
        />
      </label>
      <button
        className="admin-button admin-button-primary"
        disabled={submit.isPending}
      >
        {submit.isPending
          ? 'Mengunggah dan mengirim...'
          : revision
            ? 'Kirim ulang hasil'
            : 'Kirim hasil pekerjaan'}
      </button>
    </form>
  );
}

/** Renders supervisor actions for report detail. */
function SupervisorActions({
  submission,
  onSuccess,
  onError,
}: Readonly<{
  submission: WorkSubmissionDto;
  onSuccess: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}>) {
  const [note, setNote] = useState('');
  const review = useMutation({
    /** Resolves mutation fn for report detail. */
    mutationFn: (decision: 'APPROVE' | 'REQUEST_REPAIR') =>
      reviewWorkResult(
        submission.submissionId,
        decision,
        note,
      ),
    /** Handles success in report detail. */
    onSuccess: (_data, decision) =>
      onSuccess(
        decision === 'APPROVE'
          ? 'Hasil pekerjaan disetujui.'
          : 'Permintaan perbaikan dikirim.',
      ),
    onError,
  });
  /** Submits report detail data for the caller. */
  function submit(
    event: FormEvent,
    decision: 'APPROVE' | 'REQUEST_REPAIR',
  ) {
    event.preventDefault();
    if (decision === 'REQUEST_REPAIR' && !note.trim())
      return onError(new Error('Alasan perbaikan wajib diisi.'));
    review.mutate(decision);
  }
  return (
    <form className="workflow-form">
      <h3>Verifikasi hasil pekerjaan</h3>
      <p>Bandingkan dokumentasi sebelum menyetujui hasil.</p>
      <label>
        Alasan / catatan
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <div className="admin-detail-actions">
        <button
          className="admin-button admin-button-primary"
          disabled={review.isPending}
          onClick={(event) => submit(event, 'APPROVE')}
        >
          Setujui hasil
        </button>
        <button
          className="admin-button admin-button-secondary"
          disabled={review.isPending}
          onClick={(event) => submit(event, 'REQUEST_REPAIR')}
        >
          Minta perbaikan
        </button>
      </div>
    </form>
  );
}

/** Renders work history for report detail. */
function WorkHistory({
  reportId,
  submissions,
}: Readonly<{ reportId: string; submissions: WorkSubmissionDto[] }>) {
  if (submissions.length === 0) return null;
  return (
    <section className="admin-card admin-detail-section">
      <h2>Dokumentasi pekerjaan</h2>
      <div className="work-submission-list">
        {[...submissions].reverse().map((submission) => (
          <article key={submission.submissionId}>
            <header>
              <strong>Versi {submission.version}</strong>
              <time>{formatDateTime(submission.submittedAt)}</time>
            </header>
            <p>{submission.resultNote}</p>
            {(['BEFORE', 'PROCESS', 'AFTER'] as const).map((phase) => (
              <div
                key={phase}
                className="work-evidence-group"
              >
                <strong>
                  {phase === 'BEFORE'
                    ? 'Sebelum'
                    : phase === 'PROCESS'
                      ? 'Proses'
                      : 'Sesudah'}
                </strong>
                <div className="workflow-media-grid">
                  {submission.media
                    .filter((item) => item.phase === phase)
                    .map((item) => (
                      <PrivateReportImage
                        key={item.mediaId}
                        reportId={reportId}
                        mediaId={item.mediaId}
                      />
                    ))}
                  {!submission.media.some(
                    (item) => item.phase === phase,
                  ) && (
                    <span className="admin-muted">Tidak ada foto</span>
                  )}
                </div>
              </div>
            ))}
            {submission.review && (
              <p className="work-review-note">
                <strong>
                  {submission.review.decision === 'APPROVE'
                    ? 'Disetujui'
                    : 'Perbaikan diminta'}
                  :
                </strong>{' '}
                {submission.review.note ?? 'Tanpa catatan'}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

/** Renders private report image for report detail. */
function PrivateReportImage({
  reportId,
  mediaId,
}: Readonly<{ reportId: string; mediaId: string }>) {
  const media = useQuery({
    queryKey: ['internal-media', reportId, mediaId],
    /** Resolves query fn for report detail. */
    queryFn: () => getInternalMedia(reportId, mediaId),
    retry: false,
  });
  if (media.isPending) return <span
    className="admin-muted"
  >Memuat foto...</span>;
  if (media.isError)
    return <span className="admin-error">Foto tidak tersedia</span>;
  return (
    <img
      src={`data:${media.data.mimeType};base64,${media.data.bytesBase64}`}
      alt="Dokumentasi fasilitas"
      loading="lazy"
    />
  );
}

/** Formats date time. */
function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

/** Formats a date and time for a local date-time input. */
function localDateTimeValue(value: Date): string {
  const offset = value.getTimezoneOffset() * 60_000;
  return new Date(
    value.getTime() - offset,
  ).toISOString().slice(0, 16);
}

/** Formats estimated completion for display. */
function estimatedCompletionLabel(
  submittedAt: string,
  durationMinutes: number,
): string {
  return formatDateTime(
    new Date(
      Date.parse(submittedAt) + durationMinutes * 60_000,
    ).toISOString(),
  );
}

/** Checks whether the input qualifies as admin report. */
function isAdminReport(report: InternalReport): report is AdminReportDto {
  return 'reporter' in report;
}
