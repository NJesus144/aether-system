'use client';

/**
 * Hoje no Foco absoluto (`absoluteHome` da V8): à esquerda o jogador, a próxima conquista e
 * "Encerrar dia"; à direita o painel do foco, a faixa de resumo e as Missões diárias.
 */
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Medal } from '@/components/aether/emblems';
import { Icon } from '@/components/aether/icons';
import { Btn, Mut, Panel, Track } from '@/components/aether/primitives';
import { PlayerPanel } from '@/features/profile/components/left-column';
import { useProfileDialogs } from '@/features/profile/components/profile-dialogs';
import { useProfile } from '@/features/profile/hooks';
import { useProgress } from '@/features/player/hooks';
import { remaining } from '@/features/progress/format';
import { AbsolutePanel } from './absolute-panel';

function NextPanel() {
  const router = useRouter();
  const dialogs = useProfileDialogs();
  const next = useProgress().data?.next[0];
  if (!next) {
    return (
      <Panel title="Conquistas" icon="cup">
        <Btn className="link" onClick={() => router.push('/perfil?aba=conquistas')}>
          Ver coleção
        </Btn>
      </Panel>
    );
  }
  const percent = Math.floor(100 * next.ratio);
  return (
    <Panel title="Próxima conquista" icon="cup" className="nextBox">
      <Btn className="nextAward" onClick={() => dialogs.openAchievement(next)}>
        <div className="nextInfo">
          <Medal index={next.index} group={next.group} rarityIndex={next.rarityIndex} />
          <div>
            <b>{next.name}</b>
            <Mut>{remaining(next)}</Mut>
          </div>
        </div>
        <div className="nextProgress">
          <Track value={percent} />
          <strong>{percent}%</strong>
        </div>
      </Btn>
    </Panel>
  );
}

export function AbsoluteHome({
  measures,
  missions,
  reviewed,
  onEndDay,
}: {
  measures: ReactNode;
  missions: ReactNode;
  /** O dia de hoje já tem revisão: o botão vira "Consultar revisão". */
  reviewed: boolean;
  onEndDay: () => void;
}) {
  const router = useRouter();
  const dialogs = useProfileDialogs();
  const profile = useProfile().data;
  return (
    <main className="absoluteLayout">
      <div className="absoluteSidebar">
        {profile && (
          <PlayerPanel
            profile={profile}
            onRanks={dialogs.openRankMap}
            onTitles={() => router.push('/perfil?aba=titulos')}
          />
        )}
        <NextPanel />
        <Btn className="endDay" onClick={onEndDay}>
          <Icon name="log" />
          {reviewed ? 'Consultar revisão' : 'Encerrar dia'}
          <Icon name="next" />
        </Btn>
      </div>
      <div className="absoluteMain">
        <AbsolutePanel />
        {measures}
        {missions}
      </div>
    </main>
  );
}
