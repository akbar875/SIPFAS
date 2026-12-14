import {
  describe,
  it,
  expect,
} from 'vitest';
import {
  capacityWeek,
  reserveWeeklyCapacity,
  type CapacityBooking,
  type WeeklyCapacityPolicy,
} from '../src/index.js';
const policy: WeeklyCapacityPolicy = {
  weeklyUnits: 6,
  reserveP3: 2,
  reserveP4: 1,
  surgeUnits: 0,
  surgeUntil: null,
  approvalReference: 'SK kapasitas pengujian',
};
const now = '2026-10-20T01:00:00Z';
describe('weekly reserved capacity', () => {
  it('uses Monday in WIB even across the UTC day boundary', () => {
    expect(capacityWeek('2026-10-18T18:00:00Z')).toBe('2026-10-19');
    expect(capacityWeek('2026-10-18T16:59:59Z')).toBe('2026-10-12');
  });
  it(
    'protects P3/P4 capacity from urgent assignments and consumes ' +
      'reservations for their own group',
    () => {
      const ledger: CapacityBooking[] = [];
      reserveWeeklyCapacity(
        ledger,
        policy,
        {
          agencyId: 'pupr',
          workstreamId: 'urgent',
          priority: 'DARURAT',
          units: 3,
        },
        now,
      );
      expect(() =>
        reserveWeeklyCapacity(
          ledger,
          policy,
          {
            agencyId: 'pupr',
            workstreamId: 'urgent2',
            priority: 'TINGGI',
            units: 1,
          },
          now,
        ),
      ).toThrow('cadangan P3/P4');
      expect(ledger).toHaveLength(1);
      reserveWeeklyCapacity(
        ledger,
        policy,
        {
          agencyId: 'pupr',
          workstreamId: 'standard',
          priority: 'SEDANG',
          units: 2,
        },
        now,
      );
      reserveWeeklyCapacity(
        ledger,
        policy,
        {
          agencyId: 'pupr',
          workstreamId: 'low',
          priority: 'RENDAH',
          units: 1,
        },
        now,
      );
      expect(ledger.reduce((sum, b) => sum + b.units, 0)).toBe(6);
      reserveWeeklyCapacity(
        ledger,
        policy,
        {
          agencyId: 'pupr',
          workstreamId: 'low',
          priority: 'RENDAH',
          units: 1,
        },
        now,
      );
      expect(ledger).toHaveLength(3);
    },
  );
  it((
    "allows only current approved surge capacity and isolates agency/week " +
    "ledgers"
  ), () => {
    const ledger: CapacityBooking[] = [];
    const booking = {
      agencyId: 'pupr',
      workstreamId: 'urgent',
      priority: 'DARURAT' as const,
      units: 4,
    };
    expect(() =>
      reserveWeeklyCapacity(
        ledger,
        {
          ...policy,
          surgeUnits: 1,
          surgeUntil: '2026-10-19T00:00:00Z',
        },
        booking,
        now,
      ),
    ).toThrow();
    reserveWeeklyCapacity(
      ledger,
      {
        ...policy,
        surgeUnits: 1,
        surgeUntil: '2026-10-21T00:00:00Z',
      },
      booking,
      now,
    );
    reserveWeeklyCapacity(
      ledger,
      policy,
      {
        ...booking,
        agencyId: 'dishub',
        units: 3,
      },
      now,
    );
    reserveWeeklyCapacity(
      ledger,
      policy,
      { ...booking, units: 3 },
      '2026-10-26T01:00:00Z',
    );
    expect(ledger).toHaveLength(3);
  });
});
