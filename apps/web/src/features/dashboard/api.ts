import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Health = components['schemas']['HealthResponse'];

export const dashboardApi = {
  health: () => unwrap(api.GET('/api/health')),
};
