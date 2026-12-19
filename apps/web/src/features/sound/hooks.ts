import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { playerApi, type Player, type UpdatePlayerInput } from '@/features/player/api';
import { playerKeys, usePlayer } from '@/features/player/hooks';
import { DEFAULT_SOUND_SETTINGS, type SoundSettings } from './engine';

export function settingsFromPlayer(player: Player | undefined): SoundSettings {
  if (!player) return DEFAULT_SOUND_SETTINGS;
  const { off, picks } = player.soundPrefs;
  return {
    on: player.soundOn,
    volume: player.volume,
    off,
    picks: { 1: picks[1] ?? 1, 3: picks[3] ?? 3 },
  };
}

export function useSoundSettings(): SoundSettings {
  const player = usePlayer().data;
  // Memoizado: o motor só é reconfigurado quando uma preferência muda.
  return useMemo(() => settingsFromPlayer(player), [player]);
}

type SoundPatch = Pick<UpdatePlayerInput, 'soundOn' | 'volume' | 'soundPrefs'>;

/**
 * Salva as preferências de som. "As alterações são salvas automaticamente": a mudança entra no
 * cache na hora (o motor e a tela já usam o valor novo) e volta atrás se a API recusar.
 */
export function useSaveSound() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: SoundPatch) => playerApi.update(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: playerKeys.all, exact: true });
      const previous = queryClient.getQueryData<Player>(playerKeys.all);
      if (previous) queryClient.setQueryData<Player>(playerKeys.all, { ...previous, ...patch });
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(playerKeys.all, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: playerKeys.all, exact: true }),
  });
}
