import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Player = components['schemas']['PlayerResponse'];
export type UpdatePlayerInput = components['schemas']['UpdatePlayerDto'];
export type Progress = components['schemas']['ProgressResponse'];
export type Catalog = components['schemas']['CatalogResponse'];

export const playerApi = {
  get: () => unwrap(api.GET('/api/player')),
  update: (body: UpdatePlayerInput) => unwrap(api.PATCH('/api/player', { body })),
  progress: () => unwrap(api.GET('/api/player/progress')),
  catalog: () => unwrap(api.GET('/api/catalog')),
};
