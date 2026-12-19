import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { goalKeys } from '@/features/goals/hooks';
import { playerKeys } from '@/features/player/hooks';
import { questKeys } from '@/features/quests/hooks';
import {
  focusApi,
  type FocusState,
  type ManualSessionInput,
  type SessionFilter,
  type UpdateSessionInput,
} from './api';

export const focusKeys = {
  all: ['focus'] as const,
  state: () => [...focusKeys.all, 'run'] as const,
  sessions: (filter: SessionFilter) => [...focusKeys.all, 'sessions', filter] as const,
};

/** Cronômetro em curso (ou nenhum), o ciclo e o modo padrão. */
export function useFocusState() {
  return useQuery({ queryKey: focusKeys.state(), queryFn: focusApi.state, staleTime: 0 });
}

export function useFocusSessions(filter: SessionFilter | null) {
  return useQuery({
    queryKey: focusKeys.sessions(filter ?? { day: '' }),
    queryFn: () => focusApi.sessions(filter as SessionFilter),
    enabled: filter !== null,
  });
}

/** Tempo registrado muda resumos, o foco da quest, o XP e as listas de sessões. */
function useAfterTimeChange() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: questKeys.all }),
      queryClient.invalidateQueries({ queryKey: playerKeys.progress() }),
      queryClient.invalidateQueries({ queryKey: focusKeys.all }),
      queryClient.invalidateQueries({ queryKey: goalKeys.all }),
    ]);
}

/**
 * Operação no cronômetro: a resposta já é o estado novo (vai direto para o cache). Se a operação
 * gravou tempo (encerrar, trocar, virada do dia), as consultas que somam tempo são atualizadas.
 */
function useRunMutation<T>(fn: (input: T) => Promise<FocusState>) {
  const queryClient = useQueryClient();
  const after = useAfterTimeChange();
  return useMutation({
    mutationFn: fn,
    onSuccess: (state) => {
      queryClient.setQueryData(focusKeys.state(), state);
      return after();
    },
    // Recusado pela API (ex.: sessão já encerrada em outra aba): volta a ler o estado real.
    onError: () => queryClient.invalidateQueries({ queryKey: focusKeys.state() }),
  });
}

export function useStartRun() {
  return useRunMutation(focusApi.start);
}

export function usePauseRun() {
  return useRunMutation((recover: boolean) => focusApi.pause(recover));
}

export function useResumeRun() {
  return useRunMutation(() => focusApi.resume());
}

export function useExtendRun() {
  return useRunMutation(() => focusApi.extend());
}

export function useSwitchRun() {
  return useRunMutation((questId: number) => focusApi.switchQuest(questId));
}

export function useFinishRun() {
  return useRunMutation((auto: boolean) => focusApi.finish(auto));
}

/** Checkpoint: guarda o estado sem invalidar nada, a não ser que o dia tenha virado (D7). */
export function useCheckpoint() {
  const queryClient = useQueryClient();
  const after = useAfterTimeChange();
  return useMutation({
    mutationFn: focusApi.checkpoint,
    onSuccess: async (state) => {
      const before = queryClient.getQueryData<FocusState>(focusKeys.state());
      queryClient.setQueryData(focusKeys.state(), state);
      if (before?.run && state.run?.day !== before.run.day) {
        await Promise.all([after(), queryClient.invalidateQueries({ queryKey: playerKeys.all })]);
      }
    },
  });
}

export function useDiscardRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: focusApi.discard,
    onSettled: () => queryClient.invalidateQueries({ queryKey: focusKeys.all }),
  });
}

export function useCreateSession() {
  const after = useAfterTimeChange();
  return useMutation({
    mutationFn: (body: ManualSessionInput) => focusApi.createSession(body),
    onSuccess: after,
  });
}

export function useUpdateSession() {
  const after = useAfterTimeChange();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateSessionInput }) =>
      focusApi.updateSession(id, body),
    onSuccess: after,
  });
}

export function useRemoveSession() {
  const after = useAfterTimeChange();
  return useMutation({ mutationFn: focusApi.removeSession, onSuccess: after });
}
