import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Goal = components['schemas']['GoalResponse'];
export type GoalHistory = components['schemas']['GoalHistoryResponse'];
export type CreateGoalInput = components['schemas']['CreateGoalDto'];
export type UpdateGoalInput = components['schemas']['UpdateGoalDto'];

export const goalsApi = {
  list: (week?: string) => unwrap(api.GET('/api/goals', { params: { query: { week } } })),
  history: (id: number) => unwrap(api.GET('/api/goals/{id}/history', { params: { path: { id } } })),
  create: (body: CreateGoalInput) => unwrap(api.POST('/api/goals', { body })),
  update: (id: number, body: UpdateGoalInput) =>
    unwrap(api.PATCH('/api/goals/{id}', { params: { path: { id } }, body })),
  deactivate: (id: number) =>
    unwrap(api.POST('/api/goals/{id}/deactivate', { params: { path: { id } } })),
};
