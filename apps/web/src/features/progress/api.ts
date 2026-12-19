import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Achievement = components['schemas']['AchievementResponse'];
export type Requirement = components['schemas']['RequirementResponse'];
export type ProgressEvent = components['schemas']['ProgressEventResponse'];
export type SyncResult = components['schemas']['SyncResponse'];
export type CosmeticsInput = components['schemas']['CosmeticsDto'];

export const progressApi = {
  /** Reconcilia conquistas, nível e Rank e devolve os eventos ainda não vistos. */
  sync: () => unwrap(api.POST('/api/progress/sync')),
  markSeen: (ids: number[]) => unwrap(api.POST('/api/progress/events/seen', { body: { ids } })),
  equipTitle: (index: number | null) => unwrap(api.PUT('/api/player/title', { body: { index } })),
  setCosmetics: (body: CosmeticsInput) => unwrap(api.PUT('/api/player/cosmetics', { body })),
};
