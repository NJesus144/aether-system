import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { playerApi, type UpdatePlayerInput } from './api';

export const playerKeys = {
  all: ['player'] as const,
  progress: () => [...playerKeys.all, 'progress'] as const,
  catalog: () => ['catalog'] as const,
};

/** Jogador e o "hoje" da API. Reconsulta com frequência para perceber a virada do dia (D7). */
export function usePlayer() {
  return useQuery({
    queryKey: playerKeys.all,
    queryFn: playerApi.get,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
}

export function useProgress() {
  return useQuery({ queryKey: playerKeys.progress(), queryFn: playerApi.progress });
}

export function useCatalog() {
  return useQuery({ queryKey: playerKeys.catalog(), queryFn: playerApi.catalog });
}

export function useUpdatePlayer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdatePlayerInput) => playerApi.update(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playerKeys.all }),
  });
}
