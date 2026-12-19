import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { focusKeys } from '@/features/focus/hooks';
import { playerKeys } from '@/features/player/hooks';
import {
  questsApi,
  type CreateQuestInput,
  type DayKey,
  type MoveQuestInput,
  type UpdateQuestInput,
} from './api';

export const questKeys = {
  all: ['quests'] as const,
  day: (day: DayKey) => [...questKeys.all, 'day', day ?? 'undated'] as const,
  open: () => [...questKeys.all, 'open'] as const,
  detail: (id: number) => [...questKeys.all, 'detail', id] as const,
  summary: (day: DayKey) => [...questKeys.all, 'summary', day ?? 'undated'] as const,
};

export function useQuests(day: DayKey | undefined) {
  return useQuery({
    queryKey: questKeys.day(day ?? null),
    queryFn: () => questsApi.list(day ?? null),
    enabled: day !== undefined,
  });
}

export function useOpenQuests() {
  return useQuery({ queryKey: questKeys.open(), queryFn: questsApi.listOpen });
}

export function useDaySummary(day: DayKey | undefined) {
  return useQuery({
    queryKey: questKeys.summary(day ?? null),
    queryFn: () => questsApi.summary(day ?? null),
    enabled: day !== undefined,
  });
}

export function useQuest(id: number, enabled = true) {
  return useQuery({
    queryKey: questKeys.detail(id),
    queryFn: () => questsApi.detail(id),
    enabled,
  });
}

/**
 * Toda mudança numa quest pode mexer em listas, resumos e no XP; concluir, cancelar ou excluir a
 * quest em foco também fecha a sessão em curso: atualiza as três famílias de consultas.
 */
function useAfterQuestChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: questKeys.all }),
      queryClient.invalidateQueries({ queryKey: playerKeys.progress() }),
      queryClient.invalidateQueries({ queryKey: focusKeys.all }),
    ]);
}

export function useCreateQuest() {
  const after = useAfterQuestChange();
  return useMutation({
    mutationFn: (body: CreateQuestInput) => questsApi.create(body),
    onSuccess: after,
  });
}

export function useUpdateQuest() {
  const after = useAfterQuestChange();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateQuestInput }) =>
      questsApi.update(id, body),
    onSuccess: after,
  });
}

export function useCompleteQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.complete, onSuccess: after });
}

export function useUndoQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.undo, onSuccess: after });
}

export function useCancelQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.cancel, onSuccess: after });
}

export function useReopenQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.reopen, onSuccess: after });
}

export function useMoveQuest() {
  const after = useAfterQuestChange();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: MoveQuestInput }) => questsApi.move(id, body),
    onSuccess: after,
  });
}

export function useDuplicateQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.duplicate, onSuccess: after });
}

export function useReorderQuest() {
  const after = useAfterQuestChange();
  return useMutation({
    mutationFn: ({ id, direction }: { id: number; direction: 'up' | 'down' }) =>
      questsApi.reorder(id, direction),
    onSuccess: after,
  });
}

export function useRemoveQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.remove, onSuccess: after });
}

export function useSkipQuest() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.skip, onSuccess: after });
}

export function useEndSeries() {
  const after = useAfterQuestChange();
  return useMutation({ mutationFn: questsApi.endSeries, onSuccess: after });
}
