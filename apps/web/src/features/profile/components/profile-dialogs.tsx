'use client';

/**
 * Diálogos do Perfil (`rankMap`, `attrRecords`, `badgeView`, `replay` e o detalhe de nível da V8).
 * Um diálogo por vez: abrir outro troca o conteúdo.
 */
import {
  ATTRIBUTES,
  fmt,
  UNCATEGORIZED,
  RANK_CLASSES,
  RANK_LEVELS,
  RANKS,
  XP_PER_LEVEL,
} from '@aether/domain';
import { Emblem } from '@/components/aether/emblems';
import { Btn, Buttons, Empty, Heading, Line, Minor, Mut } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';
import type { Achievement } from '@/features/progress/api';
import {
  AchievementBody,
  achievementTitle,
} from '@/features/progress/components/achievement-dialog';
import { PromotionBody } from '@/features/progress/components/promotion-dialog';
import { AttrChip } from '@/features/quests/components/attr-chip';
import { useQuestActions } from '@/features/quests/components/quest-dialogs';
import { attributeLabel, attributeName } from '@/features/quests/format';
import { getErrorMessage } from '@/lib/errors';
import { useAttributeQuests } from '../hooks';

function RankMapBody({ frame }: { frame: number }) {
  return (
    <>
      <div className="rankmap">
        {RANKS.map((name, i) => (
          <div key={name}>
            <Emblem rank={i} frame={frame} />
            <Heading>
              {name} · {RANK_CLASSES[i]}
            </Heading>
            <Mut>Nível {RANK_LEVELS[i]}</Mut>
          </div>
        ))}
      </div>
      <p>Cada nível requer {XP_PER_LEVEL} XP.</p>
    </>
  );
}

function AttributeRecordsBody({
  attribute,
  openQuest,
}: {
  attribute: string;
  openQuest: (id: number) => void;
}) {
  const ui = useAetherUi();
  const quests = useAttributeQuests(attribute);
  const info = ATTRIBUTES.find((a) => a.key === attribute);
  const rows = quests.data ?? [];
  let list;
  if (quests.isPending) list = <Empty>Carregando…</Empty>;
  else if (quests.isError) list = <Empty>{getErrorMessage(quests.error)}</Empty>;
  else if (rows.length === 0) list = <Empty>Nenhuma quest concluída com este atributo.</Empty>;
  else {
    list = rows.map((q) => (
      <Btn key={q.id} className="list" onClick={() => openQuest(q.id)}>
        <span>
          {q.title}
          <Mut>
            {fmt(q.doneOn, true)} · {q.categoryName ?? UNCATEGORIZED}
          </Mut>
        </span>
        <AttrChip attribute={q.attributeKey} />
      </Btn>
    ));
  }
  return (
    <>
      <p>{info?.description}</p>
      <Line label="Pontos acumulados" value={rows.length} />
      {list}
      <Buttons>
        <Minor onClick={ui.closeDialog}>Voltar</Minor>
      </Buttons>
    </>
  );
}

export interface ProfileDialogs {
  openAchievement: (achievement: Achievement) => void;
  openPromotion: (from: number, to: number) => void;
  openRankMap: () => void;
  openAttributeRecords: (attribute: string) => void;
  openLevel: (level: number, day: string, note?: string) => void;
}

export function useProfileDialogs(): ProfileDialogs {
  const ui = useAetherUi();
  const frame = usePlayer().data?.frame ?? 0;
  const quests = useQuestActions();

  const openPromotion = (from: number, to: number) =>
    ui.openDialog({
      title: 'Promoção de Rank',
      body: (
        <PromotionBody
          from={from}
          to={to}
          frame={frame}
          onContinue={ui.closeDialog}
          onReplay={() => openPromotion(from, to)}
        />
      ),
    });

  return {
    openAchievement: (achievement) =>
      ui.openDialog({
        title: achievementTitle(achievement, false),
        body: <AchievementBody achievement={achievement} onContinue={ui.closeDialog} />,
      }),
    openPromotion,
    openRankMap: () =>
      ui.openDialog({ title: 'Emblemas de Rank', wide: true, body: <RankMapBody frame={frame} /> }),
    openAttributeRecords: (attribute) =>
      ui.openDialog({
        title: `${attributeLabel(attribute)} · ${attributeName(attribute)}`,
        body: <AttributeRecordsBody attribute={attribute} openQuest={quests.openDetail} />,
      }),
    openLevel: (level, day, note) =>
      ui.openDialog({
        title: `Nível ${level}`,
        body: (
          <p>{`${fmt(day, true)} · ${note ?? `${(level - 1) * XP_PER_LEVEL} XP acumulados para este nível.`}`}</p>
        ),
      }),
  };
}
