import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { playerKeys } from '@/features/player/hooks';
import { goalsApi, type CreateGoalInput, type UpdateGoalInput } from './api';

export const goalKeys = {
  all: ['goals'] as const,
  list: (week?: string) => [...goalKeys.all, 'list', week ?? 'current'] as const,
  history: (id: number) => [...goalKeys.all, 'history', id] as const,
};

/** Metas com o tempo e o percentual da semana (padrão: a atual). */
export function useGoals(week?: string) {
  return useQuery({ queryKey: goalKeys.list(week), queryFn: () => goalsApi.list(week) });
}

export function useGoalHistory(id: number) {
  return useQuery({
    queryKey: goalKeys.history(id),
    queryFn: () => goalsApi.history(id),
    staleTime: 0,
  });
}

/** Mexer numa meta muda as listas, o histórico e o XP (+50 quando atingida). */
export function useAfterGoalChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: goalKeys.all }),
      queryClient.invalidateQueries({ queryKey: playerKeys.progress() }),
    ]);
}

export function useCreateGoal() {
  const after = useAfterGoalChange();
  return useMutation({
    mutationFn: (body: CreateGoalInput) => goalsApi.create(body),
    onSuccess: after,
  });
}

export function useUpdateGoal() {
  const after = useAfterGoalChange();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateGoalInput }) => goalsApi.update(id, body),
    onSuccess: after,
  });
}

export function useDeactivateGoal() {
  const after = useAfterGoalChange();
  return useMutation({ mutationFn: (id: number) => goalsApi.deactivate(id), onSuccess: after });
}
