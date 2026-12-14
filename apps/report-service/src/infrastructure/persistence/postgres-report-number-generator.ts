import type { DataSource } from 'typeorm';
import type {
  ReportNumberGenerator,
} from '../../application/ports.js';
import { postgresSql } from './postgres-query.js';

type SequenceRow = { sequence_value: number | string };

export class PostgreSqlReportNumberGenerator implements ReportNumberGenerator {
  /**
   * Initializes the dependencies and starting state for postgre SQL report
   * number generator.
   */
  constructor(private readonly dataSource: DataSource) {}

  /** Validates next input used by postgre SQL report number generator. */
  async next(): Promise<string> {
    const year = new Date().getUTCFullYear();
    const sequence = await this.dataSource.transaction(async (manager) => {
      const rows = (await manager.query(
        postgresSql(`
        INSERT INTO report_number_sequences (sequence_year, next_value)
        VALUES (?, 1)
        ON CONFLICT (sequence_year) DO UPDATE
          SET next_value = report_number_sequences.next_value + 1
        RETURNING next_value AS sequence_value
      `),
        [year],
      )) as SequenceRow[];
      return Number(rows[0]?.sequence_value ?? 0);
    });
    if (!Number.isSafeInteger(sequence) || sequence < 1) {
      throw new Error(
        'Gagal mengalokasikan nomor laporan dari database.',
      );
    }
    return `LP-${year}-${String(sequence).padStart(6, '0')}`;
  }
}
