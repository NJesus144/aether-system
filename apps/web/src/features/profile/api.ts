import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Profile = components['schemas']['ProfileResponse'];
export type Collection = components['schemas']['AchievementCollectionResponse'];
export type CollectionGroup = components['schemas']['CollectionGroupResponse'];
export type CollectionItem = components['schemas']['CollectionItemResponse'];
export type AttributesOverview = components['schemas']['ProfileAttributesResponse'];
export type AttributeSummary = components['schemas']['AttributeSummaryResponse'];
export type AttributeGain = components['schemas']['AttributeGainResponse'];
export type EventPage = components['schemas']['ProgressEventPageResponse'];

export const EVENTS_PAGE_SIZE = 50;

export const profileApi = {
  get: () => unwrap(api.GET('/api/profile')),
  achievements: () => unwrap(api.GET('/api/profile/achievements')),
  attributes: () => unwrap(api.GET('/api/profile/attributes')),
  attributeQuests: (key: string) =>
    unwrap(api.GET('/api/profile/attributes/{key}/quests', { params: { path: { key } } })),
  events: (page: number) =>
    unwrap(
      api.GET('/api/progress/events', { params: { query: { page, pageSize: EVENTS_PAGE_SIZE } } }),
    ),
};
