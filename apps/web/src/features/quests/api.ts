import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Quest = components['schemas']['QuestResponse'];
export type QuestDetail = components['schemas']['QuestDetailResponse'];
export type QuestMove = components['schemas']['QuestMoveResponse'];
export type CreateQuestInput = components['schemas']['CreateQuestDto'];
export type UpdateQuestInput = components['schemas']['UpdateQuestDto'];
export type MoveQuestInput = components['schemas']['MoveQuestDto'];
export type DaySummary = components['schemas']['DaySummaryResponse'];

/** `null` = quests sem data. */
export type DayKey = string | null;

const path = (id: number) => ({ params: { path: { id } } });

export const questsApi = {
  list: (day: DayKey) =>
    unwrap(api.GET('/api/quests', { params: { query: day ? { day } : { undated: true } } })),
  /** Abertas com data até hoje ou sem data (para o tempo manual). */
  listOpen: () => unwrap(api.GET('/api/quests', { params: { query: { open: true } } })),
  detail: (id: number) => unwrap(api.GET('/api/quests/{id}', path(id))),
  summary: (day: DayKey) =>
    unwrap(api.GET('/api/days/{day}/summary', { params: { path: { day: day ?? 'undated' } } })),
  create: (body: CreateQuestInput) => unwrap(api.POST('/api/quests', { body })),
  update: (id: number, body: UpdateQuestInput) =>
    unwrap(api.PATCH('/api/quests/{id}', { ...path(id), body })),
  complete: (id: number) => unwrap(api.POST('/api/quests/{id}/complete', path(id))),
  undo: (id: number) => unwrap(api.POST('/api/quests/{id}/undo', path(id))),
  cancel: (id: number) => unwrap(api.POST('/api/quests/{id}/cancel', path(id))),
  reopen: (id: number) => unwrap(api.POST('/api/quests/{id}/reopen', path(id))),
  move: (id: number, body: MoveQuestInput) =>
    unwrap(api.POST('/api/quests/{id}/move', { ...path(id), body })),
  duplicate: (id: number) => unwrap(api.POST('/api/quests/{id}/duplicate', path(id))),
  reorder: (id: number, direction: 'up' | 'down') =>
    unwrap(api.POST('/api/quests/{id}/reorder', { ...path(id), body: { direction } })),
  skip: (id: number) => unwrap(api.POST('/api/quests/{id}/skip', path(id))),
  endSeries: (id: number) => unwrap(api.POST('/api/quests/{id}/end-series', path(id))),
  remove: (id: number) => unwrap(api.DELETE('/api/quests/{id}', path(id))),
};
