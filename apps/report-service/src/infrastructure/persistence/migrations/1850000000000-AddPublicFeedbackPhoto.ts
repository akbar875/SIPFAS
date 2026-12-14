import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPublicFeedbackPhoto1850000000000
  implements MigrationInterface
{
  name = 'AddPublicFeedbackPhoto1850000000000';

  /**
   * Applies the database changes for add public feedback
   * photo1850000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public_report_feedback
      ADD COLUMN photo_media_id UUID REFERENCES media_objects(media_id) ON
        DELETE SET NULL
    `);
    await queryRunner.query(
      `
        CREATE INDEX IDX_public_report_feedback_photo ON public_report_feedback
          (photo_media_id)
      `,
    );
  }

  /**
   * Rolls back the database changes for add public feedback
   * photo1850000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS IDX_public_report_feedback_photo',
    );
    await queryRunner.query(
      'ALTER TABLE public_report_feedback DROP COLUMN IF EXISTS photo_media_id',
    );
  }
}
