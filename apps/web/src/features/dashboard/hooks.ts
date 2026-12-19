import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from './api';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  health: () => [...dashboardKeys.all, 'health'] as const,
};

export function useHealth() {
  return useQuery({ queryKey: dashboardKeys.health(), queryFn: dashboardApi.health });
}
