import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import pg from 'pg';
import { TOTP, Secret } from 'otpauth';
import {
  PostgreSqlMediaObjectRepository,
} from '../apps/media-service/dist/index.js';
import {
  createPostgreSqlIdentityRuntime,
} from '../apps/identity-service/dist/index.js';
import { postgresSql } from '../apps/report-service/dist/index.js';

const config = parseEnv(readFileSync(process.argv[2], 'utf8'));
const connectionString = config.TEST_DATABASE_URL;
assert(
  new URL(connectionString).pathname.startsWith('/sipfas_pilot_test'),
  'Hanya database uji terisolasi.',
);
const client = new pg.Client({ connectionString });
await client.connect();
const sql = {
  /** Runs the supplied database query and returns the result. */
  query: (query, values = []) =>
    client
      .query(postgresSql(query), values)
      .then((result) => result.rows),
};
try {
  const privileges = (
    await client.query(
      `
        SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication
        FROM pg_roles
        WHERE rolname = current_user
      `,
    )
  ).rows[0];
  assert(
    Object.values(privileges).every((value) => value === false),
    'Runtime harus memiliki hak minimum.',
  );
  const secret = new Secret({ size: 20 }).base32;
  const user = {
    id: `mfa-${randomUUID()}`,
    email: 'mfa@verification.test',
    password: 'SyntheticPassword123!',
    role: 'ADMIN',
    scope: 'GLOBAL',
    totpSecret: secret,
  };
  const sessionSecret = new Secret({ size: 32 }).hex;
  const first = await createPostgreSqlIdentityRuntime(
    { users: [user], sessionSecret },
    sql,
  );
  await assert.rejects(
    first.service.login(user.email, user.password, 'mfa-required'),
    {
      code: 'ADMIN_MFA_REQUIRED',
    },
  );
  const code = new TOTP({ secret }).generate();
  const attempts = await Promise.allSettled([
    first.service.login(user.email, user.password, 'race-a', code),
    first.service.login(user.email, user.password, 'race-b', code),
  ]);
  assert.equal(
    attempts.filter((item) => item.status === 'fulfilled').length,
    1,
    'Kode MFA hanya boleh dipakai satu request.',
  );
  const login = attempts.find(
    (item) => item.status === 'fulfilled',
  ).value;
  const restarted = await createPostgreSqlIdentityRuntime(
    { users: [user], sessionSecret },
    sql,
  );
  await assert.rejects(
    restarted.service.login(user.email, user.password, 'replay', code),
    {
      code: 'ADMIN_LOGIN_INVALID',
    },
  );
  assert.equal(
    restarted.service.authenticate(login.token, 'restored-session')
      .subject,
    user.id,
  );
  await restarted.service.logout(login.token);
  // Pending idle touches must never resurrect a revoked session.
  await new Promise((resolve) => setTimeout(resolve, 50));
  const loggedOut = await createPostgreSqlIdentityRuntime(
    { users: [user], sessionSecret },
    sql,
  );
  assert.throws(() =>
    loggedOut.service.authenticate(login.token, 'revoked-session'),
  );
  assert.equal(
    Number(
      (
        await client.query(
          'SELECT count(*) FROM admin_sessions WHERE actor_json::text LIKE $1',
          [`%${secret}%`],
        )
      ).rows[0].count,
    ),
    0,
  );

  await client.query('BEGIN');
  try {
    const report = (await client.query('SELECT id FROM reports LIMIT 1'))
      .rows[0];
    assert(report, 'Jalankan verify-pilot-postgres terlebih dahulu.');
    const objects = new PostgreSqlMediaObjectRepository(sql);
    const [legacy, dynamic, orphan] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
    for (const mediaId of [legacy, dynamic, orphan])
      await objects.save({
        mediaId,
        purpose: 'WORK_AFTER',
        mimeType: 'image/png',
        objectPath: `temporary/${mediaId}/upload.png`,
        sizeBytes: 20,
        ownerId: user.id,
        attachedReportId: null,
        createdAt: '2020-01-01T00:00:00Z',
      });
    await client.query(
      'UPDATE media_objects SET created_at=$1 WHERE media_id=ANY($2::uuid[])',
      ['2020-01-01T00:00:00Z', [legacy, dynamic, orphan]],
    );
    const submissionId = randomUUID();
    await client.query(
      `
        INSERT INTO
          work_submissions(
            id, report_id, assignment_officer_id, version,
            submitted_by, result_note, submitted_at
          )
          VALUES($1,$2,$3,999999,$3,$4,NOW())
      `,
      [submissionId, report.id, user.id, 'Bukti uji retensi'],
    );
    await client.query(
      `
        INSERT INTO work_submission_media (
          work_submission_id, phase, media_object_id, sort_order
        )
        VALUES ($1, 'AFTER', $2, 0)
      `,
      [submissionId, legacy],
    );
    await client.query(
      `
        UPDATE dynamic_assignment_state
        SET snapshot = jsonb_set(
          snapshot,
          '{workstreams}',
          COALESCE(snapshot->'workstreams', '[]'::jsonb) || $1::jsonb
        )
          WHERE id=1
      `,
      [
        JSON.stringify([
          { crew: { processSlots: [{ mediaIds: [dynamic] }] } },
        ]),
      ],
    );
    const eligible = await objects.findUnattachedBefore(
      '2025-01-01T00:00:00Z',
      100,
    );
    assert(
      !eligible.some(
        (item) => item.mediaId === legacy || item.mediaId === dynamic,
      ),
    );
    assert(eligible.some((item) => item.mediaId === orphan));
    assert.equal(await objects.deleteIfUnattached(legacy), false);
    assert.equal(await objects.deleteIfUnattached(dynamic), false);
    assert.equal(await objects.deleteIfUnattached(orphan), true);
  } finally {
    await client.query('ROLLBACK');
  }
  console.log(
    'PostgreSQL security passed: least privilege, MFA ' +
      'concurrency/replay/restart, logout persistence, no MFA secret ' +
      'in sessions, legacy/dynamic evidence retention and orphan ' +
      'cleanup.',
  );
} finally {
  await client.end();
}
