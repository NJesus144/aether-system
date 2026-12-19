import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type CategoryInput = components['schemas']['CreateCategoryDto'];
export type DictionaryKind = 'types' | 'reasons';

export const settingsApi = {
  createCategory: (body: CategoryInput) => unwrap(api.POST('/api/categories', { body })),
  updateCategory: (id: number, body: CategoryInput) =>
    unwrap(api.PATCH('/api/categories/{id}', { params: { path: { id } }, body })),
  archiveCategory: (id: number) =>
    unwrap(api.POST('/api/categories/{id}/archive', { params: { path: { id } } })),
  unarchiveCategory: (id: number) =>
    unwrap(api.POST('/api/categories/{id}/unarchive', { params: { path: { id } } })),

  createType: (name: string) => unwrap(api.POST('/api/activity-types', { body: { name } })),
  renameType: (id: number, name: string) =>
    unwrap(api.PATCH('/api/activity-types/{id}', { params: { path: { id } }, body: { name } })),
  archiveType: (id: number) =>
    unwrap(api.POST('/api/activity-types/{id}/archive', { params: { path: { id } } })),
  unarchiveType: (id: number) =>
    unwrap(api.POST('/api/activity-types/{id}/unarchive', { params: { path: { id } } })),

  createReason: (name: string) => unwrap(api.POST('/api/impediment-reasons', { body: { name } })),
  renameReason: (id: number, name: string) =>
    unwrap(api.PATCH('/api/impediment-reasons/{id}', { params: { path: { id } }, body: { name } })),
  archiveReason: (id: number) =>
    unwrap(api.POST('/api/impediment-reasons/{id}/archive', { params: { path: { id } } })),
  unarchiveReason: (id: number) =>
    unwrap(api.POST('/api/impediment-reasons/{id}/unarchive', { params: { path: { id } } })),
};
