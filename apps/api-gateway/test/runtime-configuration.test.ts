import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  validateRuntimeConfiguration,
} from '../src/runtime-configuration.js';

/** Resolves production environment for runtime configuration. */
function productionEnvironment(
  overrides: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv {
  return {
    SIPFAS_ENVIRONMENT: 'production',
    DATABASE_URL:
      'postgresql://sipfas_app:database-credential@postgres.internal:5432/' +
      'sipfas_report',
    OBJECT_STORAGE_PATH: '/srv/sipfas/private-media',
    WEB_ORIGIN: 'https://lapor.example.go.id',
    ADMIN_ORIGIN: 'https://admin.example.go.id',
    ADMIN_SESSION_SECRET: 'a'.repeat(48),
    TRACKING_TOKEN_HMAC_SECRET: 'b'.repeat(48),
    CONTACT_LOOKUP_HMAC_SECRET: 'c'.repeat(48),
    RECOVERY_CODE_HMAC_SECRET: 'd'.repeat(48),
    ADMIN_EMAIL: 'admin@example.local',
    SUPERVISOR_EMAIL: 'supervisor@example.local',
    OFFICER_EMAIL: 'officer@example.local',
    ADMIN_PASSWORD_HASH: `${'a'.repeat(32)}.${'b'.repeat(128)}`,
    SUPERVISOR_PASSWORD_HASH: `${'c'.repeat(32)}.${'d'.repeat(128)}`,
    OFFICER_PASSWORD_HASH: `${'e'.repeat(32)}.${'f'.repeat(128)}`,
    FIELD_RESOURCES_FILE: '/run/secrets/field-resources.json',
    ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
    SUPERVISOR_TOTP_SECRET: 'KRUGS4ZANFZSAYJAORSXG5BANRXW4ZZB',
    ...overrides,
  };
}

describe('production runtime configuration', () => {
  it('rejects shared secrets between security protocols', () => {
    expect(() =>
      validateRuntimeConfiguration(
        productionEnvironment(
          { CONTACT_LOOKUP_HMAC_SECRET: 'a'.repeat(48) },
        ),
      ),
    ).toThrow('wajib berbeda');
  });
  it(
    'requires durable dependencies and accepts secure production values',
    () => {
      expect(
        validateRuntimeConfiguration(productionEnvironment()),
      ).toMatchObject({
        environment: 'production',
        databaseRequired: true,
        objectStorageRequired: true,
        identityRequired: true,
        trackingRequired: true,
      });
    },
  );

  it('fails closed when a required dependency is explicitly disabled', () => {
    expect(() =>
      validateRuntimeConfiguration(
        productionEnvironment({ DATABASE_REQUIRED: 'false' }),
      ),
    ).toThrow(
      'DATABASE_REQUIRED tidak boleh dinonaktifkan pada production.',
    );
  });

  it(
    'rejects HTTP origins and plaintext bootstrap passwords in production',
    () => {
      expect(() =>
        validateRuntimeConfiguration(
          productionEnvironment(
            { WEB_ORIGIN: 'http://lapor.example.go.id' },
          ),
        ),
      ).toThrow('WEB_ORIGIN wajib berupa HTTPS origin tanpa path.');
      expect(() =>
        validateRuntimeConfiguration(
          productionEnvironment({
            ADMIN_PASSWORD: 'unsafe-password',
          }),
        ),
      ).toThrow(
        'ADMIN_PASSWORD plaintext tidak boleh digunakan pada production',
      );
    },
  );

  it('rejects placeholder and short secrets', () => {
    expect(() =>
      validateRuntimeConfiguration(
        productionEnvironment({
          ADMIN_SESSION_SECRET: 'change-me',
        }),
      ),
    ).toThrow(
      'ADMIN_SESSION_SECRET wajib berupa secret acak minimal 32 byte',
    );
  });

  it('rejects a non-PostgreSQL database URL', () => {
    expect(() =>
      validateRuntimeConfiguration({
        SIPFAS_ENVIRONMENT: 'development',
        DATABASE_REQUIRED: 'true',
        DATABASE_URL:
          'mysql://sipfas:credential@localhost:3306/sipfas_report',
      }),
    ).toThrowError(/protocol yang tidak didukung/);
  });
});
