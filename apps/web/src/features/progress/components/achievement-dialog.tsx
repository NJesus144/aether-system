'use client';

/**
 * Diálogo de conquista (`badgeView` da V8): medalha, nome, raridade, narrativa, XP, requisitos
 * com barras, data, título com Equipar/Remover e Continuar. Na fila, ainda "Dispensar sequência".
 */
import { fmt, pct } from '@aether/domain';
import { Fragment } from 'react';
import { Medal, RarityTag, rarityTone } from '@/components/aether/emblems';
import { Btn, Buttons, Heading, Line, Minor, Primary, Track } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';
import { useSound } from '@/features/sound/sound-provider';
import { getErrorMessage } from '@/lib/errors';
import type { Achievement } from '../api';
import { pretty, REQUIREMENT_LABELS } from '../format';
import { useEquipTitle } from '../hooks';

/** Título do diálogo: na fila, "Conquista desbloqueada" (ou "Alerta do sistema" num segredo). */
export function achievementTitle(achievement: Achievement, fresh: boolean): string {
  if (!fresh) return 'Conquista';
  return achievement.secret ? 'Alerta do sistema' : 'Conquista desbloqueada';
}

export function AchievementBody({
  achievement: a,
  onContinue,
  onDismissAll,
}: {
  achievement: Achievement;
  onContinue: () => void;
  /** Presente quando há mais eventos na fila depois deste. */
  onDismissAll?: () => void;
}) {
  const ui = useAetherUi();
  const { play } = useSound();
  const player = usePlayer().data;
  const equip = useEquipTitle();
  const tone = rarityTone(a.rarityIndex);
  const equipped = player?.equippedTitle === a.index;

  const toggleTitle = async () => {
    try {
      await equip.mutateAsync(equipped ? null : a.index);
      ui.closeDialog();
      ui.toast(equipped ? 'Título removido' : `Título equipado · ${a.title}`);
      if (!equipped) play('title');
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  };

  return (
    <>
      <div className="prize">
        <Medal index={a.index} group={a.group} rarityIndex={a.rarityIndex} />
        <Heading>{a.name}</Heading>
        <RarityTag rarity={a.rarity} rarityIndex={a.rarityIndex} />
        <p>{a.story}</p>
        <b>+{a.xp} XP de conquista</b>
      </div>
      {a.secret ? (
        <p>{a.requirement}</p>
      ) : (
        a.requirements.map((r) => (
          <Fragment key={r.kind}>
            <Line
              label={REQUIREMENT_LABELS[r.kind]}
              value={`${pretty(r.kind, r.value)} / ${pretty(r.kind, r.need)}`}
            />
            <Track value={pct(r.value, r.need)} color={tone} />
          </Fragment>
        ))
      )}
      {a.unlockedOn ? (
        <Line label="Desbloqueada" value={fmt(a.unlockedOn, true)} />
      ) : (
        <p>{a.requirement}</p>
      )}
      {a.title && <Line label="Título" value={a.title} />}
      {a.frame && <p>Moldura exclusiva{a.nameEffect ? ' e brilho do nome' : ''}</p>}
      <Buttons>
        {a.unlockedOn && a.title ? (
          <Primary disabled={equip.isPending} onClick={() => void toggleTitle()}>
            {equipped ? 'Remover título' : 'Equipar'}
          </Primary>
        ) : null}
        <Minor onClick={onContinue}>Continuar</Minor>
      </Buttons>
      {onDismissAll && (
        <Btn className="link" onClick={onDismissAll}>
          Dispensar sequência
        </Btn>
      )}
    </>
  );
}
