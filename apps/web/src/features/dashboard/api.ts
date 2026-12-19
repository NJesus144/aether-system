import { api, unwrap } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

export type Overview = components['schemas']['OverviewResponse'];
export type DayDetail = components['schemas']['DayDetailResponse'];
export type CategoryDetail = components['schemas']['CategoryDetailResponse'];
export type Evidence = components['schemas']['EvidenceResponse'];
export type EvidenceItem = components['schemas']['EvidenceItemResponse'];
export type EvidenceGroup = components['schemas']['EvidenceGroupResponse'];
export type CalendarDay = components['schemas']['CalendarDayResponse'];

export type DashboardQuery = NonNullable<
  operations['DashboardController_overview']['parameters']['query']
>;

export const dashboardApi = {
  overview: (query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/overview', { params: { query } })),
  day: (day: string, query: DashboardQuery, filtered: boolean) =>
    unwrap(
      api.GET('/api/dashboard/day/{day}', {
        params: { path: { day }, query: { ...query, filtered } },
      }),
    ),
  category: (id: string, query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/category/{id}', { params: { path: { id }, query } })),
  evidence: (key: string, query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/insights/{key}/evidence', { params: { path: { key }, query } })),
};
