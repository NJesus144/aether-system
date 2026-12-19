import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type DayReview = components['schemas']['DayReviewResponse'];
export type SaveReviewInput = components['schemas']['SaveReviewDto'];
export type ReviewItemInput = components['schemas']['ReviewItemDto'];

export const reviewApi = {
  get: (day: string) => unwrap(api.GET('/api/days/{day}/review', { params: { path: { day } } })),
  save: (day: string, body: SaveReviewInput) =>
    unwrap(api.PUT('/api/days/{day}/review', { params: { path: { day } }, body })),
};
