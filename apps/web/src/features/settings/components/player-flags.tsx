'use client';

import { useEffect } from 'react';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';

/**
 * Aplica as preferências visuais do jogador (movimento reduzido e cenário) às classes do `<body>`
 * quando o jogador carrega ou muda. Só reage a mudanças desses dois valores: o botão "Pausar
 * ondas" do foco continua valendo até a próxima mudança de preferência.
 */
export function PlayerFlags() {
  const { setFlags } = useAetherUi();
  const player = usePlayer().data;
  const still = player?.reducedMotion;
  const bg = player?.background;
  useEffect(() => {
    if (still === undefined || bg === undefined) return;
    setFlags({ still, bg });
  }, [still, bg, setFlags]);
  return null;
}
