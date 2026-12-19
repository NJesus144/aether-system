'use client';

import { Empty, Metrics, Panel } from '@/components/aether/primitives';
import { seconds } from '@/features/quests/format';
import type { Achievement } from '@/features/progress/api';
import type { Profile } from '../api';
import { BadgeRow } from './badge-row';

/** Aba Resumo: totais históricos, próximas conquistas e últimas obtidas. */
export function SummaryTab({
  profile: p,
  onOpen,
}: {
  profile: Profile;
  onOpen: (achievement: Achievement) => void;
}) {
  const t = p.totals;
  return (
    <>
      <Panel title="Resumo" icon="dash" className="profileStats">
        <Metrics
          items={[
            ['Foco', seconds(t.focusSeconds)],
            ['Quests', t.quests],
            ['Prioridades', t.priorities],
            ['Entregas', t.deliveries],
            ['Dias ativos', t.activeDays],
            ['Semanas consistentes', t.consistentWeeks],
            ['Conquistas', `${t.achievements} / ${t.achievementsTotal}`],
          ]}
        />
      </Panel>
      <div className="duo achievementsPair">
        <Panel title="Próximas conquistas" icon="gem">
          {p.next.length ? (
            p.next.map((a) => <BadgeRow key={a.index} achievement={a} onOpen={onOpen} />)
          ) : (
            <Empty>Caminhos públicos completos.</Empty>
          )}
        </Panel>
        <Panel title="Últimas obtidas" icon="cup">
          {p.recent.length ? (
            p.recent.map((a) => <BadgeRow key={a.index} achievement={a} onOpen={onOpen} />)
          ) : (
            <Empty>Conclua sua primeira quest para despertar.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
