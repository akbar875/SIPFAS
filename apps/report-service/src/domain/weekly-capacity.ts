import {
  DomainError,
  type ReportPriority,
} from '@sipfas/shared-types';
export interface WeeklyCapacityPolicy {
  weeklyUnits: number;
  reserveP3: number;
  reserveP4: number;
  surgeUnits: number;
  surgeUntil: string | null;
  approvalReference: string;
}
export interface CapacityBooking {
  agencyId: string;
  week: string;
  workstreamId: string;
  priority: ReportPriority;
  units: number;
}
/** Determines the week used to measure available field capacity. */
export function capacityWeek(now: string): string {
  const date = new Date(Date.parse(now) + 7 * 3600000);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
/** Validates reserve weekly capacity input used by weekly capacity. */
export function reserveWeeklyCapacity(
  bookings: CapacityBooking[],
  policy: WeeklyCapacityPolicy,
  booking: Omit<CapacityBooking, 'week'>,
  now: string,
): void {
  const week = capacityWeek(now);
  const current = bookings.filter(
    (item) => item.agencyId === booking.agencyId && item.week === week,
  );
  const existing = current.find(
    (item) => item.workstreamId === booking.workstreamId,
  );
  const extra = Math.max(0, booking.units - (existing?.units ?? 0));
  if (!extra) return;
  const used = current.reduce((
    sum,
    item,
  ) => sum + item.units, 0);
  /** Resolves used priority for weekly capacity. */
  const usedPriority = (priority: ReportPriority) =>
    current
      .filter((item) => item.priority === priority)
      .reduce((sum, item) => sum + item.units, 0);
  const protectP3 =
    booking.priority === 'SEDANG'
      ? 0
      : Math.max(0, policy.reserveP3 - usedPriority('SEDANG'));
  const protectP4 =
    booking.priority === 'RENDAH'
      ? 0
      : Math.max(0, policy.reserveP4 - usedPriority('RENDAH'));
  const surge =
    policy.approvalReference &&
    policy.surgeUntil &&
    Date.parse(policy.surgeUntil) > Date.parse(now)
      ? policy.surgeUnits
      : 0;
  if (
    used + extra + protectP3 + protectP4 > policy.weeklyUnits + surge
  )
    throw new DomainError(
      'CAPACITY_RESERVATION_REQUIRED',
      'Kapasitas mingguan tidak cukup tanpa mengambil cadangan P3/P4. ' +
        'Supervisor perlu mengatur jadwal atau meminta penambahan ' +
        'kapasitas yang disetujui.',
    );
  if (existing) existing.units += extra;
  else bookings.push({ ...booking, week });
}
