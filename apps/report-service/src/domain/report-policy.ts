import {
  ForbiddenError,
  InvalidReportTransitionError,
  type Role,
  type ReportStatus,
} from '@sipfas/shared-types';

const assignableStatuses: readonly ReportStatus[] = [
  'DIALIHKAN_KE_INSTANSI',
  'DIJADWALKAN',
];
const priorityStatuses: readonly ReportStatus[] = [
  'TERVERIFIKASI',
  'DIALIHKAN_KE_INSTANSI',
  'DIJADWALKAN',
];
const terminalStatuses: readonly ReportStatus[] = [
  'SELESAI',
  'DITOLAK',
];

const transitionMatrix: Partial<
  Record<ReportStatus, Partial<Record<Role, readonly ReportStatus[]>>>
> = {
  MENUNGGU_VERIFIKASI: {
    ADMIN: ['MENUNGGU_INFORMASI', 'TERVERIFIKASI', 'DITOLAK'],
  },
  MENUNGGU_INFORMASI: { ADMIN: ['TERVERIFIKASI', 'DITOLAK'] },
  TERVERIFIKASI: { ADMIN: ['DIALIHKAN_KE_INSTANSI'] },
  DIALIHKAN_KE_INSTANSI: {
    ADMIN: ['DIJADWALKAN'],
    SUPERVISOR: ['SELESAI'],
  },
  DIJADWALKAN: {
    OFFICER: ['PEMERIKSAAN_LAPANGAN'],
    SUPERVISOR: ['SELESAI'],
  },
  DIBUKA_KEMBALI: {
    OFFICER: ['PEMERIKSAAN_LAPANGAN', 'SEDANG_DITANGANI'],
  },
  PERLU_PERBAIKAN: {
    OFFICER: ['MENUNGGU_VERIFIKASI_HASIL'],
    SUPERVISOR: ['SELESAI'],
  },
  PEMERIKSAAN_LAPANGAN: {
    OFFICER: ['SEDANG_DITANGANI'],
    SUPERVISOR: ['SELESAI'],
  },
  SEDANG_DITANGANI: {
    OFFICER: ['MENUNGGU_VERIFIKASI_HASIL'],
    SUPERVISOR: ['SELESAI'],
  },
  MENUNGGU_VERIFIKASI_HASIL: {
    SUPERVISOR: ['SELESAI', 'PERLU_PERBAIKAN'],
  },
  MENUNGGU_EVALUASI: {
    SUPERVISOR: ['SELESAI', 'DIBUKA_KEMBALI'],
  },
};

export class ReportPolicy {
  /** Checks whether the current value is terminal. */
  isTerminal(status: ReportStatus): boolean {
    return terminalStatuses.includes(status);
  }

  /** Rejects requests without permission to create. */
  assertCanCreate(actor: { authenticated: boolean; role: Role }): void {
    if (actor.authenticated || actor.role !== 'PUBLIC') {
      throw new ForbiddenError(
        (
          "Laporan publik hanya dapat dibuat oleh actor publik tanpa sesi " +
          "internal."
        ),
      );
    }
  }

  /** Rejects requests without permission to transition. */
  assertCanTransition(
    role: Role,
    currentStatus: ReportStatus,
    nextStatus: ReportStatus,
  ): void {
    const allowed = transitionMatrix[currentStatus]?.[role] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new InvalidReportTransitionError(
        currentStatus,
        nextStatus,
      );
    }
  }

  /** Rejects requests without permission to set priority. */
  assertCanSetPriority(
    role: Role,
    status: ReportStatus,
  ): void {
    if (role !== 'ADMIN' || !priorityStatuses.includes(status)) {
      throw new ForbiddenError(
        'Priority laporan tidak dapat diubah oleh actor ini.',
      );
    }
  }

  /** Rejects requests without permission to complete aggregate. */
  assertCanCompleteAggregate(
    role: Role,
    status: ReportStatus,
  ): void {
    const dynamicStatuses: readonly ReportStatus[] = [
      'DIALIHKAN_KE_INSTANSI',
      'DIJADWALKAN',
      'PEMERIKSAAN_LAPANGAN',
      'SEDANG_DITANGANI',
      'MENUNGGU_VERIFIKASI_HASIL',
      'PERLU_PERBAIKAN',
    ];
    if (role !== 'SUPERVISOR' || !dynamicStatuses.includes(status)) {
      throw new ForbiddenError(
        'Aggregate report belum dapat diselesaikan oleh actor ini.',
      );
    }
  }

  /** Rejects requests without permission to assign. */
  assertCanAssign(role: Role, status: ReportStatus): void {
    if (role !== 'ADMIN' || !assignableStatuses.includes(status)) {
      throw new ForbiddenError(
        'Laporan belum siap untuk assignment.',
      );
    }
  }
}
