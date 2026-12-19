import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type CategoryInput = components['schemas']['CreateCategoryDto'];
export type DictionaryKind = 'types' | 'reasons';
export type BackupStatus = components['schemas']['BackupStatusResponse'];
export type BackupSummary = components['schemas']['BackupSummaryResponse'];
export type BackupFile = components['schemas']['BackupFileResponse'];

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

  backupStatus: () => unwrap(api.GET('/api/backup')),
  // Bytes como vieram (o CSV mantém o BOM, que `text()` removeria).
  exportJson: () => unwrap(api.GET('/api/backup/export', { parseAs: 'blob' })),
  exportCsv: () => unwrap(api.GET('/api/backup/export.csv', { parseAs: 'blob' })),
  exportMarkdown: () => unwrap(api.GET('/api/backup/export.md', { parseAs: 'blob' })),
  /** O arquivo vai como foi lido: quem valida é a API. */
  previewBackup: (body: Record<string, unknown>) =>
    unwrap(api.POST('/api/backup/preview', { body: body as BackupFile })),
  restoreBackup: (body: Record<string, unknown>) =>
    unwrap(api.POST('/api/backup/restore', { body: body as BackupFile })),
};
