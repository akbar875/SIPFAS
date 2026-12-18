const configuredOrigin = process.env.SIPFAS_API_ORIGIN?.trim();
const productionHost = 'sipfas.vercel.app';
const productionApiOrigin = 'https://sipfas-api-production.up.railway.app';
const apiPath = '^(/api/v1(?:/.*)?)$';
let apiOrigin;

if (configuredOrigin) {
  const url = new URL(configuredOrigin);
  const frontendHosts = [
    productionHost,
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  if (
    url.protocol !== 'https:' ||
    url.username || url.password || url.pathname !== '/' ||
    url.search || url.hash || frontendHosts.includes(url.host)
  ) {
    throw new Error(
      'SIPFAS_API_ORIGIN harus berupa origin HTTPS milik backend SIPFAS.',
    );
  }
  apiOrigin = url.origin;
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
      buildCommand:
        'npm run build -w @sipfas/shared-types && ' +
        'npm run build -- --outDir dist/vercel/admin',
      outputDirectory: 'dist/vercel',
      routes: [
        { handle: 'filesystem' },
        {
          src: '^/admin(?:/(?!assets/|maplibre/).*)?$',
          dest: '/admin/index.html',
          methods: ['GET', 'HEAD'],
        },
      ],
    },
  },
  routes: [
    ...(apiOrigin ? [] : [{
      src: apiPath,
      has: [{ type: 'host', value: productionHost }],
      headers: { 'Cache-Control': 'no-store' },
      dest: `${productionApiOrigin}$1`,
    }]),
    {
      src: apiPath,
      headers: { 'Cache-Control': 'no-store' },
      ...(apiOrigin ? { dest: `${apiOrigin}$1` } : { status: 503 }),
    },
    { src: '^/admin(?:/.*)?$', destination: { service: 'admin' } },
    { src: '^/.*$', destination: { service: 'web' } },
  ],
};
