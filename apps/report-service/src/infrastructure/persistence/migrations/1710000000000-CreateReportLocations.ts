import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReportLocations1710000000000 implements MigrationInterface {
  name = 'CreateReportLocations1710000000000';
  /**
   * Applies the database changes for create report locations1710000000000.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE report_locations (
        id UUID PRIMARY KEY,
        report_id UUID NOT NULL UNIQUE REFERENCES reports(id) ON DELETE
          RESTRICT,
        location geometry(Point, 4326) NOT NULL,
        full_address VARCHAR(500) NOT NULL,
        location_detail VARCHAR(500) NOT NULL,
        geocode_status VARCHAR(16) NOT NULL DEFAULT 'MANUAL',
        created_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL
      );
      CREATE INDEX IDX_report_locations_location ON report_locations USING GIST
        (location);
    `);
  }
  /**
   * Rolls back the database changes for create report
   * locations1710000000000.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE report_locations');
  }
}
