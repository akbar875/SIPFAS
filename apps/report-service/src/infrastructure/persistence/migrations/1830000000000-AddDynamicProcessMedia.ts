import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDynamicProcessMedia1830000000000
  implements MigrationInterface
{
  name = 'AddDynamicProcessMedia1830000000000';
  /**
   * Applies the database changes for add dynamic process
   * media1830000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        ALTER TABLE dynamic_process_slots ADD COLUMN media_ids JSONB;
          UPDATE dynamic_process_slots SET media_ids = '[]'::jsonb WHERE
            media_ids IS NULL;
          ALTER TABLE dynamic_process_slots ALTER COLUMN media_ids SET NOT NULL;
      `,
    );
  }
  /**
   * Rolls back the database changes for add dynamic process
   * media1830000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE dynamic_process_slots DROP COLUMN media_ids',
    );
  }
}
