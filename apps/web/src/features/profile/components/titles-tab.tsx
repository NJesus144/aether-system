'use client';

import { fmt } from '@aether/domain';
import { useState } from 'react';
import { Icon } from '@/components/aether/icons';
import { Medal, RarityTag } from '@/components/aether/emblems';
import {
  Btn,
  Buttons,
  Empty,
  Field,
  Fold,
  Line,
  Minor,
  Mut,
  Panel,
  Tick,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';
import type { Achievement } from '@/features/progress/api';
import type { CosmeticsInput } from '@/features/progress/api';
import { useEquipTitle, useSetCosmetics } from '@/features/progress/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { Collection } from '../api';
import { useCollection } from '../hooks';

/** Conquistas que liberam moldura exclusiva e brilho do nome (regra 6). */
const FRAME_INDEXES = [34, 35];
const EFFECT_INDEX = 35;

/** `cosmetics` da V8: moldura (padrão ou exclusiva) e brilho do nome; só o que está liberado. */
function Cosmetics({ collection }: { collection: Collection }) {
  const ui = useAetherUi();
  const player = usePlayer().data;
  const setCosmetics = useSetCosmetics();
  const [frame, setFrame] = useState(player?.frame ?? 0);
  const [effect, setEffect] = useState(player?.nameEffect ?? false);
  const items = collection.groups.flatMap((g) => g.items);
  const won = (index: number) => !!items.find((i) => i.index === index)?.achievement?.unlockedOn;
  const frames = FRAME_INDEXES.filter(won).map(
    (i) => items.find((x) => x.index === i)!.achievement!,
  );
  const effectUnlocked = won(EFFECT_INDEX);

  const apply = async () => {
    try {
      await setCosmetics.mutateAsync({
        frame: frame as CosmeticsInput['frame'],
        nameEffect: effectUnlocked && effect,
      });
    } catch (error) {
      ui.toast(getErrorMessage(error));
    }
  };

  return (
    <Fold name="Molduras e efeito do nome">
      <Field name="Moldura">
        <select value={frame} onChange={(e) => setFrame(Number(e.target.value))}>
          <option value={0}>Padrão</option>
          {frames.map((a) => (
            <option key={a.index} value={a.index}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
      <Tick checked={effectUnlocked && effect} disabled={!effectUnlocked} onChange={setEffect}>
        Brilho do nome · requer Aquele que Desafiou os Céus
      </Tick>
      <Buttons>
        <Minor disabled={setCosmetics.isPending} onClick={() => void apply()}>
          Aplicar
        </Minor>
      </Buttons>
    </Fold>
  );
}

/** Aba Títulos: os 15, com origem, raridade, data e estado; cosméticos e "Remover título". */
export function TitlesTab({ onOpen }: { onOpen: (achievement: Achievement) => void }) {
  const ui = useAetherUi();
  const player = usePlayer().data;
  const query = useCollection();
  const equip = useEquipTitle();

  if (query.isPending || query.isError || !player) {
    return (
      <Panel title="Títulos" icon="star">
        <Empty
          action={
            query.isError ? (
              <Minor onClick={() => void query.refetch()}>Tentar novamente</Minor>
            ) : null
          }
        >
          {query.isError ? getErrorMessage(query.error) : 'Carregando…'}
        </Empty>
      </Panel>
    );
  }
  const items = query.data.groups.flatMap((g) => g.items).filter((i) => i.hasTitle);
  const owned = items.filter((i) => i.achievement?.unlockedOn).length;

  const remove = async () => {
    try {
      await equip.mutateAsync(null);
      ui.toast('Título removido');
    } catch (error) {
      ui.toast(getErrorMessage(error));
    }
  };

  return (
    <Panel title="Títulos" icon="star" tools={<Mut>{`${owned} / ${items.length}`}</Mut>}>
      {player.equippedTitle !== null && (
        <Buttons>
          <Minor disabled={equip.isPending} onClick={() => void remove()}>
            Remover título
          </Minor>
        </Buttons>
      )}
      {/* A chave refaz o formulário quando a moldura ou o brilho mudam por fora (ex.: revogação). */}
      <Cosmetics key={`${player.frame}-${player.nameEffect}`} collection={query.data} />
      <div className="duo">
        {items.map(({ index, achievement: a }) =>
          a ? (
            <Btn key={index} className="badgeRow" onClick={() => onOpen(a)}>
              <Medal index={a.index} group={a.group} rarityIndex={a.rarityIndex} />
              <div>
                <b>{a.title}</b>
                <Mut>
                  <RarityTag rarity={a.rarity} rarityIndex={a.rarityIndex} /> · {a.name}
                  {a.unlockedOn ? ` · ${fmt(a.unlockedOn)}` : ''}
                </Mut>
              </div>
              <Mut>
                {player.equippedTitle === index
                  ? 'Equipado'
                  : a.unlockedOn
                    ? 'Disponível'
                    : 'Bloqueado'}
              </Mut>
            </Btn>
          ) : (
            <Line key={index} label="Título secreto" value={<Icon name="lock" />} />
          ),
        )}
      </div>
    </Panel>
  );
}
