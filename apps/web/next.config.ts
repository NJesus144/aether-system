import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:3333';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Sem o selo do Next: ele cobre controles do Aether e não existe na referência visual.
  devIndicators: false,
  experimental: {
    // O repasse para a API corta o corpo em 10 MB por padrão; o backup restaurado vai até 16 MB
    // (a folga deixa a própria API responder "O arquivo passa de 16 MB.").
    proxyClientMaxBodySize: '17mb',
  },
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
