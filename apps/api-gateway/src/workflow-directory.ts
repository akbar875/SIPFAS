import {
  DomainError,
  ForbiddenError,
  ValidationError,
  type ActorContext,
} from '@sipfas/shared-types';
import { OperationsStore } from './operations-store.js';
import {
  releaseApproved,
  type ReleaseEvidence,
} from './release-gates.js';

export interface WorkflowDepartment {
  id: string;
  name: string;
  teams: Array<{ id: string; name: string }>;
}

// Baseline master data untuk inisialisasi; perubahan disimpan melalui
// OperationsStore.
export const developmentDepartments: WorkflowDepartment[] = [
  {
    id: 'pupr',
    name: 'Dinas PUPR',
    teams: [
      { id: 'jalan', name: 'Pemeliharaan jalan' },
      { id: 'drainase', name: 'Drainase' },
    ],
  },
  {
    id: 'dishub',
    name: 'Dinas Perhubungan',
    teams: [
      { id: 'penerangan', name: 'Penerangan jalan' },
      { id: 'rambu', name: 'Rambu dan lalu lintas' },
    ],
  },
  {
    id: 'dlh',
    name: 'Dinas Lingkungan Hidup',
    teams: [
      { id: 'taman', name: 'Pertamanan' },
      { id: 'kebersihan', name: 'Kebersihan' },
    ],
  },
  {
    id: 'bpbd',
    name: 'BPBD',
    teams: [{ id: 'darurat', name: 'Penanganan darurat' }],
  },
];

export class WorkflowDirectory {
  /**
   * Initializes the dependencies and starting state for workflow directory.
   */
  constructor(
    private readonly store: OperationsStore = new OperationsStore(),
  ) {}
  /**
   * Loads the current workflow catalog used for routing and assignments.
   */
  async catalog() {
    return this.store.get<Catalog>('CATALOG:main', defaultCatalog);
  }

  /** Checks whether the configured workflow allows new reports. */
  async intakeOpen(): Promise<boolean> {
    if (
      (process.env.SIPFAS_ENVIRONMENT ??
        process.env.NODE_ENV) !== 'production'
    )
      return true;
    if (process.env.PUBLIC_REPORTS_ENABLED !== 'true')
      return false;
    const catalog = await this.catalog();
    if (catalog.version === 0 || !catalog.value.pilot)
      return false;
    const security = await this.store.get<{
      entries: ReleaseEvidence[]
    }>(
      'SECURITY:main',
      {
        entries: [],
      },
    );
    return releaseApproved(security.value.entries);
  }

  /** Rejects values that fail the routing check. */
  async assertRouting(
    departmentId: string,
    teamId: string,
  ): Promise<void> {
    const department = (await this.catalog()).value.departments.find(
      (item) => item.id === departmentId,
    );
    if (!department) throw new ValidationError(
      'Instansi tujuan tidak dikenali.',
    );
    if (!department.teams.some((item) => item.id === teamId))
      throw new ValidationError(
        'Bidang tidak termasuk instansi tujuan.',
      );
  }

  /** Saves workflow directory data for the caller. */
  async save(
    actor: ActorContext,
    input: unknown,
    version: number,
  ) {
    if (
      !actor.authenticated || actor.role !== 'ADMIN' ||
        actor.scope !== 'GLOBAL'
    )
      throw new ForbiddenError();
    const value = validateCatalog(input);
    const current = (await this.catalog()).value;
    if (
      current.categories.some(
        (category) => !value.categories.some(
          (item) => item.id === category.id,
        ),
      ) ||
      current.departments.some(
        (department) =>
          !value.departments.some(
            (item) =>
              item.id === department.id &&
              department.teams.every((team) =>
                item.teams.some(
                  (candidate) => candidate.id === team.id,
                ),
              ),
          ),
      )
    )
      throw new ValidationError(
        'Kode kategori, instansi, dan bidang yang sudah ada harus ' +
          'dipertahankan. Nonaktifkan kategori untuk menutup pengajuan ' +
          'baru.',
      );
    return this.store.put(
      'CATALOG:main',
      value,
      version,
      actor,
      'CATALOG_UPDATED',
    );
  }

  /** Rejects values that fail the submission check. */
  async assertSubmission(
    categoryId: string,
    latitude: number,
    longitude: number,
  ) {
    const { value } = await this.catalog();
    if (!(await this.intakeOpen()))
      throw new DomainError(
        'PUBLIC_INTAKE_CLOSED',
        'Penerimaan laporan publik belum dibuka atau gate rilis belum lengkap.',
      );
    const category = value.categories.find(
      (item) => item.id === categoryId,
    );
    if (category ? !category.active : !value.allowCustomCategories)
      throw new ValidationError('Kategori laporan tidak tersedia.');
    if (
      value.pilot &&
      (longitude < value.pilot.west ||
        longitude > value.pilot.east ||
        latitude < value.pilot.south ||
        latitude > value.pilot.north)
    )
      throw new ValidationError(
        'Lokasi berada di luar wilayah uji coba layanan.',
      );
    if (
      value.pilot?.categoryIds.length &&
      !value.pilot.categoryIds.includes(categoryId)
    )
      throw new ValidationError(
        'Kategori belum dibuka pada uji coba ini.',
      );
  }
}

export interface Catalog {
  departments: WorkflowDepartment[];
  categories: Array<{
    id: string;
    name: string;
    departmentId: string;
    active: boolean;
  }>;
  allowCustomCategories: boolean;
  pilot: null | {
    name: string;
    west: number;
    south: number;
    east: number;
    north: number;
    categoryIds: string[];
  };
}
const categorySeeds = [
  'jalan-berlubang',
  'jalan-rusak-retak',
  'trotoar-rusak',
  'drainase-tersumbat',
  'drainase-rusak-terbuka',
  'jembatan',
  'lampu-jalan',
  'lampu-lalu-lintas',
  'rambu-halte',
  'marka-zebra-cross',
  'pagar-pengaman-jalan',
  'taman-kota',
  'fasilitas-bermain',
  'tempat-sampah-umum',
  'toilet-umum',
  'fasilitas-difabel',
  'fasilitas-parkir-umum',
  'pohon-ruang-hijau',
  'lampu-jalan-rusak',
  'taman-rusak',
  'fasilitas-lainnya',
];
export const defaultCatalog: Catalog = {
  departments: developmentDepartments,
  categories: categorySeeds.map((id, index) => ({
    id,
    name: id.replaceAll('-', ' '),
    departmentId:
      index < 6
        ? 'pupr'
        : index < 11 || id === 'lampu-jalan-rusak' ||
          id === 'fasilitas-parkir-umum'
          ? 'dishub'
          : 'dlh',
    active: true,
  })),
  allowCustomCategories: true,
  pilot: null,
};

/** Reads the text needed to build the workflow configuration. */
function text(value: unknown, max = 100): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= max &&
    !/[\p{Cc}<>]/u.test(value)
  );
}
/** Exposes the stable identifier used to reference this record. */
function id(value: unknown): value is string {
  return text(value, 80) && /^[a-z0-9][a-z0-9-]*$/.test(value);
}
/** Validates catalog. */
export function validateCatalog(input: unknown): Catalog {
  const value = input as Catalog;
  if (
    !value ||
    !Array.isArray(value.departments) ||
    value.departments.length < 1 ||
    value.departments.length > 100 ||
    !Array.isArray(value.categories) ||
    value.categories.length > 200 ||
    typeof value.allowCustomCategories !== 'boolean'
  )
    throw new ValidationError('Master data tidak valid.');
  if (
    value.departments.some(
      (item) =>
        !item ||
        !id(item.id) ||
        !text(item.name) ||
        !Array.isArray(item.teams) ||
        !item.teams.length ||
        item.teams.length > 50 ||
        item.teams.some(
          (team) => !team || !id(team.id) || !text(team.name),
        ) ||
        new Set(
          item.teams.map((team) => team.id),
        ).size !== item.teams.length,
    )
  )
    throw new ValidationError('Instansi atau bidang tidak valid.');
  if (
    new Set(value.departments.map((item) => item.id)).size !==
      value.departments.length ||
    new Set(value.categories.map((item) => item?.id)).size !==
      value.categories.length
  )
    throw new ValidationError('ID master data harus unik.');
  if (
    value.categories.some(
      (item) =>
        !item ||
        !id(item.id) ||
        !text(item.name) ||
        typeof item.active !== 'boolean' ||
        !value.departments.some(
          (department) => department.id === item.departmentId,
        ),
    )
  )
    throw new ValidationError(
      'Kategori atau instansi rujukan tidak valid.',
    );
  if (value.pilot !== null) {
    const p = value.pilot;
    if (
      !p ||
      !text(p.name) ||
      ![
        p.west,
        p.east,
        p.south,
        p.north,
      ].every(Number.isFinite) ||
      p.west < -180 ||
      p.east > 180 ||
      p.south < -90 ||
      p.north > 90 ||
      p.west >= p.east ||
      p.south >= p.north ||
      !Array.isArray(p.categoryIds) ||
      p.categoryIds.some(
        (category) =>
          !value.categories.some(
            (item) => item.id === category && item.active,
          ),
      )
    )
      throw new ValidationError(
        'Batas wilayah atau kategori uji coba tidak valid.',
      );
  }
  // Whitelist stored fields so clients cannot inject privileged
  // configuration.
  return {
    departments: value.departments.map(({
      id,
      name,
      teams,
    }) => ({
      id,
      name,
      teams: teams.map(({ id, name }) => ({ id, name })),
    })),
    categories: value.categories.map((
      {
        id,
        name,
        departmentId,
        active,
      },
    ) => ({
      id,
      name,
      departmentId,
      active,
    })),
    allowCustomCategories: value.allowCustomCategories,
    pilot: value.pilot
      ? {
          name: value.pilot.name,
          west: value.pilot.west,
          east: value.pilot.east,
          south: value.pilot.south,
          north: value.pilot.north,
          categoryIds: [...new Set(value.pilot.categoryIds)],
        }
      : null,
  };
}
