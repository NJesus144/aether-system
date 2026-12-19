import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { focusKeys } from '@/features/focus/hooks';
import { playerKeys } from '@/features/player/hooks';
import { questKeys } from '@/features/quests/hooks';
import { reviewApi, type SaveReviewInput } from './api';

export const reviewKeys = {
  all: ['reviews'] as const,
  day: (day: string) => [...reviewKeys.all, day] as const,
};

/** Resumo do dia, pendências e a revisão registrada. */
export function useDayReview(day: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.day(day ?? ''),
    queryFn: () => reviewApi.get(day as string),
    enabled: day !== undefined,
    // Cada passo do diálogo mostra o estado real do dia, não uma cópia velha.
    staleTime: 0,
  });
}

/** Encerrar o dia mexe em quests, XP, resumos e na revisão. */
export function useSaveReview(day: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveReviewInput) => reviewApi.save(day, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: reviewKeys.all }),
        queryClient.invalidateQueries({ queryKey: questKeys.all }),
        queryClient.invalidateQueries({ queryKey: playerKeys.progress() }),
        queryClient.invalidateQueries({ queryKey: focusKeys.all }),
      ]),
  });
}
