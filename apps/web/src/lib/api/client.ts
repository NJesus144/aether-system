import createClient, { type Middleware } from 'openapi-fetch';
import { ApiError } from '@/lib/errors';
import type { paths } from './schema';

/**
 * Cliente HTTP único do frontend, tipado a partir do OpenAPI da API.
 * Os tipos vêm de schema.d.ts: rode `npm run api:types` na raiz depois de mudar a API.
 */
export const api = createClient<paths>({ baseUrl: '' });

const redirectOnUnauthorized: Middleware = {
  onResponse({ response }) {
    if (
      response.status === 401 &&
      typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/login')
    ) {
      // Navegação completa de propósito: descarta o cache de dados da sessão que expirou.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign('/login');
    }
  },
};

api.use(redirectOnUnauthorized);

/** Devolve os dados da resposta ou lança um ApiError com status, code, message e details. */
export async function unwrap<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: Awaited<typeof request>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor');
  }
  const { data, error, response } = result;
  if (error !== undefined || !response.ok) throw ApiError.from(response.status, error);
  return data as T;
}
