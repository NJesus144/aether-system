import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { playerKeys } from '@/features/player/hooks';
import { questKeys } from '@/features/quests/hooks';
import { reviewKeys } from '@/features/review/hooks';
import { dashboardKeys } from '@/features/dashboard/hooks';
import { goalKeys } from '@/features/goals/hooks';
import { settingsApi, type CategoryInput, type DictionaryKind } from './api';
import type { ExportKind } from './backup-file';

/** Nomes e arquivamento aparecem em quests, revisões e metas: tudo isso é reconsultado. */
function useAfterCatalogChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: playerKeys.catalog() }),
      queryClient.invalidateQueries({ queryKey: questKeys.all }),
      queryClient.invalidateQueries({ queryKey: reviewKeys.all }),
      queryClient.invalidateQueries({ queryKey: goalKeys.all }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
}

export function useSaveCategory() {
  const after = useAfterCatalogChange();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: CategoryInput }) =>
      id === undefined ? settingsApi.createCategory(body) : settingsApi.updateCategory(id, body),
    onSuccess: after,
  });
}

export function useArchiveCategory() {
  const after = useAfterCatalogChange();
  return useMutation({
    mutationFn: ({ id, archived }: { id: number; archived: boolean }) =>
      archived ? settingsApi.archiveCategory(id) : settingsApi.unarchiveCategory(id),
    onSuccess: after,
  });
}

/** Tipos de atividade e motivos de impedimento: mesma forma, rotas diferentes. */
export function useSaveDictionaryItem(kind: DictionaryKind) {
  const after = useAfterCatalogChange();
  return useMutation({
    mutationFn: ({ id, name }: { id?: number; name: string }) => {
      if (kind === 'types') {
        return id === undefined ? settingsApi.createType(name) : settingsApi.renameType(id, name);
      }
      return id === undefined ? settingsApi.createReason(name) : settingsApi.renameReason(id, name);
    },
    onSuccess: after,
  });
}

export function useArchiveDictionaryItem(kind: DictionaryKind) {
  const after = useAfterCatalogChange();
  return useMutation({
    mutationFn: ({ id, archived }: { id: number; archived: boolean }) => {
      if (kind === 'types') {
        return archived ? settingsApi.archiveType(id) : settingsApi.unarchiveType(id);
      }
      return archived ? settingsApi.archiveReason(id) : settingsApi.unarchiveReason(id);
    },
    onSuccess: after,
  });
}

export const backupKeys = {
  status: () => ['backup', 'status'] as const,
};

/** Data do último backup em JSON. */
export function useBackupStatus() {
  return useQuery({ queryKey: backupKeys.status(), queryFn: settingsApi.backupStatus });
}

const EXPORTS: Record<ExportKind, () => Promise<Blob>> = {
  json: settingsApi.exportJson,
  csv: settingsApi.exportCsv,
  md: settingsApi.exportMarkdown,
};

/** Baixa uma exportação. O JSON grava a data do último backup na API. */
export function useExportBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (kind: ExportKind) => EXPORTS[kind](),
    onSuccess: (_, kind) =>
      kind === 'json'
        ? queryClient.invalidateQueries({ queryKey: backupKeys.status() })
        : undefined,
  });
}

/** Valida o arquivo e devolve o resumo, sem gravar nada. */
export function usePreviewBackup() {
  return useMutation({ mutationFn: settingsApi.previewBackup });
}

/**
 * Substitui o perfil inteiro. Quem chama recarrega a página depois (regra 5): cache, fila de
 * eventos de progresso e cronômetro começam do zero com o perfil novo.
 */
export function useRestoreBackup() {
  return useMutation({ mutationFn: settingsApi.restoreBackup });
}
