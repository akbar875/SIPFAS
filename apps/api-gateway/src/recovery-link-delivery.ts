import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  UnavailableRecoveryLinkDelivery,
  WebhookRecoveryLinkDelivery,
} from '@sipfas/tracking-service';

type RecoveryLinkMessage = Parameters<
  WebhookRecoveryLinkDelivery['send']
>[0];

// Local mailbox only: never expose recovery tokens through the public API
// or logs.
export class LocalRecoveryLinkDelivery {
  readonly configured = true;
  readonly requestMessage =
    'Mode lokal: jika kontak cocok dengan laporan, tautan pemulihan ' +
    'tersedia di .data/recovery-links/latest.json pada komputer ' +
    'server (bukan email/WhatsApp). Cocokkan challengeId dengan ' +
    'permintaan ini. Tautan berlaku 10 menit.';

  /**
   * Initializes the dependencies and starting state for local recovery link
   * delivery.
   */
  constructor(private readonly directory: string) {}

  /** Sends local recovery link delivery data for the caller. */
  async send(input: RecoveryLinkMessage): Promise<void> {
    await mkdir(this.directory, {
      recursive: true,
      mode: 0o700,
    });
    await writeFile(
      resolve(this.directory, 'latest.json'),
      JSON.stringify(
        {
          ...input,
          expiresAt: new Date(
            Date.now() + input.expiresInMinutes * 60_000,
          ).toISOString(),
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
}

/** Creates recovery link delivery. */
export function createRecoveryLinkDelivery(
  environment: string,
  env: NodeJS.ProcessEnv = process.env,
  directory = resolve('.data/recovery-links'),
) {
  const endpoint = env.RECOVERY_LINK_DELIVERY_WEBHOOK_URL;
  const secret = env.RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET;
  if (endpoint || secret) {
    if (!endpoint || !secret)
      throw new Error(
        'URL dan secret webhook pemulihan wajib dikonfigurasi bersama.',
      );
    return new WebhookRecoveryLinkDelivery(endpoint, secret);
  }
  return environment === 'development'
    ? new LocalRecoveryLinkDelivery(directory)
    : new UnavailableRecoveryLinkDelivery();
}
