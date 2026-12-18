const configuredOrigin = process.env.SIPFAS_API_ORIGIN?.trim();
const productionHost = 'sipfas.vercel.app';
const productionApiOrigin = 'https://sipfas-api-production.up.railway.app';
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
      rewrites: [{
        source: '/api/v1/:path*',
        destination: `${apiOrigin ?? productionApiOrigin}/api/v1/:path*`,
        ...(apiOrigin ? {} : { has: [{ type: 'host', value: productionHost }] }),
      }],
      headers: [{
        source: '/api/v1/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      }],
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
    { src: '^/admin(?:/.*)?$', destination: { service: 'admin' } },
    { src: '^/.*$', destination: { service: 'web' } },
  ],
};
