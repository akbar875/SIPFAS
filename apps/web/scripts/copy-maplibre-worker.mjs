import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const packagePath = require.resolve('maplibre-gl/package.json');
const sourceDirectory = path.join(path.dirname(packagePath), 'dist');
const destinationDirectory = path.join(
  process.cwd(),
  'public',
  'maplibre',
);

mkdirSync(destinationDirectory, { recursive: true });

for (const fileName of [
  'maplibre-gl-worker.mjs',
  'maplibre-gl-shared.mjs',
]) {
  copyFileSync(
    path.join(sourceDirectory, fileName),
    path.join(destinationDirectory, fileName),
  );
}
