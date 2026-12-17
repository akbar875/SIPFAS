import { isAbsolute } from 'node:path';
import { isIP } from 'node:net';

const insecureFragments = [
  'change-me',
  'replace-',
  'local-development',
  'password',
  'secret',
];

export interface RuntimeConfiguration {
  environment: 'development' | 'test' | 'staging' | 'production';
  databaseRequired: boolean;
  objectStorageRequired: boolean;
  storeMediaInDatabase: boolean;
  identityRequired: boolean;
  trackingRequired: boolean;
  redisRequired: boolean;
  rabbitMqRequired: boolean;
}

/** Validates runtime configuration. */
export function validateRuntimeConfiguration(
  environment: NodeJS.ProcessEnv = process.env,
): RuntimeConfiguration {
  trustedProxyAddresses(environment);
  const name = normalizeEnvironment(
    environment.SIPFAS_ENVIRONMENT ?? environment.NODE_ENV ??
      'development',
  );
  const configuration: RuntimeConfiguration = {
    environment: name,
    databaseRequired: required(
      environment,
      'DATABASE_REQUIRED',
      name === 'production',
    ),
    objectStorageRequired: required(
      environment,
      'OBJECT_STORAGE_REQUIRED',
      name === 'production',
    ),
    storeMediaInDatabase: environment.MEDIA_STORAGE === 'postgres',
    identityRequired: required(
      environment,
      'IDENTITY_REQUIRED',
      name === 'production',
    ),
    trackingRequired: required(
      environment,
      'TRACKING_REQUIRED',
      name === 'production',
    ),
    redisRequired: required(
      environment,
      'REDIS_REQUIRED',
      false,
    ),
    rabbitMqRequired: required(
      environment,
      'RABBITMQ_REQUIRED',
      false,
    ),
  };

  if (
    environment.MEDIA_STORAGE !== undefined &&
    !['filesystem', 'postgres'].includes(environment.MEDIA_STORAGE)
  ) {
    throw new Error('MEDIA_STORAGE harus filesystem atau postgres.');
  }

  if (configuration.databaseRequired || configuration.storeMediaInDatabase)
    assertUrl(environment.DATABASE_URL, 'DATABASE_URL', [
      'postgres:',
      'postgresql:',
    ]);
  if (configuration.redisRequired)
    assertUrl(
      environment.REDIS_URL,
      'REDIS_URL',
      ['redis:', 'rediss:'],
    );
  if (configuration.rabbitMqRequired)
    assertUrl(
      environment.RABBITMQ_URL,
      'RABBITMQ_URL',
      ['amqp:', 'amqps:'],
    );
  if (configuration.objectStorageRequired) {
    if (
      !environment.OBJECT_STORAGE_PATH ||
      !isAbsolute(environment.OBJECT_STORAGE_PATH)
    ) {
      throw new Error(
        (
          "OBJECT_STORAGE_PATH wajib berupa path absolut saat object " +
          "storage diwajibkan."
        ),
      );
    }
  }

  if (
    Boolean(environment.RECOVERY_LINK_DELIVERY_WEBHOOK_URL) !==
    Boolean(environment.RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET)
  ) {
    throw new Error(
      'RECOVERY_LINK_DELIVERY_WEBHOOK_URL dan ' +
        'RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET harus dikonfigurasi ' +
        'bersama.',
    );
  }

  if (name === 'production') {
    if (
      environment.PUBLIC_REPORTS_ENABLED !== undefined &&
      !['true', 'false'].includes(environment.PUBLIC_REPORTS_ENABLED)
    )
      throw new Error(
        'PUBLIC_REPORTS_ENABLED harus true atau false.',
      );
    assertHttpsOrigin(environment.WEB_ORIGIN, 'WEB_ORIGIN');
    assertHttpsOrigin(environment.ADMIN_ORIGIN, 'ADMIN_ORIGIN');
    assertStrongSecret(
      environment.ADMIN_SESSION_SECRET,
      'ADMIN_SESSION_SECRET',
    );
    assertStrongSecret(
      environment.TRACKING_TOKEN_HMAC_SECRET,
      'TRACKING_TOKEN_HMAC_SECRET',
    );
    assertStrongSecret(
      environment.CONTACT_LOOKUP_HMAC_SECRET,
      'CONTACT_LOOKUP_HMAC_SECRET',
    );
    assertStrongSecret(
      environment.RECOVERY_CODE_HMAC_SECRET,
      'RECOVERY_CODE_HMAC_SECRET',
    );
    const secrets = [
      environment.ADMIN_SESSION_SECRET,
      environment.TRACKING_TOKEN_HMAC_SECRET,
      environment.CONTACT_LOOKUP_HMAC_SECRET,
      environment.RECOVERY_CODE_HMAC_SECRET,
    ];
    if (new Set(secrets).size !== secrets.length)
      throw new Error(
        'Secret sesi, tracking, lookup kontak, dan recovery wajib berbeda.',
      );
    if (configuration.trackingRequired) {
      if (environment.RECOVERY_LINK_DELIVERY_WEBHOOK_URL) {
        assertStrongSecret(
          environment.RECOVERY_LINK_HMAC_SECRET,
          'RECOVERY_LINK_HMAC_SECRET',
        );
        assertStrongSecret(
          environment.RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET,
          'RECOVERY_LINK_DELIVERY_WEBHOOK_SECRET',
        );
        assertHttpsUrl(
          environment.RECOVERY_LINK_DELIVERY_WEBHOOK_URL,
          'RECOVERY_LINK_DELIVERY_WEBHOOK_URL',
        );
      }
    }
    for (const key of [
      'ADMIN_PASSWORD',
      'SUPERVISOR_PASSWORD',
      'OFFICER_PASSWORD',
    ] as const) {
      if (environment[key])
        throw new Error(
          `${key}` +
            ' plaintext tidak boleh digunakan pada production; gunakan ' +
            'password hash atau identity provider.',
        );
    }
    if (
      !environment.INTERNAL_IDENTITIES_FILE &&
      (!environment.ADMIN_PASSWORD_HASH ||
        !environment.SUPERVISOR_PASSWORD_HASH)
    ) {
      throw new Error(
        'Password hash akun privileged wajib dikonfigurasi pada production.',
      );
    }
    if (!environment.FIELD_RESOURCES_FILE)
      throw new Error(
        'FIELD_RESOURCES_FILE wajib diisi pada production; resource ' +
          'contoh tidak boleh dipakai untuk penugasan nyata.',
      );
    if (!environment.INTERNAL_IDENTITIES_FILE) {
      for (const role of ['ADMIN', 'SUPERVISOR'])
        if (
          !/^[A-Z2-7]{32,128}$/.test(
            environment[`${role}_TOTP_SECRET`] ?? '',
          )
        )
          throw new Error(
            `${role}_TOTP_SECRET wajib dikonfigurasi untuk MFA produksi.`,
          );
      for (const role of ['ADMIN', 'SUPERVISOR', 'OFFICER']) {
        if (
          !/^[a-f0-9]{32}\.[a-f0-9]{128}$/i.test(
            environment[`${role}_PASSWORD_HASH`] ?? '',
          ) ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            environment[`${role}_EMAIL`] ?? '',
          )
        )
          throw new Error(
            `${
              role
            } wajib memiliki email dan hash scrypt yang valid pada production.`,
          );
      }
    }
  }

  return configuration;
}

/**
 * Validates trusted proxy addresses input used by runtime configuration.
 */
export function trustedProxyAddresses(
  environment: NodeJS.ProcessEnv = process.env,
): string[] {
  const addresses = (environment.TRUST_PROXY_SUBNETS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (
    addresses.some((item) => {
      const [address, prefix, extra] = item.split('/');
      const family = isIP(address ?? '');
      return (
        !family ||
        extra !== undefined ||
        (prefix !== undefined &&
          (!/^\d+$/.test(prefix) ||
            Number(prefix) < (family === 4 ? 24 : 64) ||
            Number(prefix) > (family === 4 ? 32 : 128)))
      );
    })
  )
    throw new Error(
      'TRUST_PROXY_SUBNETS harus berisi IP proxy atau subnet terbatas ' +
        '(IPv4 /24-/32, IPv6 /64-/128).',
    );
  return addresses;
}

/** Normalizes environment settings before runtime initialization. */
function normalizeEnvironment(
  value: string,
): RuntimeConfiguration['environment'] {
  if (
    value === 'development' ||
    value === 'test' ||
    value === 'staging' ||
    value === 'production'
  )
    return value;
  throw new Error(
    'SIPFAS_ENVIRONMENT harus development, test, staging, atau production.',
  );
}

/** Validates a required  value. */
function required(
  environment: NodeJS.ProcessEnv,
  key: string,
  productionDefault: boolean,
): boolean {
  const value = environment[key];
  if (value === undefined || value === '')
    return productionDefault;
  if (value !== 'true' && value !== 'false')
    throw new Error(`${key} harus bernilai true atau false.`);
  if (productionDefault && value !== 'true')
    throw new Error(
      `${key} tidak boleh dinonaktifkan pada production.`,
    );
  return value === 'true';
}

/** Rejects values that fail the URL check. */
function assertUrl(
  value: string | undefined,
  key: string,
  protocols: readonly string[],
): void {
  if (!value) throw new Error(`${key} wajib diisi.`);
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${key} bukan URL yang valid.`);
  }
  if (!protocols.includes(parsed.protocol))
    throw new Error(
      `${key} menggunakan protocol yang tidak didukung.`,
    );
  if (!parsed.hostname || !parsed.pathname || parsed.pathname === '/')
    throw new Error(
      `${key} harus menyertakan host dan nama database/resource.`,
    );
}

/** Rejects values that fail the HTTPS origin check. */
function assertHttpsOrigin(
  value: string | undefined,
  key: string,
): void {
  if (!value)
    throw new Error(`${key} wajib diisi pada production.`);
  const parsed = new URL(value);
  if (
    parsed.protocol !== 'https:' ||
      parsed.origin !== value.replace(/\/$/, '')
  ) {
    throw new Error(`${key} wajib berupa HTTPS origin tanpa path.`);
  }
}

/** Rejects values that fail the HTTPS URL check. */
function assertHttpsUrl(
  value: string | undefined,
  key: string,
): void {
  if (!value)
    throw new Error(
      `${key} wajib diisi saat tracking diaktifkan pada production.`,
    );
  const parsed = new URL(value);
  if (
    parsed.protocol !== 'https:' || parsed.username || parsed.password
  ) {
    throw new Error(`${key} wajib berupa HTTPS URL yang aman.`);
  }
}

/** Rejects values that fail the strong secret check. */
function assertStrongSecret(
  value: string | undefined,
  key: string,
): void {
  if (
    !value ||
    Buffer.byteLength(value, 'utf8') < 32 ||
    insecureFragments.some(
      (fragment) => value.toLowerCase().includes(fragment),
    )
  ) {
    throw new Error(
      `${key} wajib berupa secret acak minimal 32 byte dan bukan placeholder.`,
    );
  }
}
