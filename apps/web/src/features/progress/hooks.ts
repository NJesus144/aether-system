import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { playerKeys } from '@/features/player/hooks';
import { progressApi, type CosmeticsInput } from './api';

/**
 * A reconciliação fica sob a chave do progresso: toda mutação que muda fatos já invalida
 * `playerKeys.progress()`, e a invalidação por prefixo roda o sync junto (regra 1).
 */
export const progressKeys = {
  sync: () => [...playerKeys.progress(), 'sync'] as const,
};

/** Sync na abertura do app e depois de cada mutação: eventos não vistos e o XP total. */
export function useProgressSync() {
  return useQuery({ queryKey: progressKeys.sync(), queryFn: progressApi.sync, staleTime: 0 });
}

/** Marca eventos como vistos (não invalida nada: a fila já guarda o que mostrou). */
export function useMarkSeen() {
  return useMutation({ mutationFn: progressApi.markSeen });
}

export function useEquipTitle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: progressApi.equipTitle,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playerKeys.all }),
  });
}

export function useSetCosmetics() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CosmeticsInput) => progressApi.setCosmetics(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playerKeys.all }),
  });
}
