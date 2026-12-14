import {
  describe,
  expect,
  it,
} from 'vitest';
import type { PublicReportDto } from '@sipfas/shared-types';
import {
  HmacRecoveryCodeHasher,
  InMemoryRecoveryChallengeRepository,
  InMemoryRecoveryCodeDelivery,
  InMemoryRecoveryGrantRepository,
  SecureRecoveryCodeGenerator,
  StartTrackingRecoveryService,
  VerifyTrackingRecoveryService,
  UnavailableRecoveryCodeDelivery,
  createInMemoryTrackingRuntime,
} from '../src/index.js';

/** Resolves public report for tracking recovery. */
const publicReport = (reportId: string): PublicReportDto => ({
  reportId,
  reportNumber: 'LP-2026-000001',
  categoryId: 'jalan',
  status: 'TERVERIFIKASI',
  description: 'Laporan fasilitas umum untuk pengujian recovery.',
  address: 'Jl. Margonda Raya, Depok',
  latitude: -6.4,
  longitude: 106.82,
  mediaCount: 1,
  createdAt: '2026-09-16T04:00:00.000Z',
  updatedAt: '2026-09-16T04:00:00.000Z',
  followUps: [],
  milestones: [],
  notifications: [],
  initialMedia: [],
  finalRepairMedia: [],
  exceptions: [],
  timeline: [],
  workDocumentation: [],
  feedback: null,
  feedbackEligibility: {
    allowed: false,
    reason: 'REPORT_NOT_COMPLETED',
  },
});

describe('tracking recovery', () => {
  it('sends a one-time code and rotates the old ticket', async () => {
    const runtime = createInMemoryTrackingRuntime('tracking-secret');
    const issued = await runtime.issue.execute('report-001');
    const challenges = new InMemoryRecoveryChallengeRepository();
    const grants = new InMemoryRecoveryGrantRepository();
    const delivery = new InMemoryRecoveryCodeDelivery();
    const codeHasher = new HmacRecoveryCodeHasher('recovery-secret');
    const start = new StartTrackingRecoveryService(
      challenges,
      {
        /** Looks up tracking recovery data for the caller. */
        find: async () => [
          {
            reportId: 'report-001',
            reportNumber: 'LP-2026-000001',
            categoryId: 'jalan',
            createdAt: '2026-09-16T04:00:00.000Z',
            status: 'TERVERIFIKASI',
          },
        ],
      },
      new SecureRecoveryCodeGenerator(),
      codeHasher,
      delivery,
      runtime.clock,
      runtime.ids,
    );
    const verify = new VerifyTrackingRecoveryService(
      challenges,
      grants,
      runtime.rotate,
      {
        /** Executes tracking recovery data for the caller. */
        execute: async () => publicReport('report-001'),
      },
      codeHasher,
      runtime.clock,
      runtime.ids,
    );
    const challenge = await start.execute(
      'EMAIL',
      'pelapor@example.com',
    );
    const result = await verify.execute(
      challenge.challengeId,
      delivery.deliveries[0]!.code,
    );

    expect(result.report?.reportId).toBe('report-001');
    expect(result.trackingTicket).toBeTruthy();
    await expect(
      runtime.verify.execute(issued.trackingTicket),
    ).rejects.toMatchObject({
      code: 'INVALID_TRACKING_TICKET',
    });
    await expect(
      verify.execute(
        challenge.challengeId,
        delivery.deliveries[0]!.code,
      ),
    ).rejects.toMatchObject({
      code: 'RECOVERY_CHALLENGE_INVALID',
    });
  });

  it(
    'does not reveal whether a contact exists when delivery is unavailable',
    async () => {
      const runtime = createInMemoryTrackingRuntime('tracking-secret');
      const codeHasher = new HmacRecoveryCodeHasher('recovery-secret');
      /** Creates start. */
      const createStart = (matches: boolean) =>
        new StartTrackingRecoveryService(
          new InMemoryRecoveryChallengeRepository(),
          {
            /** Looks up tracking recovery data for the caller. */
            find: async () =>
              matches
                ? [
                    {
                      reportId: 'report-001',
                      reportNumber: 'LP-2026-000001',
                      categoryId: 'jalan',
                      createdAt: '2026-09-16T04:00:00.000Z',
                      status: 'TERVERIFIKASI',
                    },
                  ]
                : [],
          },
          new SecureRecoveryCodeGenerator(),
          codeHasher,
          new UnavailableRecoveryCodeDelivery(),
          runtime.clock,
          runtime.ids,
        );

      const existing = await createStart(true).execute(
        'EMAIL',
        'pelapor@example.com',
      );
      const missing = await createStart(false).execute(
        'EMAIL',
        'tidak-ada@example.com',
      );

      expect(existing.message).toBe(missing.message);
      expect(existing.challengeId).toBeTruthy();
      expect(missing.challengeId).toBeTruthy();
    },
  );
});
