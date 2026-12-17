import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StoreMediaContent1880000000000 implements MigrationInterface {
  name = 'StoreMediaContent1880000000000';

  /** Adds private image content while retaining existing file references. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE media_objects ADD COLUMN image_bytes BYTEA',
    );
  }

  /** Removes the column only when no stored images would be lost. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'LOCK TABLE media_objects IN ACCESS EXCLUSIVE MODE',
    );
    const rows = await queryRunner.query(
      'SELECT 1 FROM media_objects WHERE image_bytes IS NOT NULL LIMIT 1',
    );
    if (rows.length > 0) {
      throw new Error('Pindahkan konten foto sebelum membatalkan migrasi.');
    }
    await queryRunner.query(
      'ALTER TABLE media_objects DROP COLUMN image_bytes',
    );
  }
}
