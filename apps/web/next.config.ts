import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:3333';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // O selo do Next em desenvolvimento fica à direita: à esquerda ele cobre o menu da conta na sidebar.
  devIndicators: { position: 'bottom-right' },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // O navegador chama /api/... no mesmo domínio e o Next repassa para a API.
  // Assim o cookie de sessão httpOnly vai junto e não é preciso configurar CORS.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
