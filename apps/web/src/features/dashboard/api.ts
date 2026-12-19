import { api, unwrap } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

export type Overview = components['schemas']['OverviewResponse'];
export type DayDetail = components['schemas']['DayDetailResponse'];
export type CategoryDetail = components['schemas']['CategoryDetailResponse'];
export type Evidence = components['schemas']['EvidenceResponse'];
export type EvidenceItem = components['schemas']['EvidenceItemResponse'];
export type EvidenceGroup = components['schemas']['EvidenceGroupResponse'];
export type Execution = components['schemas']['ExecutionResponse'];
export type Diagnosis = components['schemas']['DiagnosisResponse'];
export type TypeDetail = components['schemas']['TypeDetailResponse'];
export type CalendarDay = components['schemas']['CalendarDayResponse'];

export type DashboardQuery = NonNullable<
  operations['DashboardController_overview']['parameters']['query']
>;

export const dashboardApi = {
  overview: (query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/overview', { params: { query } })),
  execution: (query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/execution', { params: { query } })),
  diagnosis: (query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/diagnosis', { params: { query } })),
  type: (id: string, query: DashboardQuery) =>
    unwrap(api.GET('/api/dashboard/type/{id}', { params: { path: { id }, query } })),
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
