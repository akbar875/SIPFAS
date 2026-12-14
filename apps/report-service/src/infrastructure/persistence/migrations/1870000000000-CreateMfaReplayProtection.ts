import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMfaReplayProtection1870000000000
  implements MigrationInterface
{
  name = 'CreateMfaReplayProtection1870000000000';
  /**
   * Applies the database changes for create MFA replay
   * protection1870000000000.
   */
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      `
        CREATE TABLE internal_mfa_counters (user_id VARCHAR(100) PRIMARY KEY,
          last_counter
          BIGINT NOT NULL CHECK (last_counter >= 0))
      `,
    );
  }
  /**
   * Rolls back the database changes for create MFA replay
   * protection1870000000000.
   */
  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP TABLE internal_mfa_counters');
  }
}
