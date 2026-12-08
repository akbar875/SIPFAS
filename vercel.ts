const apiOrigin = process.env.SIPFAS_API_ORIGIN?.trim();
const vercelEnvironment = process.env.VERCEL_ENV;

if (!apiOrigin && (vercelEnvironment === 'production' || vercelEnvironment === 'preview')) {
  throw new Error('Set SIPFAS_API_ORIGIN to the HTTPS origin of the SIPFAS API.');
}

const apiRewrites: { source: string; destination: string; respectOriginCacheControl: boolean }[] = [];
if (apiOrigin) {
  const url = new URL(apiOrigin);
  if (url.protocol !== 'https:' || (apiOrigin !== url.origin && apiOrigin !== `${url.origin}/`)) {
    throw new Error('SIPFAS_API_ORIGIN must be an HTTPS origin without credentials, path, query, or fragment.');
  }
  apiRewrites.push({
    source: '/api/v1/:path*',
    destination: `${url.origin}/api/v1/:path*`,
    respectOriginCacheControl: false,
  });
}

export const config = {
  services: {
    web: {
      root: 'apps/web',
      framework: 'vite',
      outputDirectory: 'dist',
    },
    admin: {
      root: 'apps/admin',
      framework: 'vite',
      buildCommand: 'npm run build --workspace @sipfas/shared-types && npm run build -- --outDir dist/vercel/admin',
      outputDirectory: 'dist/vercel',
      routes: [
        { handle: 'filesystem' },
        { src: '/admin(?:/(?!assets/|maplibre/).*)?', dest: '/admin/index.html', methods: ['GET', 'HEAD'] },
      ],
    },
  },
  rewrites: [
    ...apiRewrites,
    { source: '/admin/:path*', destination: { service: 'admin' } },
    { source: '/(.*)', destination: { service: 'web' } },
  ],
};
