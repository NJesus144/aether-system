'use client';

import { fmt } from '@aether/domain';
import { Icon } from '@/components/aether/icons';
import { Medal, RarityTag, rarityTone } from '@/components/aether/emblems';
import { Btn, Mut, Track } from '@/components/aether/primitives';
import type { Achievement } from '@/features/progress/api';
import { remaining } from '@/features/progress/format';

/** Estado em texto da conquista (`badgeRow` da V8): obtida, em progresso ou bloqueada. */
function stateText(a: Achievement): string {
  if (a.unlockedOn) return `Obtida em ${fmt(a.unlockedOn)}`;
  return `${a.ratio > 0 ? 'Em progresso' : 'Bloqueada'} · ${remaining(a)}`;
}

/**
 * Linha de conquista (`badgeRow` da V8): medalha, nome, raridade e estado, barra e porcentagem.
 * `achievement` nulo = segredo não obtido: só o espaço reservado, sem nome nem condição.
 */
export function BadgeRow({
  achievement: a,
  onOpen,
}: {
  achievement: Achievement | null;
  onOpen?: (achievement: Achievement) => void;
}) {
  if (!a) {
    return (
      <Btn className="badgeRow" disabled>
        <Medal hidden />
        <div>
          <b>Conquista secreta</b>
          <Mut>Não revelada</Mut>
        </div>
      </Btn>
    );
  }
  const tone = rarityTone(a.rarityIndex);
  return (
    <Btn className="badgeRow" onClick={() => onOpen?.(a)}>
      <Medal index={a.index} group={a.group} rarityIndex={a.rarityIndex} />
      <div>
        <b>{a.name}</b>
        <Mut>
          <RarityTag rarity={a.rarity} rarityIndex={a.rarityIndex} /> · {stateText(a)}
        </Mut>
        {!a.unlockedOn && <Track value={a.ratio * 100} color={tone} />}
      </div>
      {a.unlockedOn ? <Icon name="check" /> : <Mut>{Math.floor(a.ratio * 100)}%</Mut>}
    </Btn>
  );
}
