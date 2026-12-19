'use client';

import { XP_PER_LEVEL } from '@aether/domain';
import { useState } from 'react';
import { Emblem } from '@/components/aether/emblems';
import { Mut } from '@/components/aether/primitives';
import { usePlayer, useProgress } from '@/features/player/hooks';

/**
 * `identity` da V8: emblema do Rank, nome, título equipado, nível e barra de XP. Ao subir de nível,
 * a identidade realça (classe `flash`), como no `refresh` da V8 (D5: cair não realça).
 */
export function Identity({ big = false }: { big?: boolean }) {
  const player = usePlayer().data;
  const progress = useProgress().data;
  const level = progress?.level;
  const [seen, setSeen] = useState(level);
  const [flash, setFlash] = useState(false);
  // Ajuste durante a renderização: compara com o último nível mostrado.
  if (level !== seen) {
    setSeen(level);
    if (seen !== undefined && level !== undefined && level > seen) {
      setFlash(true);
      // som: nivel
    }
  }
  if (!player || !progress) return null;
  // O título equipado vem de uma conquista obtida (a lista da API nunca traz segredo não obtido).
  const title =
    player.equippedTitle === null
      ? null
      : progress.achievements.find((a) => a.index === player.equippedTitle)?.title;
  return (
    <div
      className={['identityRow', big && 'big', flash && 'flash'].filter(Boolean).join(' ')}
      id="status"
      onAnimationEnd={(e) => e.target === e.currentTarget && setFlash(false)}
    >
      <Emblem rank={progress.rank} frame={player.frame} />
      <div className="who">
        <div className="info">
          RANK {progress.rankName} · NÍVEL {progress.level}
        </div>
        <h1 className={player.nameEffect ? 'shine' : ''}>{player.name}</h1>
        {title && <span className="equipped">{title}</span>}
        <div className="xp">
          <span>
            {progress.levelXp} / {XP_PER_LEVEL} XP
          </span>
          <Mut>{progress.xpToNextLevel} XP restantes</Mut>
        </div>
        <div className="bar">
          <i style={{ width: `${progress.levelXp / 4}%` }} />
        </div>
      </div>
    </div>
  );
}
