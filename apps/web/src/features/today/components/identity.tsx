'use client';

import { ACHIEVEMENTS, XP_PER_LEVEL } from '@aether/domain';
import { Emblem } from '@/components/aether/emblems';
import { Mut } from '@/components/aether/primitives';
import { usePlayer, useProgress } from '@/features/player/hooks';

/** `identity` da V8: emblema do Rank, nome, título equipado, nível e barra de XP. */
export function Identity({ big = false }: { big?: boolean }) {
  const player = usePlayer().data;
  const progress = useProgress().data;
  if (!player || !progress) return null;
  const title = player.equippedTitle === null ? null : ACHIEVEMENTS[player.equippedTitle]?.title;
  return (
    <div className={`identityRow ${big ? 'big' : ''}`.trim()} id="status">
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
