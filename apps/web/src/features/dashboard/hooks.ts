import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { playerKeys } from '@/features/player/hooks';
import { dashboardApi, type DashboardQuery } from './api';

/**
 * As consultas ficam sob a chave do progresso: toda mutação que muda fatos (quests, foco, revisão,
 * metas) já invalida `playerKeys.progress()`, então o Dashboard acompanha sem lista própria.
 */
export const dashboardKeys = {
  all: [...playerKeys.progress(), 'dashboard'] as const,
  overview: (query: DashboardQuery) => [...dashboardKeys.all, 'overview', query] as const,
  day: (day: string, query: DashboardQuery, filtered: boolean) =>
    [...dashboardKeys.all, 'day', day, query, filtered] as const,
  category: (id: string, query: DashboardQuery) =>
    [...dashboardKeys.all, 'category', id, query] as const,
  evidence: (key: string, query: DashboardQuery) =>
    [...dashboardKeys.all, 'evidence', key, query] as const,
};

export function useOverview(query: DashboardQuery) {
  return useQuery({
    queryKey: dashboardKeys.overview(query),
    queryFn: () => dashboardApi.overview(query),
    placeholderData: keepPreviousData,
  });
}

export function useDayDetail(day: string, query: DashboardQuery, filtered: boolean) {
  return useQuery({
    queryKey: dashboardKeys.day(day, query, filtered),
    queryFn: () => dashboardApi.day(day, query, filtered),
  });
}

export function useCategoryDetail(id: string, query: DashboardQuery) {
  return useQuery({
    queryKey: dashboardKeys.category(id, query),
    queryFn: () => dashboardApi.category(id, query),
  });
}

export function useEvidence(key: string, query: DashboardQuery) {
  return useQuery({
    queryKey: dashboardKeys.evidence(key, query),
    queryFn: () => dashboardApi.evidence(key, query),
  });
}
