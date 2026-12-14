import {
  mkdtemp,
  readFile,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  HmacRecoveryLinkTokenHasher,
  InMemoryRecoveryChallengeRepository,
  InMemoryRecoveryGrantRepository,
  SecureRecoveryLinkTokenGenerator,
  StartTrackingRecoveryLinkService,
  VerifyTrackingRecoveryLinkService,
  createInMemoryTrackingRuntime,
  UnavailableRecoveryLinkDelivery,
  WebhookRecoveryLinkDelivery,
} from '@sipfas/tracking-service';
import type { PublicReportDto } from '@sipfas/shared-types';
import {
  createRecoveryLinkDelivery,
  LocalRecoveryLinkDelivery,
} from '../src/recovery-link-delivery.js';

describe('recovery delivery configuration', () => {
  it('enables a local mailbox only in development', () => {
    expect(
      createRecoveryLinkDelivery('development', {}),
    ).toBeInstanceOf(
      LocalRecoveryLinkDelivery,
    );
    for (const environment of ['production', 'staging', 'test']) {
      expect(
        createRecoveryLinkDelivery(environment, {}),
      ).toBeInstanceOf(
        UnavailableRecoveryLinkDelivery,
      );
    }
    expect(
      createRecoveryLinkDelivery('development', {
        RECOVERY_LINK_DELIVERY_WEBHOOK_URL:
          'https://delivery.example.com/recovery',
        RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET: 'a'.repeat(32),
      }),
    ).toBeInstanceOf(WebhookRecoveryLinkDelivery);
    expect(() =>
      createRecoveryLinkDelivery('development', {
        RECOVERY_LINK_DELIVERY_WEBHOOK_URL:
          'https://delivery.example.com/recovery',
      }),
    ).toThrow('wajib dikonfigurasi bersama');
    expect(() =>
      createRecoveryLinkDelivery('production', {
        RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET: 'a'.repeat(32),
      }),
    ).toThrow('wajib dikonfigurasi bersama');
  });

  it(
    'delivers a usable single-use link locally, rotates the ticket ' +
      'and rejects expired links',
    async () => {
      const directory = await mkdtemp(
        join(tmpdir(), 'sipfas-recovery-'),
      );
      try {
        const runtime = createInMemoryTrackingRuntime(
          'tracking-test-secret',
        );
        const issued = await runtime.issue.execute('report-001');
        const challenges = new InMemoryRecoveryChallengeRepository();
        const hasher = new HmacRecoveryLinkTokenHasher(
          'link-test-secret',
        );
        const delivery = createRecoveryLinkDelivery(
          'development',
          {},
          directory,
        );
        const start = new StartTrackingRecoveryLinkService(
          challenges,
          {
            /** Looks up recovery link delivery data for the caller. */
            find: async (_channel, contact) =>
              contact === 'reporter@example.com'
                ? [
                    {
                      reportId: 'report-001',
                      reportNumber: 'LP-2026-000001',
                      categoryId: 'jalan',
                      createdAt: runtime.clock.now(),
                      status: 'TERVERIFIKASI',
                    },
                  ]
                : [],
          },
          new SecureRecoveryLinkTokenGenerator(),
          hasher,
          delivery,
          runtime.clock,
          runtime.ids,
        );
        const verify = new VerifyTrackingRecoveryLinkService(
          challenges,
          new InMemoryRecoveryGrantRepository(),
          runtime.rotate,
          {
            /** Executes recovery link delivery data for the caller. */
            execute: async () => ({
              reportId: 'report-001',
            }) as PublicReportDto,
          },
          hasher,
          runtime.clock,
          runtime.ids,
        );
        const sent = await start.execute(
          'EMAIL',
          'reporter@example.com',
          'http://localhost:3002',
        );
        expect(sent.deliveryResult).toBe('sent');
        expect(sent.message).toContain(sent.challengeId);
        const raw = await readFile(
          join(directory, 'latest.json'),
          'utf8',
        );
        const mail = JSON.parse(raw);
        const parameters = new URLSearchParams(
          new URL(mail.url).hash.slice(1),
        );
        const token = parameters.get('recoveryToken')!;
        expect(
          parameters.get('recoveryChallenge'),
        ).toBe(sent.challengeId);
        expect(
          (await challenges.findById(sent.challengeId))?.codeHash,
        ).not.toBe(
          token,
        );
        expect(JSON.stringify(sent)).not.toContain(token);
        const recovered = await verify.execute(
          sent.challengeId,
          token,
        );
        expect(recovered.report?.reportId).toBe('report-001');
        expect(recovered.trackingTicket).toBeTruthy();
        await expect(
          runtime.verify.execute(recovered.trackingTicket!),
        ).resolves.toMatchObject({
          reportId: 'report-001',
        });
        await expect(
          runtime.verify.execute(issued.trackingTicket),
        ).rejects.toMatchObject({
          code: 'INVALID_TRACKING_TICKET',
        });
        await expect(
          verify.execute(sent.challengeId, token),
        ).rejects.toMatchObject(
          {
            code: 'RECOVERY_LINK_INVALID',
          },
        );
        const missing = await start.execute(
          'EMAIL',
          'missing@example.com',
          'http://localhost:3002',
        );
        expect(missing.deliveryResult).toBe('not_sent');
        expect(
          await readFile(join(directory, 'latest.json'), 'utf8'),
        ).toBe(raw);
        const expired = await start.execute(
          'EMAIL',
          'reporter@example.com',
          'http://localhost:3002',
        );
        const challenge = (await challenges.findById(
          expired.challengeId,
        ))!;
        await challenges.save({
          ...challenge,
          expiresAt: new Date(Date.now() - 1_000).toISOString(),
        });
        const expiredMail = JSON.parse(
          await readFile(join(directory, 'latest.json'), 'utf8'),
        );
        const expiredToken = new URLSearchParams(
          new URL(expiredMail.url).hash.slice(1),
        ).get('recoveryToken')!;
        await expect(
          verify.execute(expired.challengeId, expiredToken),
        ).rejects.toMatchObject({
          code: 'RECOVERY_LINK_INVALID',
        });
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
  );
});
