import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type FocusState = components['schemas']['FocusStateResponse'];
export type ActiveRun = components['schemas']['ActiveRunResponse'];
export type FinishedRun = components['schemas']['FinishedRunResponse'];
export type FocusSession = components['schemas']['FocusSessionResponse'];
export type ManualSessionInput = components['schemas']['ManualSessionDto'];
export type UpdateSessionInput = components['schemas']['UpdateSessionDto'];

/** Sessões de um dia, de uma quest ou de uma categoria. */
export type SessionFilter = { day: string } | { questId: number } | { categoryId: number };

const CHECKPOINT_URL = '/api/focus/run/checkpoint';

export const focusApi = {
  state: () => unwrap(api.GET('/api/focus/run')),
  start: (body: { questId: number; mode: number; isBreak?: boolean }) =>
    unwrap(api.POST('/api/focus/run', { body })),
  pause: (recover = false) =>
    unwrap(api.POST('/api/focus/run/pause', { body: recover ? { recover } : {} })),
  resume: () => unwrap(api.POST('/api/focus/run/resume')),
  extend: () => unwrap(api.POST('/api/focus/run/extend')),
  switchQuest: (questId: number) =>
    unwrap(api.POST('/api/focus/run/switch', { body: { questId } })),
  finish: (auto = false) => unwrap(api.POST('/api/focus/run/finish', { body: { auto } })),
  discard: () => unwrap(api.DELETE('/api/focus/run')),
  checkpoint: () => unwrap(api.POST('/api/focus/run/checkpoint')),
  /** B17: checkpoint que sobrevive ao fechamento da aba. */
  beacon: () => {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon?.(CHECKPOINT_URL)) return;
    void fetch(CHECKPOINT_URL, { method: 'POST', keepalive: true }).catch(() => undefined);
  },
  sessions: (filter: SessionFilter) =>
    unwrap(api.GET('/api/focus/sessions', { params: { query: filter } })),
  createSession: (body: ManualSessionInput) => unwrap(api.POST('/api/focus/sessions', { body })),
  updateSession: (id: number, body: UpdateSessionInput) =>
    unwrap(api.PATCH('/api/focus/sessions/{id}', { params: { path: { id } }, body })),
  removeSession: (id: number) =>
    unwrap(api.DELETE('/api/focus/sessions/{id}', { params: { path: { id } } })),
};
