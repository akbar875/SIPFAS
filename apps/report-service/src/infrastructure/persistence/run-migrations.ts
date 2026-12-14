import { createReportDataSource } from './data-source.js';

const dataSource = createReportDataSource();

try {
  await dataSource.initialize();
  const migrations = await dataSource.runMigrations(
    { transaction: 'all' },
  );
  process.stdout.write(
    `Applied ${migrations.length} migration(s).\n`,
  );
  for (const migration of migrations) process.stdout.write(
    `- ${migration.name}\n`,
  );
} finally {
  if (dataSource.isInitialized) await dataSource.destroy();
}
