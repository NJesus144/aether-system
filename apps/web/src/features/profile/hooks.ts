import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { playerKeys } from '@/features/player/hooks';
import { profileApi } from './api';

/**
 * As consultas do Perfil ficam sob a chave do progresso: toda mutação que muda fatos já invalida
 * `playerKeys.progress()`, e equipar título ou cosméticos invalida `playerKeys.all`.
 */
export const profileKeys = {
  all: [...playerKeys.progress(), 'profile'] as const,
  summary: () => [...profileKeys.all, 'summary'] as const,
  collection: () => [...profileKeys.all, 'collection'] as const,
  attributes: () => [...profileKeys.all, 'attributes'] as const,
  attributeQuests: (key: string) => [...profileKeys.all, 'attribute-quests', key] as const,
  events: () => [...profileKeys.all, 'events'] as const,
};

export function useProfile() {
  return useQuery({ queryKey: profileKeys.summary(), queryFn: profileApi.get });
}

export function useCollection() {
  return useQuery({ queryKey: profileKeys.collection(), queryFn: profileApi.achievements });
}

export function useProfileAttributes() {
  return useQuery({ queryKey: profileKeys.attributes(), queryFn: profileApi.attributes });
}

export function useAttributeQuests(key: string) {
  return useQuery({
    queryKey: profileKeys.attributeQuests(key),
    queryFn: () => profileApi.attributeQuests(key),
  });
}

/** Histórico de evolução: da mais recente à mais antiga, em páginas ("Mostrar mais"). */
export function useEventHistory() {
  return useInfiniteQuery({
    queryKey: profileKeys.events(),
    queryFn: ({ pageParam }) => profileApi.events(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
}
